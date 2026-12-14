"""
Family-friendly Jellyfin sign-in, shared by Couch Tunes and Couch PiP.

Three ways in, plus a list of people who already signed in on this machine:

- Saved people: everyone who signs in once stays on the list. Switching to
  them later is one tap; their Jellyfin sign-in key is reused, so nobody types
  a password again. "Remove" tells Jellyfin to forget the key.
- Pick your name: Jellyfin's own list of users (the ones not hidden from the
  login screen) is shown, so nobody types a user name. An account without a
  password signs straight in.
- Sign in with a phone: while the sign-in screen is open, a small page is
  served on the home network at a random port and a random secret address,
  shown as a QR code. The phone lists the same names and has a password box,
  so the password is typed on the phone's keyboard. The page stops when the
  screen closes, after a sign-in, after 10 minutes or after 10 wrong
  passwords. At the same time a Jellyfin Quick Connect code is shown, for
  anyone already signed in to a Jellyfin app.

Passwords are never saved: only the key Jellyfin returns is kept, in a file
readable by this user only. Each saved person gets their own device id,
because Jellyfin keeps one sign-in key per user and device.

Copy this file into each plugin unchanged; the plugin passes in its name and
what to do once someone is signed in. Only Python's standard library is used.
"""

from __future__ import annotations

import asyncio
import html
import json
import os
import secrets
import socket
import ssl
import time
import urllib.error
import urllib.request
from urllib.parse import parse_qs, quote, urlparse

PHONE_PAGE_MINUTES = 10
PHONE_MAX_TRIES = 10


def normalize_server(url: str) -> str:
    """'jellyfin.local:8096' -> 'http://jellyfin.local:8096'. Only http and https."""
    url = (url or "").strip().rstrip("/")
    if not url:
        raise ValueError("Enter your Jellyfin server address")
    if "://" not in url:
        url = "http://" + url
    u = urlparse(url)
    if u.scheme not in ("http", "https") or not u.hostname:
        raise ValueError("The server address must start with http:// or https://")
    if u.username or u.password or u.query or u.fragment:
        raise ValueError("Enter just the server address, like http://<server-ip>:8096")
    return url


def initials(name: str) -> str:
    parts = [p for p in (name or "?").replace("_", " ").replace(".", " ").split() if p]
    if len(parts) >= 2:
        return (parts[0][0] + parts[1][0]).upper()
    return (name or "?")[:1].upper()


class JellyfinError(Exception):
    def __init__(self, message: str, code: int = 0):
        super().__init__(message)
        self.code = code


