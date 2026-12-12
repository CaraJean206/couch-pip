"""
Forgejo update check, shared by all of CaraJean206's Decky plugins.

The plugin asks the home Forgejo server for its newest build and, if it is
newer than the one installed, hands the zip to Decky's own install prompt.

Where the newest build comes from, in order:
  1. the repo's latest Forgejo release, if it has a .zip asset
     (tag "v1.2.3" or "1.2.3");
  2. otherwise the newest commit on the default branch: package.json gives
     the version and release/<repo>.zip is the build (the file every plugin
     commits), both read from that exact commit so they always match.

The server address and owner are kept in one shared file,
~/homebrew/settings/forgejo-updates.json, so setting them in any plugin sets
them for all. Nothing here needs a login: the repos must be readable without
one (public, or "limited" visibility won't do, it has to be public).

Only the standard library is used. This file is identical in every plugin;
copy it, don't edit one copy.
"""

import hashlib
import io
import json
import os
import re
import urllib.error
import urllib.parse
import urllib.request
import zipfile

KIT_VERSION = 1

# Filled in for Cara's server; the shared settings file overrides them.
DEFAULT_URL = "http://192.168.1.6:3030"
DEFAULT_OWNER = "carajean"

PLUGIN_DIR = os.path.dirname(os.path.abspath(__file__))
MAX_ZIP = 64 * 1024 * 1024
TIMEOUT = 15


def _read_json(path):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return None


def _homebrew_dir():
    home = os.environ.get("DECKY_HOME")
    if home and os.path.isdir(home):
        return home
    # <homebrew>/plugins/<this plugin>
    return os.path.dirname(os.path.dirname(PLUGIN_DIR))


def _settings_paths():
    paths = [os.path.join(_homebrew_dir(), "settings", "forgejo-updates.json")]
    own = os.environ.get("DECKY_PLUGIN_SETTINGS_DIR")
    if own:
        paths.append(os.path.join(own, "forgejo-updates.json"))
    return paths


def plugin_info():
    """Name (as Decky knows it), repo name and installed version."""
    plugin = _read_json(os.path.join(PLUGIN_DIR, "plugin.json")) or {}
    package = _read_json(os.path.join(PLUGIN_DIR, "package.json")) or {}
    name = os.environ.get("DECKY_PLUGIN_NAME") or plugin.get("name") or ""
    version = os.environ.get("DECKY_PLUGIN_VERSION") or package.get("version") or "0.0.0"
    repo = package.get("name") or ""
    return {"name": name, "repo": repo, "version": version}


def load_settings():
    s = {"url": DEFAULT_URL, "owner": DEFAULT_OWNER, "auto": True}
    for p in _settings_paths():
        data = _read_json(p)
        if isinstance(data, dict):
            for k in ("url", "owner"):
                if isinstance(data.get(k), str):
                    s[k] = data[k]
            if isinstance(data.get("auto"), bool):
                s["auto"] = data["auto"]
            break
    s["url"] = s["url"].strip().rstrip("/")
    s["owner"] = s["owner"].strip()
    return s


def clean_url(url):
    url = (url or "").strip().rstrip("/")
    if url and not re.match(r"^https?://", url, re.I):
        url = "http://" + url
    if url:
        p = urllib.parse.urlparse(url)
        if not p.hostname or p.query or p.fragment or p.username:
            raise ValueError("That doesn't look like a server address")
    return url


def save_settings(url, owner, auto):
    url = clean_url(url)
    owner = (owner or "").strip()
    if owner and not re.match(r"^[A-Za-z0-9_.-]{1,64}$", owner):
        raise ValueError("Owner can only have letters, numbers, - _ and .")
    data = {"url": url, "owner": owner, "auto": bool(auto)}
    last = None
    for p in _settings_paths():
        try:
            os.makedirs(os.path.dirname(p), exist_ok=True)
            tmp = p + ".tmp"
            with open(tmp, "w", encoding="utf-8") as f:
                json.dump(data, f, indent=2)
            os.replace(tmp, p)
            try:  # plugins run as root or as the user; let both rewrite it
                os.chmod(p, 0o666)
            except OSError:
                pass
            return load_settings()
        except OSError as e:
            last = e
    raise OSError(f"Couldn't save settings: {last}")


def _parse_version(v):
    m = re.match(r"^v?(\d{1,4})\.(\d{1,4})\.(\d{1,4})$", (v or "").strip())
    return tuple(int(x) for x in m.groups()) if m else None


def is_newer(a, b):
    pa, pb = _parse_version(a), _parse_version(b)
    return bool(pa and pb and pa > pb)


def _get(url, limit=1024 * 1024):
    req = urllib.request.Request(url, headers={"Accept": "application/json, */*", "User-Agent": "decky-forgejo-update"})
    with urllib.request.urlopen(req, timeout=TIMEOUT) as r:
        data = r.read(limit + 1)
        if len(data) > limit:
            raise ValueError("response too large")
        return data


def _get_json(url):
    return json.loads(_get(url).decode("utf-8"))


def _q(s):
    return urllib.parse.quote(s, safe="")


def _latest_release(base, owner, repo):
    try:
        rel = _get_json(f"{base}/api/v1/repos/{_q(owner)}/{_q(repo)}/releases/latest")
    except urllib.error.HTTPError as e:
        if e.code == 404:
            return None
        raise
    version = _parse_version(rel.get("tag_name", ""))
    if not version or rel.get("draft") or rel.get("prerelease"):
        return None
    zips = [a for a in rel.get("assets") or [] if str(a.get("name", "")).lower().endswith(".zip")]
    if not zips:
        return None
    # Prefer the fixed name, then any versioned zip.
    zips.sort(key=lambda a: a.get("name") != f"{repo}.zip")
    return {"version": ".".join(map(str, version)), "zip": zips[0]["browser_download_url"], "source": "release"}


def _latest_commit(base, owner, repo):
    info = _get_json(f"{base}/api/v1/repos/{_q(owner)}/{_q(repo)}")
    branch = info.get("default_branch") or "main"
    br = _get_json(f"{base}/api/v1/repos/{_q(owner)}/{_q(repo)}/branches/{_q(branch)}")
    sha = (br.get("commit") or {}).get("id", "")
    if not re.match(r"^[0-9a-f]{40}([0-9a-f]{24})?$", sha):
        raise ValueError("Forgejo didn't return a commit for the main branch")
    raw = f"{base}/{_q(owner)}/{_q(repo)}/raw/commit/{sha}"
    package = json.loads(_get(f"{raw}/package.json").decode("utf-8"))
    version = package.get("version", "")
    if not _parse_version(version):
        raise ValueError("package.json on Forgejo has no usable version")
    return {"version": version, "zip": f"{raw}/release/{_q(repo)}.zip", "source": "main", "commit": sha[:10]}


def _check_zip(data, name, version):
    """The download must be a Decky plugin zip for this same plugin and version."""
    try:
        z = zipfile.ZipFile(io.BytesIO(data))
    except zipfile.BadZipFile:
        raise ValueError("The download isn't a zip")
    for n in z.namelist():
        parts = n.split("/")
        if len(parts) == 2 and parts[1] == "plugin.json":
            meta = json.loads(z.read(n).decode("utf-8"))
            if meta.get("name") != name:
                raise ValueError(f"The zip is for \"{meta.get('name')}\", not \"{name}\"")
            pkg = parts[0] + "/package.json"
            if pkg in z.namelist():
                got = json.loads(z.read(pkg).decode("utf-8")).get("version")
                if got != version:
                    raise ValueError(f"Forgejo says {version} but the zip holds {got}")
            return
    raise ValueError("The zip has no plugin.json")


def check():
    """Look for a newer build. Never raises: errors come back in "error"."""
    me = plugin_info()
    s = load_settings()
    out = {"current": me["version"], "name": me["name"], "url": s["url"], "owner": s["owner"],
           "auto": s["auto"], "update": None, "latest": None, "error": None}
    if not s["url"] or not s["owner"]:
        out["error"] = "Set your Forgejo address under Updates"
        return out
    if not me["repo"] or not me["name"]:
        out["error"] = "This plugin's package.json or plugin.json is missing"
        return out
    try:
        found = _latest_release(s["url"], s["owner"], me["repo"]) or _latest_commit(s["url"], s["owner"], me["repo"])
        out["latest"] = found["version"]
        if is_newer(found["version"], me["version"]):
            data = _get(found["zip"], MAX_ZIP)
            _check_zip(data, me["name"], found["version"])
            found["sha256"] = hashlib.sha256(data).hexdigest()
            out["update"] = found
    except urllib.error.HTTPError as e:
        if e.code == 404:
            out["error"] = f"Forgejo has no public repo {s['owner']}/{me['repo']}"
        elif e.code in (401, 403):
            out["error"] = f"{s['owner']}/{me['repo']} is private on Forgejo; make it public"
        else:
            out["error"] = f"Forgejo answered {e.code}"
    except urllib.error.URLError as e:
        out["error"] = f"Can't reach {s['url']} ({getattr(e, 'reason', e)})"
    except Exception as e:  # noqa: BLE001  shown to the user, never fatal
        out["error"] = str(e) or e.__class__.__name__
    return out


class ForgejoUpdates:
    """Mix into the plugin's Plugin class: class Plugin(ForgejoUpdates)."""

    async def forgejo_check(self):
        import asyncio
        return await asyncio.get_running_loop().run_in_executor(None, check)

    async def forgejo_get_settings(self):
        return load_settings()

    async def forgejo_set_settings(self, url: str, owner: str, auto: bool = True):
        try:
            return {"ok": True, "settings": save_settings(url, owner, auto)}
        except (OSError, ValueError) as e:
            return {"ok": False, "error": str(e)}