class SignIn:
    """client: name Jellyfin shows for the app. version: plugin version.
    settings_dir: where people.json lives. on_signed_in(profile): coroutine the
    plugin uses to make that person the active one."""

    def __init__(self, client: str, version: str, settings_dir: str, on_signed_in, log=None, device: str = "Steam Machine"):
        self.client = client
        self.version = str(version)
        self.device = device
        self.path = os.path.join(settings_dir, "people.json")
        self.on_signed_in = on_signed_in
        self.log = log
        self.data = self._load()
        self.pending: dict | None = None  # the open sign-in screen

    # ---- people saved on this machine ------------------------------------

    def _load(self) -> dict:
        try:
            with open(self.path, "r", encoding="utf-8") as f:
                data = json.load(f)
            if isinstance(data, dict) and isinstance(data.get("people"), list):
                return data
        except Exception:
            pass
        return {"server": "", "people": []}

    def _save(self):
        os.makedirs(os.path.dirname(self.path), exist_ok=True)
        tmp = self.path + ".tmp"
        # Readable by you only: it holds Jellyfin sign-in keys.
        fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            json.dump(self.data, f)
        os.replace(tmp, self.path)

    @property
    def server(self) -> str:
        return self.data.get("server", "")

    def adopt(self, server: str, user_id: str, user_name: str, token: str, device_id: str):
        """Bring in the person a plugin was already signed in as (before this
        version), so they show up on the list without signing in again."""
        if not (server and user_id and token):
            return
        if not self.data.get("server"):
            self.data["server"] = server
        if not any(p.get("user_id") == user_id and p.get("server") == server for p in self.data["people"]):
            self.data["people"].append({"server": server, "user_id": user_id, "user_name": user_name,
                                        "token": token, "device_id": device_id, "last": time.time()})
            self._save()

    def people(self) -> list:
        srv = self.server
        out = [p for p in self.data["people"] if p.get("server") == srv]
        out.sort(key=lambda p: -float(p.get("last") or 0))
        return [{"id": p["user_id"], "name": p.get("user_name", "?"), "initials": initials(p.get("user_name", "?"))}
                for p in out]

    def _person(self, user_id: str) -> dict | None:
        for p in self.data["people"]:
            if p.get("user_id") == user_id and p.get("server") == self.server:
                return p
        return None

    def _remember(self, server: str, token: str, user: dict, device_id: str) -> dict:
        uid = user.get("Id", "")
        self.data["people"] = [p for p in self.data["people"]
                               if not (p.get("user_id") == uid and p.get("server") == server)]
        prof = {"server": server, "user_id": uid, "user_name": user.get("Name", "?"),
                "token": token, "device_id": device_id, "last": time.time()}
        self.data["people"].append(prof)
        self.data["server"] = server
        self._save()
        return prof

    # ---- talking to Jellyfin ---------------------------------------------

    def auth_header(self, device_id: str, token: str | None = None) -> str:
        parts = [f'Client="{quote(self.client)}"', f'Device="{quote(self.device)}"',
                 f'DeviceId="{quote(device_id)}"', f'Version="{quote(self.version)}"']
        if token:
            parts.insert(0, f'Token="{quote(token)}"')
        return "MediaBrowser " + ", ".join(parts)

    async def _call(self, method: str, server: str, path: str, device_id: str, token: str | None = None,
                    body=None, timeout: float = 12):
        data = json.dumps(body).encode() if body is not None else (b"" if method == "POST" else None)
        req = urllib.request.Request(server + path, data=data, method=method, headers={
            "Authorization": self.auth_header(device_id, token),
            "Accept": "application/json", "Content-Type": "application/json"})

        def run():
            ctx = ssl.create_default_context() if server.startswith("https") else None
            try:
                with urllib.request.urlopen(req, timeout=timeout, context=ctx) as r:
                    raw = r.read(4 * 1024 * 1024)
            except urllib.error.HTTPError as e:
                raise JellyfinError(f"Jellyfin answered {e.code}", e.code)
            except urllib.error.URLError as e:
                raise JellyfinError(f"Can't reach the server: {e.reason}")
            except (TimeoutError, socket.timeout):
                raise JellyfinError("The server didn't answer in time")
            return json.loads(raw) if raw.strip() else None

        return await asyncio.get_event_loop().run_in_executor(None, run)

    async def check_server(self, server: str) -> dict:
        server = normalize_server(server)
        info = await self._call("GET", server, "/System/Info/Public", "check")
        if not isinstance(info, dict) or not info.get("Id"):
            raise JellyfinError("That address answered, but it isn't a Jellyfin server")
        return {"server": server, "name": info.get("ServerName", ""), "version": info.get("Version", "")}

    async def public_users(self, server: str) -> list:
        """Jellyfin's login-screen list (users not hidden from it)."""
        users = await self._call("GET", server, "/Users/Public", "check") or []
        return [{"id": u.get("Id"), "name": u.get("Name", "?"), "initials": initials(u.get("Name", "?")),
                 "hasPassword": bool(u.get("HasPassword", True))} for u in users if isinstance(u, dict) and u.get("Id")]

    async def _finish(self, server: str, res, device_id: str, via: str) -> dict:
        token = (res or {}).get("AccessToken")
        user = (res or {}).get("User") or {}
        if not token or not user.get("Id"):
            raise JellyfinError("The server didn't return a sign-in. Is this a Jellyfin server?")
        old = next((p for p in self.data["people"]
                    if p.get("user_id") == user.get("Id") and p.get("server") == server and p.get("token") != token), None)
        prof = self._remember(server, token, user, device_id)
        if old:  # they signed in again: tell Jellyfin to drop the previous key
            try:
                await self._call("POST", server, "/Sessions/Logout", old["device_id"], old["token"], timeout=5)
            except Exception:
                pass
        await self.on_signed_in(prof)
        if self.log:
            self.log.info(f"Jellyfin: signed in ({via})")
        return prof

    async def password_sign_in(self, server: str, name: str, password: str, via: str = "password") -> dict:
        server = normalize_server(server)
        if not (name or "").strip():
            raise JellyfinError("Pick or enter a name")
        device_id = secrets.token_hex(16)
        try:
            res = await self._call("POST", server, "/Users/AuthenticateByName", device_id,
                                   body={"Username": name.strip(), "Pw": password or ""})
        except JellyfinError as e:
            if e.code in (401, 403):
                raise JellyfinError("Wrong password", e.code)
            raise
        return await self._finish(server, res, device_id, via)

    # ---- frontend calls (the plugin forwards these) ----------------------

    async def overview(self) -> dict:
        """Everything the "Who's watching?" screen needs."""
        out = {"ok": True, "server": self.server, "people": self.people(), "users": [], "error": ""}
        if self.server:
            try:
                saved = {p["id"] for p in out["people"]}
                out["users"] = [u for u in await self.public_users(self.server) if u["id"] not in saved]
            except Exception as e:
                out["error"] = str(e)
        return out

    async def set_server(self, server: str) -> dict:
        try:
            info = await self.check_server(server)
        except (ValueError, JellyfinError) as e:
            return {"ok": False, "error": str(e)}
        self.data["server"] = info["server"]
        self._save()
        return {**(await self.overview()), "serverName": info["name"]}

    async def switch_to(self, user_id: str) -> dict:
        """One tap: become a saved person again, if their key still works."""
        p = self._person(user_id)
        if not p:
            return {"ok": False, "error": "That person isn't saved on this machine"}
        try:
            me = await self._call("GET", p["server"], "/Users/Me", p["device_id"], p["token"], timeout=8)
        except JellyfinError as e:
            if e.code == 401:
                return {"ok": False, "expired": True, "name": p.get("user_name", ""),
                        "error": f"{p.get('user_name', 'That')}'s sign-in has run out. Sign in again."}
            if e.code != 404:  # 404: very old server without /Users/Me; try the key anyway
                return {"ok": False, "error": str(e)}
            me = None
        if isinstance(me, dict) and me.get("Name"):
            p["user_name"] = me["Name"]
        p["last"] = time.time()
        self._save()
        await self.on_signed_in(p)
        return {"ok": True, "name": p.get("user_name", "")}

    async def pick_user(self, name: str, password: str) -> dict:
        try:
            p = await self.password_sign_in(self.server, name, password)
        except (ValueError, JellyfinError) as e:
            return {"ok": False, "error": str(e)}
        return {"ok": True, "name": p["user_name"]}

    async def forget(self, user_id: str) -> dict:
        """Remove a person from this machine and tell Jellyfin to drop the key."""
        p = self._person(user_id)
        if p:
            try:
                await self._call("POST", p["server"], "/Sessions/Logout", p["device_id"], p["token"], timeout=5)
            except Exception:
                pass
            self.data["people"].remove(p)
            self._save()
        return await self.overview()

    # ---- phone page + Quick Connect -------------------------------------

    async def start_remote(self) -> dict:
        """Open the phone page and ask Jellyfin for a Quick Connect code."""
        await self.stop_remote()
        if not self.server:
            return {"ok": False, "error": "Set the server address first"}
        pend = {"secret": secrets.token_urlsafe(9), "server": self.server, "until": time.time() + PHONE_PAGE_MINUTES * 60,
                "tries": 0, "done": None, "error": "", "qc": None, "qc_note": "", "srv": None, "url": "", "task": None}
        self.pending = pend
        # Phone page
        try:
            ip = self._lan_ip(self.server)
            pend["srv"] = await asyncio.start_server(self._phone_handle, "0.0.0.0", 0)
            port = pend["srv"].sockets[0].getsockname()[1]
            pend["url"] = f"http://{ip}:{port}/{pend['secret']}/"
        except Exception as e:
            pend["error"] = f"Couldn't open the phone page: {e}"
        # Quick Connect
        try:
            enabled = await self._call("GET", self.server, "/QuickConnect/Enabled", "check", timeout=6)
            if enabled is False:
                pend["qc_note"] = "Quick Connect is switched off on your server (Dashboard, General, Quick Connect)."
            else:
                dev = secrets.token_hex(16)
                try:
                    qc = await self._call("POST", self.server, "/QuickConnect/Initiate", dev, timeout=8)
                except JellyfinError as e:
                    if e.code not in (404, 405):
                        raise
                    qc = await self._call("GET", self.server, "/QuickConnect/Initiate", dev, timeout=8)  # Jellyfin 10.7/10.8
                if isinstance(qc, dict) and qc.get("Code") and qc.get("Secret"):
                    pend["qc"] = {"code": str(qc["Code"]), "secret": qc["Secret"], "device_id": dev}
        except Exception as e:
            pend["qc_note"] = f"No Quick Connect code: {e}"
        pend["task"] = asyncio.ensure_future(self._watch(pend))
        return self.remote_status()

    def remote_status(self) -> dict:
        p = self.pending
        if not p:
            return {"ok": True, "open": False}
        return {"ok": True, "open": True, "url": p["url"], "code": (p["qc"] or {}).get("code", ""),
                "qcNote": p["qc_note"], "error": p["error"], "done": p["done"],
                "secondsLeft": max(0, int(p["until"] - time.time()))}

    async def stop_remote(self) -> dict:
        p, self.pending = self.pending, None
        if p:
            if p.get("srv"):
                p["srv"].close()
            t = p.get("task")
            if t and not t.done() and t is not asyncio.current_task():
                t.cancel()
        return {"ok": True}

    async def _watch(self, pend: dict):
        """Wait for Quick Connect, and close everything when time runs out."""
        try:
            while self.pending is pend and not pend["done"]:
                if time.time() > pend["until"]:
                    pend["error"] = "The sign-in screen timed out. Open it again."
                    if pend.get("srv"):
                        pend["srv"].close()
                    return
                qc = pend.get("qc")
                if qc:
                    try:
                        st = await self._call("GET", pend["server"], "/QuickConnect/Connect?secret=" + quote(qc["secret"]),
                                              qc["device_id"], timeout=6)
                        if isinstance(st, dict) and st.get("Authenticated"):
                            res = await self._call("POST", pend["server"], "/Users/AuthenticateWithQuickConnect",
                                                   qc["device_id"], body={"Secret": qc["secret"]})
                            prof = await self._finish(pend["server"], res, qc["device_id"], "Quick Connect")
                            pend["done"] = {"name": prof["user_name"], "via": "Quick Connect"}
                            if pend.get("srv"):
                                pend["srv"].close()
                            return
                    except JellyfinError as e:
                        if e.code in (401, 404):  # code expired or was refused
                            pend["qc"] = None
                            pend["qc_note"] = "The Quick Connect code ran out. Close and reopen this screen for a new one."
                    except Exception:
                        pass
                await asyncio.sleep(2)
        except asyncio.CancelledError:
            pass

    @staticmethod
    def _lan_ip(server: str) -> str:
        """The address phones on the home network can use to reach this machine:
        the one this machine would use to talk to the Jellyfin server."""
        host = urlparse(server).hostname or "192.168.0.1"
        port = urlparse(server).port or 80
        for target in ((host, port), ("192.168.0.1", 80), ("8.8.8.8", 80)):
            try:
                s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
                try:
                    s.connect(target)
                    ip = s.getsockname()[0]
                finally:
                    s.close()
                if ip and not ip.startswith("127."):
                    return ip
            except OSError:
                continue
        return socket.gethostbyname(socket.gethostname())

    # The phone page: a tiny HTTP server, two addresses, both under the secret.
    async def _phone_handle(self, reader: asyncio.StreamReader, writer: asyncio.StreamWriter):
        try:
            head = await asyncio.wait_for(reader.readuntil(b"\r\n\r\n"), 10)
            if len(head) > 16384:
                raise ValueError
            lines = head.decode("latin-1").split("\r\n")
            method, target, _ = (lines[0].split(" ") + ["", "", ""])[:3]
            headers = {}
            for ln in lines[1:]:
                if ":" in ln:
                    k, v = ln.split(":", 1)
                    headers[k.strip().lower()] = v.strip()
            body = b""
            n = int(headers.get("content-length", "0") or 0)
            if 0 < n <= 8192:
                body = await asyncio.wait_for(reader.readexactly(n), 10)
            status, page = await self._phone_route(method, target.split("?")[0], body)
        except Exception:
            status, page = 400, self._page("Something went wrong", "<p>Try again.</p>")
        data = page.encode("utf-8")
        reason = {200: "OK", 400: "Bad Request", 404: "Not Found", 410: "Gone"}.get(status, "OK")
        writer.write((f"HTTP/1.1 {status} {reason}\r\nContent-Type: text/html; charset=utf-8\r\n"
                      f"Content-Length: {len(data)}\r\nCache-Control: no-store\r\nReferrer-Policy: no-referrer\r\n"
                      "X-Frame-Options: DENY\r\nConnection: close\r\n\r\n").encode() + data)
        try:
            await writer.drain()
        finally:
            writer.close()

    async def _phone_route(self, method: str, path: str, body: bytes):
        pend = self.pending
        if not pend or not secrets.compare_digest(path.encode(), f"/{pend['secret']}/".encode()):
            if pend and secrets.compare_digest(path.encode(), f"/{pend['secret']}/signin".encode()) and method == "POST":
                return await self._phone_signin(pend, body)
            return 404, self._page("Not here", "<p>This sign-in link has closed. Open the sign-in screen on the TV again and scan the new code.</p>")
        if pend["done"]:
            return 200, self._done_page(pend["done"]["name"])
        if time.time() > pend["until"]:
            return 410, self._page("Timed out", "<p>Open the sign-in screen on the TV again.</p>")
        return 200, await self._form_page(pend)

    async def _phone_signin(self, pend: dict, body: bytes):
        if pend["done"]:
            return 200, self._done_page(pend["done"]["name"])
        if time.time() > pend["until"] or pend["tries"] >= PHONE_MAX_TRIES:
            return 410, self._page("Closed", "<p>Too many tries, or it timed out. Open the sign-in screen on the TV again.</p>")
        form = parse_qs(body.decode("utf-8", "replace"))
        name = (form.get("other", [""])[0] or form.get("name", [""])[0]).strip()
        pw = form.get("pw", [""])[0]
        try:
            prof = await self.password_sign_in(pend["server"], name, pw, via="phone")
        except (ValueError, JellyfinError) as e:
            pend["tries"] += 1
            return 200, await self._form_page(pend, error=str(e), chosen=name)
        pend["done"] = {"name": prof["user_name"], "via": "phone"}
        return 200, self._done_page(prof["user_name"])

    async def _form_page(self, pend: dict, error: str = "", chosen: str = "") -> str:
        try:
            users = await self.public_users(pend["server"])
        except Exception:
            users = []
        opts = "".join(
            f'<label class="who"><input type="radio" name="name" value="{html.escape(u["name"])}"'
            f'{" checked" if u["name"] == chosen else ""}><span class="av">{html.escape(u["initials"])}</span>'
            f'<span>{html.escape(u["name"])}</span></label>' for u in users)
        other_val = html.escape(chosen) if chosen and not any(u["name"] == chosen for u in users) else ""
        err = f'<p class="err">{html.escape(error)}</p>' if error else ""
        body = (
            f'{err}<form method="post" action="/{pend["secret"]}/signin" autocomplete="off">'
            f'<div class="list">{opts}</div>'
            f'<label class="lbl">{"Not on the list? " if users else ""}Jellyfin user name'
            f'<input name="other" value="{other_val}" autocapitalize="none" autocorrect="off"></label>'
            '<label class="lbl">Password<input type="password" name="pw" autocomplete="current-password"></label>'
            '<button>Sign in on the TV</button></form>'
            '<p class="small">Your password goes to your Jellyfin server and isn\'t saved anywhere.</p>')
        return self._page(f"Sign in to {html.escape(self.client)}", body)

    def _done_page(self, name: str) -> str:
        return self._page("You're in", f"<p>Signed in as <b>{html.escape(name)}</b>. You can put your phone down.</p>")

    @staticmethod
    def _page(title: str, body: str) -> str:
        # Catppuccin Mocha
        return ("<!doctype html><html lang=en><head><meta charset=utf-8>"
                "<meta name=viewport content='width=device-width,initial-scale=1'>"
                f"<title>{title}</title><style>"
                "body{background:#1e1e2e;color:#cdd6f4;font:17px system-ui,sans-serif;margin:0;padding:24px;max-width:480px}"
                "h1{color:#cba6f7;font-size:24px;margin:0 0 16px}.list{display:grid;gap:8px;margin-bottom:16px}"
                ".who{display:flex;align-items:center;gap:12px;background:#313244;border-radius:12px;padding:10px 12px}"
                ".who input{display:none}.who:has(input:checked){outline:2px solid #cba6f7;background:#45475a}"
                ".av{width:40px;height:40px;border-radius:50%;background:#b4befe;color:#1e1e2e;display:grid;place-items:center;font-weight:700}"
                ".lbl{display:block;margin:12px 0;color:#bac2de;font-size:15px}"
                "input[name=other],input[type=password]{display:block;width:100%;box-sizing:border-box;margin-top:6px;padding:12px;"
                "border-radius:10px;border:1px solid #585b70;background:#181825;color:#cdd6f4;font-size:17px}"
                "button{width:100%;padding:14px;border:0;border-radius:12px;background:#cba6f7;color:#1e1e2e;font-size:18px;font-weight:700;margin-top:8px}"
                ".err{background:#f38ba8;color:#1e1e2e;padding:10px 12px;border-radius:10px}.small{color:#9399b2;font-size:13px}"
                f"</style></head><body><h1>{title}</h1>{body}</body></html>")
