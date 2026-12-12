"""
Couch PiP backend.

Drives the picture-in-picture browser page through Steam's Chromium (CEF)
DevTools endpoint, the same one Decky Loader itself uses (localhost:8080).
That lets the controller "remote" send real clicks, key presses and typed
text into the page, and control the video, while the game keeps the
controller.

No third-party Python packages are needed: the tiny HTTP + WebSocket client
below uses only the standard library.
"""

from __future__ import annotations

import asyncio
import base64
import json
import os
import struct
from urllib.parse import urlparse

try:
    import decky  # provided by Decky Loader at runtime

    log = decky.logger
except ImportError:  # local testing outside Decky
    import logging

    logging.basicConfig(level=logging.INFO)
    log = logging.getLogger("couch-pip")

CDP_HOST = "127.0.0.1"

try:
    with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "package.json")) as _f:
        PLUGIN_VERSION = json.load(_f).get("version", "")
except (OSError, ValueError):
    PLUGIN_VERSION = ""
MAX_HTTP_BODY = 8 * 1024 * 1024  # /json is a few KB
MAX_WS_MESSAGE = 64 * 1024 * 1024  # page snapshots are the largest messages
CDP_PORT = int(os.environ.get("COUCH_PIP_CDP_PORT", "8080"))

# Pages that belong to Steam itself and must never be driven by the remote.
STEAM_URL_PREFIXES = (
    "https://steamloopback.host",
    "http://steamloopback.host",
    "about:",
    "chrome",
    "devtools",
    "data:",
)


# --------------------------------------------------------------------------
# Minimal HTTP + WebSocket client (stdlib only)
# --------------------------------------------------------------------------


async def http_get_json(path: str, timeout: float = 3.0):
    reader, writer = await asyncio.wait_for(
        asyncio.open_connection(CDP_HOST, CDP_PORT), timeout
    )
    try:
        writer.write(
            f"GET {path} HTTP/1.1\r\nHost: {CDP_HOST}:{CDP_PORT}\r\n"
            "Connection: close\r\n\r\n".encode()
        )
        await writer.drain()
        # Chromium's DevTools server may keep the socket open, so read the
        # body by Content-Length instead of waiting for the connection to close.
        head = await asyncio.wait_for(reader.readuntil(b"\r\n\r\n"), timeout)
        length = None
        for line in head.split(b"\r\n"):
            if line.lower().startswith(b"content-length:"):
                length = int(line.split(b":", 1)[1].strip())
        if length is not None:
            if length > MAX_HTTP_BODY:
                raise ValueError("response too large")
            body = await asyncio.wait_for(reader.readexactly(length), timeout)
        else:
            body = await asyncio.wait_for(reader.read(MAX_HTTP_BODY), timeout)
            if b"chunked" in head.lower():
                body = _dechunk(body)
    finally:
        writer.close()
    return json.loads(body.decode("utf-8", "replace"))


def _dechunk(data: bytes) -> bytes:
    out = b""
    while data:
        size_line, _, rest = data.partition(b"\r\n")
        size = int(size_line.split(b";")[0] or b"0", 16)
        if size == 0:
            break
        out += rest[:size]
        data = rest[size + 2 :]
    return out


class WebSocket:
    def __init__(self, reader, writer):
        self.reader = reader
        self.writer = writer

    @classmethod
    async def connect(cls, url: str, timeout: float = 3.0):
        u = urlparse(url)
        reader, writer = await asyncio.wait_for(
            asyncio.open_connection(u.hostname, u.port or 80, limit=2**24), timeout
        )
        key = base64.b64encode(os.urandom(16)).decode()
        path = u.path + (("?" + u.query) if u.query else "")
        writer.write(
            (
                f"GET {path} HTTP/1.1\r\nHost: {u.hostname}:{u.port}\r\n"
                "Upgrade: websocket\r\nConnection: Upgrade\r\n"
                f"Sec-WebSocket-Key: {key}\r\nSec-WebSocket-Version: 13\r\n\r\n"
            ).encode()
        )
        await writer.drain()
        status = await asyncio.wait_for(reader.readuntil(b"\r\n\r\n"), timeout)
        if b" 101 " not in status.split(b"\r\n", 1)[0]:
            writer.close()
            raise ConnectionError(status.split(b"\r\n", 1)[0].decode())
        return cls(reader, writer)

    async def send(self, text: str):
        payload = text.encode()
        header = bytearray([0x81])  # FIN + text frame
        n = len(payload)
        if n < 126:
            header.append(0x80 | n)
        elif n < 65536:
            header.append(0x80 | 126)
            header += struct.pack("!H", n)
        else:
            header.append(0x80 | 127)
            header += struct.pack("!Q", n)
        mask = os.urandom(4)
        header += mask
        masked = bytes(b ^ mask[i % 4] for i, b in enumerate(payload))
        self.writer.write(bytes(header) + masked)
        await self.writer.drain()

    async def recv(self) -> str:
        message = b""
        while True:
            b1, b2 = await self.reader.readexactly(2)
            fin, opcode = b1 & 0x80, b1 & 0x0F
            n = b2 & 0x7F
            if n == 126:
                (n,) = struct.unpack("!H", await self.reader.readexactly(2))
            elif n == 127:
                (n,) = struct.unpack("!Q", await self.reader.readexactly(8))
            mask = await self.reader.readexactly(4) if b2 & 0x80 else None
            if n + len(message) > MAX_WS_MESSAGE:
                raise ConnectionError("message too large")
            data = await self.reader.readexactly(n)
            if mask:
                data = bytes(b ^ mask[i % 4] for i, b in enumerate(data))
            if opcode == 0x8:
                raise ConnectionError("websocket closed")
            if opcode == 0x9:  # ping -> pong
                self.writer.write(bytes([0x8A, 0x80 | len(data)]) + b"\0\0\0\0" + data)
                continue
            if opcode in (0x0, 0x1, 0x2):
                message += data
                if fin:
                    return message.decode("utf-8", "replace")

    def close(self):
        try:
            self.writer.close()
        except Exception:
            pass


class CDPSession:
    """One DevTools connection to one page, with request/response matching."""

    def __init__(self, target_id: str, ws: WebSocket):
        self.target_id = target_id
        self.ws = ws
        self.next_id = 0
        self.pending: dict[int, asyncio.Future] = {}
        self.reader_task = asyncio.ensure_future(self._read_loop())

    @classmethod
    async def open(cls, target: dict, focus: bool = True):
        ws = await WebSocket.connect(target["webSocketDebuggerUrl"])
        session = cls(target["id"], ws)
        if not focus:
            return session
        # Make the page believe it has focus, so keyboard input and
        # "is the tab visible" checks behave while the game is in front.
        try:
            await session.send("Emulation.setFocusEmulationEnabled", {"enabled": True})
        except Exception as e:  # older CEF builds may not have it
            log.warning(f"focus emulation unavailable: {e}")
        return session

    @property
    def alive(self):
        return not self.reader_task.done()

    async def _read_loop(self):
        try:
            while True:
                msg = json.loads(await self.ws.recv())
                fut = self.pending.pop(msg.get("id"), None)
                if fut and not fut.done():
                    fut.set_result(msg)
        except Exception as e:
            for fut in self.pending.values():
                if not fut.done():
                    fut.set_exception(ConnectionError(str(e)))
            self.pending.clear()

    async def send(self, method: str, params: dict | None = None, timeout: float = 5.0):
        if not self.alive:
            raise ConnectionError("session closed")
        self.next_id += 1
        mid = self.next_id
        fut = asyncio.get_event_loop().create_future()
        self.pending[mid] = fut
        await self.ws.send(json.dumps({"id": mid, "method": method, "params": params or {}}))
        msg = await asyncio.wait_for(fut, timeout)
        if "error" in msg:
            raise RuntimeError(msg["error"].get("message", str(msg["error"])))
        return msg.get("result", {})

    def close(self):
        self.reader_task.cancel()
        self.ws.close()


# --------------------------------------------------------------------------
# JavaScript run inside the PiP page
# --------------------------------------------------------------------------

# TV-style spatial navigation: move a visible highlight to the nearest
# clickable thing in the pressed direction. Works on any website.
JS_NAV = r"""
(() => {
  const dir = %s;
  const SEL = 'a[href],button,input:not([type=hidden]),select,textarea,summary,video,' +
    '[tabindex]:not([tabindex="-1"]),[role=button],[role=link],[role=menuitem],' +
    '[role=tab],[role=option],[role=checkbox],[role=switch],[contenteditable=true]';
  if (!document.getElementById('__cpip_style')) {
    const s = document.createElement('style');
    s.id = '__cpip_style';
    s.textContent = '.__cpip_focus{outline:4px solid #1a9fff !important;outline-offset:2px !important;' +
      'box-shadow:0 0 0 8px rgba(26,159,255,.35) !important;border-radius:4px}';
    (document.head || document.documentElement).appendChild(s);
  }
  const usable = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) return null;
    if (el.disabled) return null;
    const st = getComputedStyle(el);
    if (st.visibility === 'hidden' || st.display === 'none' || +st.opacity === 0) return null;
    return r;
  };
  let cur = window.__cpip_cur;
  if (!cur || !cur.isConnected || !usable(cur)) {
    const a = document.activeElement;
    cur = a && a !== document.body && a !== document.documentElement && usable(a) ? a : null;
  }
  const all = [...document.querySelectorAll(SEL)];
  let next = null;
  if (!cur) {
    // Nothing selected yet: start at the visible element closest to the top-left.
    let best = Infinity;
    for (const el of all) {
      const r = usable(el);
      if (!r || r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) continue;
      const d = Math.max(r.top, 0) * 2 + Math.max(r.left, 0);
      if (d < best) { best = d; next = el; }
    }
  } else {
    const c = usable(cur);
    const cx = c.left + c.width / 2, cy = c.top + c.height / 2;
    let best = Infinity;
    for (const el of all) {
      if (el === cur || cur.contains(el) || el.contains(cur)) continue;
      const r = usable(el);
      if (!r) continue;
      const x = r.left + r.width / 2, y = r.top + r.height / 2;
      let along, across;
      if (dir === 'right') { if (r.left < c.right - 1 && x <= cx + 1) continue; along = Math.max(0, r.left - c.right); across = (r.bottom > c.top && r.top < c.bottom) ? 0 : Math.abs(y - cy); }
      else if (dir === 'left') { if (r.right > c.left + 1 && x >= cx - 1) continue; along = Math.max(0, c.left - r.right); across = (r.bottom > c.top && r.top < c.bottom) ? 0 : Math.abs(y - cy); }
      else if (dir === 'down') { if (r.top < c.bottom - 1 && y <= cy + 1) continue; along = Math.max(0, r.top - c.bottom); across = (r.right > c.left && r.left < c.right) ? 0 : Math.abs(x - cx); }
      else { if (r.bottom > c.top + 1 && y >= cy - 1) continue; along = Math.max(0, c.top - r.bottom); across = (r.right > c.left && r.left < c.right) ? 0 : Math.abs(x - cx); }
      const score = along + across * 3;
      if (score < best) { best = score; next = el; }
    }
  }
  if (!next) {
    // Nothing further that way: scroll instead, so long pages stay reachable.
    const step = innerHeight * 0.6;
    if (dir === 'down') scrollBy({ top: step, behavior: 'smooth' });
    else if (dir === 'up') scrollBy({ top: -step, behavior: 'smooth' });
    return cur ? 'edge' : 'none';
  }
  if (cur) cur.classList.remove('__cpip_focus');
  next.classList.add('__cpip_focus');
  window.__cpip_cur = next;
  try { next.focus({ preventScroll: true }); } catch (e) {}
  next.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
  const label = (next.getAttribute('aria-label') || next.innerText || next.value || next.title || next.tagName || '').trim();
  return label.replace(/\s+/g, ' ').slice(0, 60) || next.tagName.toLowerCase();
})()
"""

# Center of the highlighted element, for a real mouse click.
JS_TARGET_POINT = r"""
(() => {
  let el = window.__cpip_cur;
  if (!el || !el.isConnected) el = document.activeElement;
  if (!el || el === document.body) return null;
  el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2,
           editable: el.matches('input,textarea,[contenteditable=true],select') };
})()
"""

# Video controls. Netflix forbids setting currentTime directly, so it uses
# Netflix's own player API for seeking.
JS_MEDIA = r"""
(() => {
  const action = %s, amount = %s;
  const J = window.__cpip_jf;
  if (J && J.sync && J.sync.group && action === 'toggle') return J.sync.toggle();
  if (J && J.sync && J.sync.group && action === 'seek') return J.sync.seek(amount);
  const vids = [...document.querySelectorAll('video')]
    .sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight);
  let v = vids.find(v => v.readyState > 0) || vids[0];
  // Music (Jellyfin and other players use an audio element): use it when no
  // video is playing.
  const viz = window.__cpip_viz;
  const music = [...document.querySelectorAll('audio')].find(a => !a.paused) ||
    (viz && viz.active && viz.active.tagName === 'AUDIO' ? viz.active : null) ||
    [...document.querySelectorAll('audio')].find(a => a.readyState > 0);
  if (music && (!v || v.paused || v.readyState === 0) && !['fill', 'videoonly'].includes(action)) v = music;
  if (!v) return 'No video on this page';
  switch (action) {
    case 'toggle':
      if (v.paused) { v.play(); return 'Playing'; }
      v.pause(); return 'Paused';
    case 'seek':
      if (location.hostname.includes('netflix.')) {
        try {
          const vp = netflix.appContext.state.playerApp.getAPI().videoPlayer;
          const p = vp.getVideoPlayerBySessionId(vp.getAllPlayerSessionIds()[0]);
          p.seek(p.getCurrentTime() + amount * 1000);
          return (amount > 0 ? '+' : '') + amount + 's';
        } catch (e) { return 'Netflix seek failed'; }
      }
      v.currentTime = Math.max(0, v.currentTime + amount);
      return (amount > 0 ? '+' : '') + amount + 's';
    case 'volume': {
      const h = window.__cpip;
      const cur = h && typeof h.opts.volume === 'number' ? h.opts.volume : v.volume;
      const next = Math.min(1, Math.max(0, Math.round((cur + amount) * 20) / 20));
      if (h && h.setVolume) h.setVolume(next); else { v.muted = false; v.volume = next; }
      return 'Volume ' + Math.round(next * 100) + '%%';
    }
    case 'mute':
      v.muted = !v.muted; return v.muted ? 'Muted' : 'Unmuted';
    case 'videoonly':
    case 'fill':
      return window.__cpip ? window.__cpip.toggleFill(v) : 'Page helper not loaded';
    case 'status':
      return { paused: v.paused, time: v.currentTime, duration: v.duration, volume: v.volume, muted: v.muted };
  }
  return 'Unknown action';
})()
"""

# Installed into every page the PiP view loads (and re-run on each new page):
# - hides scrollbars
# - "fill": makes the video player cover the whole PiP window
# - fills automatically when a real video starts (not muted previews/trailers)
# - turns the sites' own fullscreen buttons into "fill the PiP window"
# - draws the trackpad mouse cursor
JS_HELPER = r"""
(() => {
  // Google's sign-in: a passkey / security key request opens a browser dialog
  // outside the page, which the remote can't reach. Report it as unavailable
  // so Google offers its other sign-in methods.
  if (location.hostname === 'accounts.google.com' && !window.__cpip_no_webauthn && window.CredentialsContainer) {
    window.__cpip_no_webauthn = true;
    for (const name of ['get', 'create']) {
      const original = CredentialsContainer.prototype[name];
      CredentialsContainer.prototype[name] = function (options) {
        if (options && options.publicKey) {
          return Promise.reject(new DOMException('Not available in Couch PiP', 'NotAllowedError'));
        }
        return original.call(this, options);
      };
    }
    delete window.PublicKeyCredential;
  }

  const OPTS = __OPTS__;

  // Transparency: make the whole page see-through (the browser's own
  // background is made transparent from the backend).
  const applyLook = () => {
    const root = document.documentElement;
    if (!root) return;
    let s = document.getElementById('__cpip_look');
    const op = Math.min(1, Math.max(0.2, Number(OPTS.opacity) || 1));
    if (op >= 0.999) { if (s) s.remove(); return; }
    if (!s) {
      s = document.createElement('style');
      s.id = '__cpip_look';
      (document.head || root).appendChild(s);
    }
    s.textContent = `html { opacity: ${op} !important; }`;
  };
  applyLook();
  document.addEventListener('DOMContentLoaded', applyLook);

  // Music visualizer, two looks:
  // - bars: spectrum bars over the bottom of the website
  // - music player ("vizOnly"): the website is hidden and a slim see-through
  //   player strip (art, song, progress, bars, play/pause) sits along the bottom.
  // Both use whatever the page is playing (Jellyfin, YouTube...).
  if (!window.__cpip_viz) {
    const COLORS = ['#cba6f7', '#f5c2e7', '#eba0ac', '#fab387', '#f9e2af', '#a6e3a1',
      '#94e2d5', '#89dceb', '#74c7ec', '#89b4fa', '#b4befe'];  // Catppuccin Mocha
    const V = window.__cpip_viz = { opts: {}, ctx: null, analyser: null, mix: null, hooked: new WeakSet(),
      sources: 0, active: null, canvas: null, player: null, raf: 0, levels: [], peaks: [], loud: 0.25, last: '' };

    // Web Audio only sees the sound of same-site media (or the browser's own
    // blob streams). Hooking other media would make it silent, so skip it.
    const canHook = (el) => {
      if (el.srcObject) return false;
      const src = el.currentSrc || el.src;
      if (!src) return false;
      try {
        const u = new URL(src, location.href);
        return u.protocol === 'blob:' || u.origin === location.origin || el.crossOrigin !== null;
      } catch (e) { return false; }
    };
    const ensureCtx = async () => {
      if (!V.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) { V.last = 'no Web Audio'; return false; }
        V.ctx = new AC();
        V.mix = V.ctx.createGain();
        V.analyser = V.ctx.createAnalyser();
        V.analyser.fftSize = 4096;
        V.analyser.smoothingTimeConstant = 0.72;
        V.mix.connect(V.analyser);
      }
      if (V.ctx.state !== 'running') {
        try { await Promise.race([V.ctx.resume(), new Promise((r) => setTimeout(r, 800))]); } catch (e) {}
      }
      return V.ctx.state === 'running';
    };
    const hook = async (el) => {
      if (!(el instanceof HTMLMediaElement)) return;
      if (!el.paused) V.active = el;
      if (!V.opts.viz || V.hooked.has(el) || !canHook(el)) return;
      // Never route sound through a stopped audio engine: it would go quiet.
      if (!(await ensureCtx())) { V.last = 'audio engine not running'; return; }
      if (V.hooked.has(el)) return;
      try {
        const src = V.ctx.createMediaElementSource(el);
        src.connect(V.ctx.destination);
        src.connect(V.mix);
        V.hooked.add(el);
        V.sources++;
        V.last = 'listening to ' + el.tagName.toLowerCase();
      } catch (e) { V.hooked.add(el); V.last = 'hook failed: ' + e.message; }
    };
    document.addEventListener('playing', (e) => hook(e.target), true);
    try {
      const play = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function () {
        const r = play.apply(this, arguments);
        const el = this;
        Promise.resolve(r).then(() => hook(el), () => {});
        return r;
      };
    } catch (e) {}
    const hookAll = () => document.querySelectorAll('audio,video').forEach((el) => { if (!el.paused) hook(el); });

    // The media the player shows: the one playing, else the last one that played.
    V.media = () => {
      const all = [...document.querySelectorAll('audio,video')];
      return all.find((el) => !el.paused) || (V.active && !V.active.paused ? V.active : null) ||
        V.active || all.find((el) => el.readyState > 0) || null;
    };

    // ---- bars over the page -------------------------------------------
    const ensureCanvas = () => {
      if (V.canvas && V.canvas.isConnected) return V.canvas;
      const c = document.createElement('canvas');
      c.id = '__cpip_viz';
      c.style.cssText = 'position:fixed;left:0;bottom:0;width:100vw;pointer-events:none;' +
        'z-index:2147483644;visibility:visible !important;display:block;';
      document.documentElement.appendChild(c);
      V.canvas = c;
      return c;
    };

    // ---- music player strip ----------------------------------------------
    // Built with DOM calls (sites like YouTube block inserting raw HTML), in a
    // shadow root so the site's styles can't reach it. Sized from the picture's
    // height, so it fits any picture size.
    const NS = 'http://www.w3.org/2000/svg';
    const icon = (d, fill) => {
      const svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('aria-hidden', 'true');
      const p = document.createElementNS(NS, 'path');
      p.setAttribute('d', d);
      p.setAttribute('fill', fill);
      svg.appendChild(p);
      return { svg, p };
    };
    const PAUSE = 'M6 4h4v16H6zM14 4h4v16h-4z', PLAY = 'M7 4v16l13-8z';
    const PLAYER_CSS = `
      :host { all: initial; }
      .strip { position: fixed; left: .875em; right: .875em; bottom: .875em; height: 5.75em; box-sizing: border-box;
        display: flex; align-items: center; gap: .875em; padding: .75em .875em; border-radius: 1.125em;
        background: rgba(30,30,46,.62); box-shadow: 0 .5em 1.75em rgba(17,17,27,.5);
        font-family: Inter, system-ui, sans-serif; color: #cdd6f4; z-index: 2147483644; pointer-events: auto; }
      .art { width: 4em; height: 4em; flex: none; border-radius: .625em; background: #45475a center / cover no-repeat;
        display: flex; align-items: center; justify-content: center; }
      .art svg { width: 1.75em; height: 1.75em; }
      .art.has svg { display: none; }
      .text { width: 10.625em; flex: none; min-width: 0; display: flex; flex-direction: column; gap: .125em; }
      .title { font-size: 1.0625em; font-weight: 700; line-height: 1.25; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .artist { font-size: .8125em; color: #bac2de; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .track { height: .1875em; border-radius: .125em; background: rgba(205,214,244,.18); margin-top: .375em; }
      .fill { height: 100%; width: 0; border-radius: .125em; background: #cba6f7; }
      canvas { flex: 1 1 auto; min-width: 0; height: 3.5em; display: block; }
      button { all: unset; flex: none; width: 3em; height: 3em; border-radius: 50%; background: #cba6f7; cursor: pointer;
        display: flex; align-items: center; justify-content: center; }
      button:focus-visible { outline: .2em solid #b4befe; outline-offset: .15em; }
      button svg { width: 1.25em; height: 1.25em; }
    `;
    const ensurePlayer = () => {
      if (V.player && V.player.host.isConnected) return V.player;
      const host = document.createElement('div');
      host.id = '__cpip_player';
      host.style.cssText = 'visibility:visible !important;display:block !important;';
      const root = host.attachShadow({ mode: 'open' });
      const style = document.createElement('style');
      style.textContent = PLAYER_CSS;
      const strip = document.createElement('div');
      strip.className = 'strip';
      const art = document.createElement('div');
      art.className = 'art';
      art.setAttribute('role', 'img');
      art.setAttribute('aria-label', 'Album art');
      const note = document.createElementNS(NS, 'svg');
      note.setAttribute('viewBox', '0 0 24 24');
      note.setAttribute('aria-hidden', 'true');
      note.setAttribute('fill', 'none');
      note.setAttribute('stroke', '#cba6f7');
      note.setAttribute('stroke-width', '1.6');
      for (const [tag, attrs] of [['path', { d: 'M9 18V5l12-2v13' }], ['circle', { cx: 6, cy: 18, r: 3 }], ['circle', { cx: 18, cy: 16, r: 3 }]]) {
        const e = document.createElementNS(NS, tag);
        for (const k in attrs) e.setAttribute(k, attrs[k]);
        note.appendChild(e);
      }
      art.appendChild(note);
      const text = document.createElement('div');
      text.className = 'text';
      const title = document.createElement('div');
      title.className = 'title';
      const artist = document.createElement('div');
      artist.className = 'artist';
      const track = document.createElement('div');
      track.className = 'track';
      const fill = document.createElement('div');
      fill.className = 'fill';
      track.appendChild(fill);
      text.append(title, artist, track);
      const canvas = document.createElement('canvas');
      canvas.setAttribute('aria-hidden', 'true');
      const btn = document.createElement('button');
      const ic = icon(PAUSE, '#1e1e2e');
      btn.appendChild(ic.svg);
      btn.addEventListener('click', () => {
        const m = V.media();
        if (!m) return;
        if (m.paused) m.play(); else m.pause();
      });
      strip.append(art, text, canvas, btn);
      root.append(style, strip);
      document.documentElement.appendChild(host);
      V.player = { host, art, title, artist, fill, canvas, btn, path: ic.p, artUrl: null };
      return V.player;
    };
    const updatePlayer = (P) => {
      const unit = Math.min(28, Math.max(11, innerHeight * 0.26 / 5.75));
      P.host.style.fontSize = unit + 'px';
      const m = navigator.mediaSession && navigator.mediaSession.metadata;
      const media = V.media();
      const title = (m && m.title) || (media ? document.title : '') || 'Waiting for music…';
      if (P.title.textContent !== title) P.title.textContent = title;
      const artist = (m && [m.artist, m.album].filter(Boolean).join(' · ')) || '';
      if (P.artist.textContent !== artist) P.artist.textContent = artist;
      const art = m && m.artwork && m.artwork.length ? m.artwork[m.artwork.length - 1].src : null;
      if (art !== P.artUrl) {
        P.artUrl = art;
        P.art.style.backgroundImage = art ? `url("${String(art).replace(/["\\]/g, '')}")` : '';
        P.art.classList.toggle('has', !!art);
      }
      const pct = media && media.duration > 0 && isFinite(media.duration) ? media.currentTime / media.duration * 100 : 0;
      P.fill.style.width = pct.toFixed(2) + '%';
      const playing = !!(media && !media.paused);
      const d = playing ? PAUSE : PLAY;
      if (P.path.getAttribute('d') !== d) P.path.setAttribute('d', d);
      P.btn.setAttribute('aria-label', playing ? 'Pause' : 'Play');
    };

    const applyOnly = () => {
      let s = document.getElementById('__cpip_viz_only');
      if (!(V.opts.viz && V.opts.vizOnly)) { if (s) s.remove(); return; }
      if (!s) {
        s = document.createElement('style');
        s.id = '__cpip_viz_only';
        (document.head || document.documentElement).appendChild(s);
      }
      s.textContent = 'html, body { background: transparent !important; background-image: none !important; } ' +
        'body { visibility: hidden !important; } #__cpip_cursor { visibility: visible !important; }';
    };

    const anyPlaying = () => [...document.querySelectorAll('audio,video')].some((el) => !el.paused && V.hooked.has(el)) ||
      !!(V.active && !V.active.paused && V.hooked.has(V.active));

    // Bar heights 0..1, following the music.
    const measure = (n) => {
      if (V.levels.length !== n) { V.levels = new Array(n).fill(0); V.peaks = new Array(n).fill(0); }
      if (V.analyser && anyPlaying()) {
        const bins = V.analyser.frequencyBinCount;
        const data = new Uint8Array(bins);
        V.analyser.getByteFrequencyData(data);
        const hzPerBin = V.ctx.sampleRate / 2 / bins;
        const lo = 40, hi = 16000;
        let frameMax = 0;
        const raw = [];
        for (let i = 0; i < n; i++) {
          const f0 = lo * Math.pow(hi / lo, i / n), f1 = lo * Math.pow(hi / lo, (i + 1) / n);
          const b0 = Math.max(1, Math.floor(f0 / hzPerBin)), b1 = Math.max(b0 + 1, Math.ceil(f1 / hzPerBin));
          let v = 0;
          for (let b = b0; b < b1 && b < bins; b++) v = Math.max(v, data[b]);
          raw.push(v / 255);
          frameMax = Math.max(frameMax, v / 255);
        }
        // Follow the overall loudness, so quiet songs and low volume still move.
        V.loud = Math.max(0.25, frameMax > V.loud ? frameMax : V.loud * 0.995);
        for (let i = 0; i < n; i++) V.levels[i] = Math.max(V.levels[i] * 0.82, Math.pow(raw[i] / V.loud, 1.6));
      } else {
        for (let i = 0; i < n; i++) V.levels[i] *= 0.9;
      }
      for (let i = 0; i < n; i++) V.peaks[i] = Math.max(V.peaks[i] - 0.006, V.levels[i]);
    };

    const paintBars = (c, cssW, cssH, n, gapFrac, peaks) => {
      const dpr = window.devicePixelRatio || 1;
      const W = Math.max(1, Math.round(cssW * dpr)), H = Math.max(1, Math.round(cssH * dpr));
      if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
      const g = c.getContext('2d');
      g.clearRect(0, 0, W, H);
      const grad = g.createLinearGradient(0, 0, W, 0);
      COLORS.forEach((col, i) => grad.addColorStop(i / (COLORS.length - 1), col));
      const top = peaks ? 8 * dpr : 0;
      const room = H - top;
      const slot = W / n, bw = Math.max(1.5 * dpr, slot * (1 - gapFrac)), r = Math.min(bw / 2, 4 * dpr);
      g.fillStyle = grad;
      g.globalAlpha = 0.92;
      for (let i = 0; i < n; i++) {
        const h = Math.max(2 * dpr, V.levels[i] * room);
        const x = i * slot + (slot - bw) / 2, y = H - h;
        g.beginPath();
        if (g.roundRect) g.roundRect(x, y, bw, h, [r, r, 1, 1]); else g.rect(x, y, bw, h);
        g.fill();
        if (peaks) g.fillRect(x, H - Math.max(2 * dpr, V.peaks[i] * room) - 5 * dpr, bw, 2 * dpr);
      }
      g.globalAlpha = 1;
    };

    const draw = () => {
      V.raf = 0;
      const on = !!V.opts.viz, only = on && !!V.opts.vizOnly;
      if (!on || only) { if (V.canvas) V.canvas.remove(); V.canvas = null; }
      if (!only && V.player) { V.player.host.remove(); V.player = null; }
      if (!on) return;
      V.raf = requestAnimationFrame(draw);
      if (only) {
        const P = ensurePlayer();
        updatePlayer(P);
        const r = P.canvas.getBoundingClientRect();
        const n = Math.max(8, Math.min(48, Math.floor(r.width / 9)));
        measure(n);
        paintBars(P.canvas, r.width, r.height, n, 0.3, false);
      } else {
        const c = ensureCanvas();
        const cssH = Math.round(innerHeight * Math.min(1, Math.max(0.1, Number(V.opts.vizHeight) || 0.35)));
        c.style.height = cssH + 'px';
        const n = Math.max(12, Math.min(72, Math.floor(innerWidth / 16)));
        measure(n);
        paintBars(c, innerWidth, cssH, n, 0.38, true);
      }
    };

    V.update = (opts) => {
      V.opts = { viz: !!opts.viz, vizOnly: !!opts.vizOnly, vizHeight: opts.vizHeight };
      applyOnly();
      if (V.opts.viz) hookAll();
      if (!V.raf) V.raf = requestAnimationFrame(draw);
    };
    V.status = () => ({ on: V.opts.viz, only: V.opts.vizOnly, sources: V.sources,
      engine: V.ctx ? V.ctx.state : 'none', last: V.last });
    document.addEventListener('DOMContentLoaded', applyOnly);
  }
  window.__cpip_viz.update(OPTS);

  if (window.__cpip) {
    Object.assign(window.__cpip.opts, OPTS);
    if (typeof OPTS.volume === 'number') window.__cpip.setVolume(OPTS.volume);
    return 'updated';
  }

  const css = `
    *::-webkit-scrollbar { width: 0 !important; height: 0 !important; display: none !important; }
    html, body { scrollbar-width: none !important; }
    .__cpip_fill { position: fixed !important; inset: 0 !important; left: 0 !important; top: 0 !important;
      width: 100vw !important; height: 100vh !important; max-width: none !important; max-height: none !important;
      min-width: 0 !important; min-height: 0 !important; margin: 0 !important; padding: 0 !important;
      transform: none !important; z-index: 2147483640 !important; background: #000 !important; }
    #__cpip_shield { position: fixed; inset: 0; z-index: 2147483645; pointer-events: none; background: rgba(0,0,0,0.004); }
    video.__cpip_fill, .__cpip_fill video { width: 100% !important; height: 100% !important; left: 0 !important;
      top: 0 !important; object-fit: contain !important; }
    .__cpip_hide { visibility: hidden !important; }
    .__cpip_anc { transform: none !important; filter: none !important; perspective: none !important;
      contain: none !important; will-change: auto !important; backdrop-filter: none !important;
      container-type: normal !important; content-visibility: visible !important; }
    html.__cpip_filled, html.__cpip_filled body { overflow: hidden !important; }
    #__cpip_cursor { position: fixed; left: 0; top: 0; width: 22px; height: 22px; z-index: 2147483647;
      pointer-events: none; transition: opacity .3s; opacity: 0; filter: drop-shadow(0 1px 2px rgba(0,0,0,.8)); }
  `;
  const addStyle = () => {
    if (document.getElementById('__cpip_helper_style')) return;
    const s = document.createElement('style');
    s.id = '__cpip_helper_style';
    s.textContent = css;
    (document.head || document.documentElement).appendChild(s);
  };
  if (document.documentElement) addStyle();
  document.addEventListener('DOMContentLoaded', addStyle);

  const state = { el: null, video: null, hidden: [], ancestors: [], dismissed: null, failed: new WeakSet(), last: '' };

  // The player box: the outermost ancestor that is the same size as the video,
  // so controls and subtitles come along.
  const playerFor = (v) => {
    const r = v.getBoundingClientRect();
    let best = v, el = v.parentElement;
    while (el && el !== document.body && el !== document.documentElement) {
      const p = el.getBoundingClientRect();
      if (Math.abs(p.width - r.width) > 6 || Math.abs(p.height - r.height) > 6) break;
      best = el;
      el = el.parentElement;
    }
    return best;
  };

  const largestVideo = () => [...document.querySelectorAll('video')]
    .sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)[0] || null;

  const unfill = () => {
    const sh = document.getElementById('__cpip_shield');
    if (sh) sh.remove();
    if (state.el) state.el.classList.remove('__cpip_fill');
    state.hidden.forEach((e) => e.classList.remove('__cpip_hide'));
    state.hidden = [];
    state.ancestors.forEach((e) => e.classList.remove('__cpip_anc'));
    state.ancestors = [];
    state.el = null;
    state.video = null;
    document.documentElement.classList.remove('__cpip_filled');
  };

  // Is the filled player really covering the window, with its video on screen?
  const coversWindow = (el, video) => {
    const r = el.getBoundingClientRect();
    const okBox = Math.abs(r.left) < 4 && Math.abs(r.top) < 4 &&
      Math.abs(r.width - innerWidth) < 8 && Math.abs(r.height - innerHeight) < 8;
    if (!okBox || !video) return okBox;
    const v = video.getBoundingClientRect();
    const visible = v.width > 40 && v.height > 40 && v.right > 0 && v.bottom > 0 &&
      v.left < innerWidth && v.top < innerHeight && getComputedStyle(video).visibility === 'visible';
    return visible;
  };

  const applyFill = (el, video) => {
    addStyle();
    el.classList.add('__cpip_fill');
    for (let node = el; node && node !== document.documentElement; node = node.parentElement) {
      const parent = node.parentElement;
      if (!parent) break;
      // Ancestors must not pin "fixed" to themselves (transform, filter, contain...).
      if (parent !== document.documentElement && parent !== document.body) {
        parent.classList.add('__cpip_anc');
        state.ancestors.push(parent);
      }
      // Hide everything that isn't the player or one of its ancestors.
      for (const sib of parent.children) {
        if (sib !== node && !sib.classList.contains('__cpip_hide') && sib.tagName !== 'STYLE' && sib.tagName !== 'SCRIPT') {
          sib.classList.add('__cpip_hide');
          state.hidden.push(sib);
        }
      }
    }
    state.el = el;
    state.video = video || el.querySelector('video') || (el.tagName === 'VIDEO' ? el : null);
    document.documentElement.classList.add('__cpip_filled');
    // A nearly invisible layer over the video keeps the browser drawing the
    // video itself instead of handing it to a display shortcut that Steam's
    // view may not show.
    const shield = document.createElement('div');
    shield.id = '__cpip_shield';
    document.documentElement.appendChild(shield);
  };

  // Fill the window with the player; if that doesn't work on this site, try
  // the bare video, and if that fails too, put the page back as it was rather
  // than leave a black window.
  const fill = (el, video) => {
    if (!el) return false;
    unfill();
    applyFill(el, video);
    if (coversWindow(el, state.video)) { state.last = 'filled player'; return true; }
    const v = state.video;
    if (v && el !== v) {
      unfill();
      applyFill(v, v);
      if (coversWindow(v, v)) { state.last = 'filled video only'; return true; }
    }
    unfill();
    if (v) state.failed.add(v);
    state.last = 'fill failed, page left as is';
    return false;
  };

  const status = () => {
    const vids = [...document.querySelectorAll('video')].map((v) => {
      const r = v.getBoundingClientRect();
      return { w: Math.round(r.width), h: Math.round(r.height), x: Math.round(r.left), y: Math.round(r.top),
        paused: v.paused, muted: v.muted, duration: v.duration, ready: v.readyState };
    });
    const f = state.el && state.el.getBoundingClientRect();
    return { filled: !!state.el, fillTag: state.el ? state.el.tagName.toLowerCase() + (state.el.id ? '#' + state.el.id : '') : null,
      fillRect: f ? [f.left, f.top, f.width, f.height].map(Math.round) : null, window: [innerWidth, innerHeight],
      last: state.last, autofill: window.__cpip.opts.autofill, videos: vids };
  };

  const toggleFill = (v) => {
    if (state.el) {
      const dv = state.video;
      state.dismissed = dv ? { video: dv, src: dv.currentSrc || dv.src } : null;
      unfill();
      return 'Full page';
    }
    v = v || largestVideo();
    if (!v) return 'No video on this page';
    state.dismissed = null;
    return fill(playerFor(v), v) ? 'Filling window' : "Couldn't fill on this site";
  };

  // Sites' fullscreen buttons: fill the PiP window instead of the real screen.
  let fsEl = null, lastFs = null;
  const fireFs = () => {
    const target = fsEl || lastFs || document;
    for (const name of ['fullscreenchange', 'webkitfullscreenchange']) {
      target.dispatchEvent(new Event(name, { bubbles: true }));
    }
  };
  const request = function () {
    const el = this === document.documentElement || this === document.body
      ? (largestVideo() ? playerFor(largestVideo()) : null) : this;
    if (el) fill(el, el.querySelector ? el.querySelector('video') : null);
    fsEl = lastFs = this;
    setTimeout(fireFs, 0);
    return Promise.resolve();
  };
  const exit = function () {
    unfill();
    fsEl = null;
    setTimeout(fireFs, 0);
    return Promise.resolve();
  };
  try {
    Element.prototype.requestFullscreen = request;
    Element.prototype.webkitRequestFullscreen = request;
    Element.prototype.webkitRequestFullScreen = request;
    Document.prototype.exitFullscreen = exit;
    Document.prototype.webkitExitFullscreen = exit;
    Document.prototype.webkitCancelFullScreen = exit;
    for (const name of ['fullscreenElement', 'webkitFullscreenElement', 'webkitCurrentFullScreenElement']) {
      Object.defineProperty(Document.prototype, name, { configurable: true, get: () => fsEl });
    }
    for (const name of ['fullscreenEnabled', 'webkitFullscreenEnabled']) {
      Object.defineProperty(Document.prototype, name, { configurable: true, get: () => true });
    }
    Object.defineProperty(Document.prototype, 'webkitIsFullScreen', { configurable: true, get: () => !!fsEl });
  } catch (e) {}
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && fsEl) document.exitFullscreen();
  }, true);

  // Auto-fill when a real video plays; undo when it goes away or ends.
  // Wait until it has played steadily for a few seconds, so the site has
  // finished setting up its player first (filling too early can leave
  // Steam's view showing a blank picture).
  const isRealPlayback = (v) => !v.paused && !v.muted && v.readyState > 2 &&
    (v.duration > 90 || v.duration === Infinity) && v.getBoundingClientRect().width > 80;
  const SETTLE_SECONDS = 3;
  let watch = null; // { video, src, start }
  setInterval(() => {
    if (state.el && (!state.el.isConnected || (state.video && (!state.video.isConnected || state.video.ended)))) {
      unfill();
      fsEl = null;
    }
    if (!window.__cpip.opts.autofill || state.el) { watch = null; return; }
    const v = [...document.querySelectorAll('video')].filter((x) => isRealPlayback(x) && !state.failed.has(x))
      .sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)[0];
    const d = state.dismissed;
    if (!v || (d && d.video === v && d.src === (v.currentSrc || v.src))) { watch = null; return; }
    const src = v.currentSrc || v.src;
    if (!watch || watch.video !== v || watch.src !== src) {
      watch = { video: v, src, start: v.currentTime };
      return;
    }
    if (v.currentTime - watch.start >= SETTLE_SECONDS) {
      watch = null;
      fill(playerFor(v), v);
    }
  }, 1000);

  // When the picture changes size (remote opened or closed, size slider),
  // redo the fill so Steam's view draws it fresh at the new size.
  let resizeTimer = null;
  window.addEventListener('resize', () => {
    if (!state.el) return;
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (!state.el) return;
      const el = state.el, v = state.video;
      unfill();
      requestAnimationFrame(() => requestAnimationFrame(() => fill(el, v)));
    }, 400);
  });

  // Trackpad cursor.
  const cursor = { x: innerWidth / 2, y: innerHeight / 2, el: null, timer: null };
  const showCursor = () => {
    if (!cursor.el || !cursor.el.isConnected) {
      const c = document.createElement('div');
      c.id = '__cpip_cursor';
      // Built with DOM calls: sites like YouTube block inserting raw HTML.
      const NS = 'http://www.w3.org/2000/svg';
      const svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('width', '22');
      svg.setAttribute('height', '22');
      const path = document.createElementNS(NS, 'path');
      path.setAttribute('d', 'M3 2l7 19 2.6-7.6L20 11z');
      path.setAttribute('fill', '#fff');
      path.setAttribute('stroke', '#000');
      path.setAttribute('stroke-width', '1.5');
      path.setAttribute('stroke-linejoin', 'round');
      svg.appendChild(path);
      c.appendChild(svg);
      document.documentElement.appendChild(c);
      cursor.el = c;
    }
    cursor.el.style.transform = `translate(${cursor.x - 3}px, ${cursor.y - 2}px)`;
    cursor.el.style.opacity = '1';
    clearTimeout(cursor.timer);
    cursor.timer = setTimeout(() => { if (cursor.el) cursor.el.style.opacity = '0'; }, 3000);
  };
  const pointer = (dx, dy) => {
    cursor.x = Math.min(innerWidth - 1, Math.max(0, cursor.x + dx * innerWidth));
    cursor.y = Math.min(innerHeight - 1, Math.max(0, cursor.y + dy * innerHeight));
    showCursor();
    return { x: cursor.x, y: cursor.y, h: innerHeight };
  };

  // Volume: remember the level chosen with Couch PiP and keep it. Sites like
  // YouTube re-apply their own saved volume (new video, ads, audio changes).
  const ytPlayer = () => {
    const p = document.getElementById('movie_player');
    return p && typeof p.setVolume === 'function' ? p : null;
  };
  const setVolume = (level) => {
    window.__cpip.opts.volume = level;
    const yt = ytPlayer();
    if (yt) {
      try { if (yt.isMuted && yt.isMuted()) yt.unMute(); yt.setVolume(Math.round(level * 100)); } catch (e) {}
    }
    const media = [...document.querySelectorAll('video,audio')];
    const viz = window.__cpip_viz;
    if (viz && viz.active && !media.includes(viz.active)) media.push(viz.active);
    for (const v of media) {
      v.muted = false;
      if (Math.abs(v.volume - level) > 0.004) v.volume = level;
    }
  };
  // A change made by hand on the page (its own volume slider) becomes the new level.
  let lastInput = 0;
  for (const t of ['pointerdown', 'pointerup', 'keydown', 'wheel']) {
    document.addEventListener(t, (e) => { if (e.isTrusted) lastInput = Date.now(); }, true);
  }
  let keeping = false;
  const keepVolume = (e) => {
    const v = e.target;
    const want = window.__cpip && window.__cpip.opts.volume;
    if (!(v instanceof HTMLMediaElement) || typeof want !== 'number' || keeping) return;
    if (Math.abs(v.volume - want) < 0.01) return;
    if (e.type === 'volumechange' && Date.now() - lastInput < 1500) {
      window.__cpip.opts.volume = v.volume;  // changed by hand: keep the new level
      return;
    }
    keeping = true;
    setTimeout(() => { setVolume(want); keeping = false; }, 50);
  };
  for (const t of ['volumechange', 'loadedmetadata', 'playing']) document.addEventListener(t, keepVolume, true);

  window.__cpip = { opts: OPTS, fill, unfill, toggleFill, pointer, playerFor, state, status, setVolume };
  return 'installed';
})()
"""

# Real key presses, sent through DevTools so the page's default actions run.
KEYS = {
    "Enter": ("Enter", "Enter", 13, "\r"),
    "Escape": ("Escape", "Escape", 27, None),
    "Backspace": ("Backspace", "Backspace", 8, None),
    "Tab": ("Tab", "Tab", 9, None),
    "Space": (" ", "Space", 32, " "),
    "ArrowLeft": ("ArrowLeft", "ArrowLeft", 37, None),
    "ArrowUp": ("ArrowUp", "ArrowUp", 38, None),
    "ArrowRight": ("ArrowRight", "ArrowRight", 39, None),
    "ArrowDown": ("ArrowDown", "ArrowDown", 40, None),
    "f": ("f", "KeyF", 70, "f"),
    "k": ("k", "KeyK", 75, "k"),
    "m": ("m", "KeyM", 77, "m"),
}


# --------------------------------------------------------------------------
# Jellyfin: browse in the Quick Access Menu, play in the picture
# --------------------------------------------------------------------------

# The player that runs inside the picture's page. The page is a small page of
# the Jellyfin server itself (its public info), so the music and video come
# from the same site as the page: the visualizer can hear the music, and the
# player can tell the server what is playing (resume points, watched).
JS_JF = r"""
(() => {
  if (window.__cpip_jf) return 'ready';
  const J = window.__cpip_jf = { cfg: null, queue: [], index: -1, cur: null, error: '', errors: 0, hls: null, timer: 0 };
  const VERSION = __VERSION__;

  const auth = () => `MediaBrowser Client="Couch PiP", Device="Steam Machine", DeviceId="${J.cfg.deviceId}", ` +
    `Version="${VERSION}", Token="${J.cfg.token}"`;
  const api = (path, opts = {}) => fetch(location.origin + path, Object.assign({}, opts, {
    headers: Object.assign({ Authorization: auth(), 'Content-Type': 'application/json' }, opts.headers || {}),
  }));
  const post = (path, body) => api(path, { method: 'POST', body: JSON.stringify(body), keepalive: true }).catch(() => {});

  // What Steam's browser can play as it is. Anything else the server converts
  // (HLS, H.264 + AAC), which plays through hls.js.
  const PROFILE = {
    MaxStreamingBitrate: 120000000,
    MaxStaticBitrate: 120000000,
    MusicStreamingTranscodingBitrate: 320000,
    DirectPlayProfiles: [
      { Container: 'mp4,m4v', Type: 'Video', VideoCodec: 'h264,vp9,av1', AudioCodec: 'aac,mp3,opus,flac' },
      { Container: 'webm', Type: 'Video', VideoCodec: 'vp8,vp9,av1', AudioCodec: 'vorbis,opus' },
    ],
    TranscodingProfiles: [
      { Container: 'ts', Type: 'Video', AudioCodec: 'aac,mp3', VideoCodec: 'h264', Context: 'Streaming',
        Protocol: 'hls', MaxAudioChannels: '2', MinSegments: '1', BreakOnNonKeyFrames: true },
    ],
    ContainerProfiles: [], CodecProfiles: [], SubtitleProfiles: [],
  };

  const el = (kind) => {
    const id = kind === 'audio' ? '__cpip_jf_audio' : '__cpip_jf_video';
    let m = document.getElementById(id);
    if (m) return m;
    m = document.createElement(kind);
    m.id = id;
    m.preload = 'auto';
    if (kind === 'audio') m.style.cssText = 'display:none';
    else m.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;object-fit:contain;background:#000;' +
      'z-index:2147483640;visibility:visible !important;display:none';
    m.addEventListener('ended', () => { report('Stopped'); if (J.sync.group) J.sync.ended(); else J.next(true); });
    m.addEventListener('error', () => fail('This file could not be played'));
    m.addEventListener('playing', () => { J.errors = 0; J.error = ''; });
    document.documentElement.appendChild(m);
    return m;
  };
  const media = () => J.cur ? el(J.cur.kind) : null;

  const look = (kind) => {
    let s = document.getElementById('__cpip_jf_look');
    if (!s) {
      s = document.createElement('style');
      s.id = '__cpip_jf_look';
      (document.head || document.documentElement).appendChild(s);
    }
    // The page underneath is only the server's info text: never show it.
    s.textContent = 'body { visibility: hidden !important; } html { background: ' +
      (kind === 'video' ? '#000' : 'transparent') + ' !important; }';
    const v = el('video');
    v.style.display = kind === 'video' ? 'block' : 'none';
  };

  const ticks = (s) => Math.max(0, Math.round((s || 0) * 1e7));
  const report = (what) => {
    const t = J.cur, m = media();
    if (!t || !m) return;
    const body = { ItemId: t.id, MediaSourceId: t.sourceId || t.id, PlaySessionId: t.session || '',
      PositionTicks: ticks(m.currentTime), IsPaused: m.paused, CanSeek: true, PlayMethod: t.method || 'DirectPlay' };
    post('/Sessions/Playing' + (what === 'Start' ? '' : '/' + what), body);
  };

  const fail = (msg) => {
    J.error = msg + (J.cur ? ': ' + J.cur.title : '');
    J.errors++;
    if (J.errors <= 3 && J.index < J.queue.length - 1) setTimeout(() => J.next(true), 1500);
  };

  const stopMedia = () => {
    if (J.hls) { try { J.hls.destroy(); } catch (e) {} J.hls = null; }
    for (const kind of ['audio', 'video']) {
      const m = document.getElementById(kind === 'audio' ? '__cpip_jf_audio' : '__cpip_jf_video');
      if (m) { m.pause(); m.removeAttribute('src'); try { m.load(); } catch (e) {} }
    }
  };

  const setMeta = (t) => {
    if (!('mediaSession' in navigator)) return;
    const art = t.artId ? [{ src: `${location.origin}/Items/${t.artId}/Images/Primary?maxHeight=400`, sizes: '400x400' }] : [];
    try {
      navigator.mediaSession.metadata = new MediaMetadata({ title: t.title, artist: t.artist || t.sub || '', album: t.album || '', artwork: art });
    } catch (e) {}
  };

  const start = async (i, resume, opts = {}) => {
    if (i < 0 || i >= J.queue.length) return 'Nothing to play';
    if (J.cur) report('Stopped');
    stopMedia();
    J.index = i;
    const t = J.cur = Object.assign({}, J.queue[i]);
    const startAt = opts.at != null ? opts.at : (resume && t.resume ? t.resume : 0);
    J.error = '';
    look(t.kind);
    setMeta(t);
    const m = el(t.kind);
    const c = J.cfg;
    t.session = 'cpip-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    if (t.kind === 'audio') {
      t.method = 'DirectPlay';
      m.src = `${location.origin}/Audio/${t.id}/universal?UserId=${c.userId}&DeviceId=${encodeURIComponent(c.deviceId)}` +
        `&MaxStreamingBitrate=140000000&Container=opus,webm|opus,mp3,aac,m4a|aac,m4b|aac,flac,webma,webm|webma,wav,ogg` +
        `&TranscodingContainer=mp3&TranscodingProtocol=http&AudioCodec=mp3&PlaySessionId=${t.session}&api_key=${c.token}`;
      if (startAt) m.addEventListener('loadedmetadata', () => { m.currentTime = startAt; }, { once: true });
    } else {
      let info;
      try {
        const r = await api(`/Items/${t.id}/PlaybackInfo?userId=${c.userId}`, { method: 'POST', body: JSON.stringify({
          DeviceProfile: PROFILE, UserId: c.userId, MaxStreamingBitrate: 120000000, StartTimeTicks: 0,
          AutoOpenLiveStream: true, EnableDirectPlay: true, EnableDirectStream: true, EnableTranscoding: true,
          AllowVideoStreamCopy: true, AllowAudioStreamCopy: true }) });
        info = await r.json();
      } catch (e) { fail('The server did not answer'); return J.error; }
      const ms = info && info.MediaSources && info.MediaSources[0];
      if (!ms) { fail('Nothing playable'); return J.error; }
      t.sourceId = ms.Id;
      if (info.PlaySessionId) t.session = info.PlaySessionId;
      let url;
      if (ms.SupportsDirectPlay) {
        t.method = 'DirectPlay';
        url = `${location.origin}/Videos/${t.id}/stream?static=true&mediaSourceId=${encodeURIComponent(ms.Id)}` +
          `&PlaySessionId=${t.session}&api_key=${c.token}`;
      } else if (ms.TranscodingUrl) {
        t.method = ms.SupportsDirectStream ? 'DirectStream' : 'Transcode';
        url = location.origin + ms.TranscodingUrl;
        if (!/[?&](api_key|ApiKey)=/i.test(url)) url += '&api_key=' + c.token;
      } else { fail("Steam's browser can't play this file"); return J.error; }
      // Streams play through hls.js (the browser's own HLS support, where it
      // has any, doesn't handle every stream the server makes).
      if (/\.m3u8/i.test(url) && !(window.Hls && window.Hls.isSupported()) && !m.canPlayType('application/vnd.apple.mpegurl')) {
        fail("Steam's browser can't play this stream"); return J.error;
      }
      if (/\.m3u8/i.test(url) && window.Hls && window.Hls.isSupported()) {
        J.hls = new window.Hls({ startPosition: startAt || -1,
          // Segment addresses may not carry the sign-in key, so send it as a header too.
          xhrSetup: (xhr, u) => { if (u.indexOf(location.origin) === 0) xhr.setRequestHeader('Authorization', auth()); } });
        J.hls.on(window.Hls.Events.ERROR, (ev, d) => { if (d && d.fatal) fail('Streaming stopped'); });
        const parsed = new Promise((res) => { J.hls.once(window.Hls.Events.MANIFEST_PARSED, res); setTimeout(res, 10000); });
        J.hls.loadSource(url);
        J.hls.attachMedia(m);
        await parsed;
      } else {
        m.src = url;
        if (startAt) m.addEventListener('loadedmetadata', () => { m.currentTime = startAt; }, { once: true });
      }
    }
    if (opts.autoplay !== false) {
      try { await m.play(); } catch (e) { if (e && e.name !== 'AbortError') J.error = 'Press play to start (' + e.name + ')'; }
    }
    report('Start');
    return t.title;
  };

  J.load = (cfg, queue, index, resume) => {
    J.cfg = cfg;
    if (J.sync.group) return J.sync.setQueue((queue || []).slice(index || 0), resume);
    J.queue = queue || [];
    J.errors = 0;
    return start(index || 0, resume);
  };
  J.next = (auto) => {
    if (J.sync.group && !auto) return J.sync.skip(1);
    if (J.index < J.queue.length - 1) return start(J.index + 1, false);
    if (auto) { J.cur = null; J.index = -1; }
    return 'End of the list';
  };
  J.prev = () => {
    if (J.sync.group) return J.sync.skip(-1);
    const m = media();
    if (m && m.currentTime > 5) { m.currentTime = 0; return 'Restarted'; }
    return start(Math.max(0, J.index - 1), false);
  };
  J.toggle = () => {
    if (J.sync.group) return J.sync.toggle();
    const m = media();
    if (!m) return 'Nothing playing';
    if (m.paused) { m.play(); return 'Playing'; }
    m.pause(); report('Progress'); return 'Paused';
  };
  J.stop = () => {
    if (J.sync.group) J.sync.leave().catch(() => {}); report('Stopped'); stopMedia(); J.cur = null; J.index = -1; return 'Stopped'; };
  J.status = () => {
    const t = J.cur, m = media();
    return t ? { kind: t.kind, title: t.title, sub: t.artist || t.sub || '', playing: !!(m && !m.paused),
      pos: m ? m.currentTime : 0, dur: m && isFinite(m.duration) ? m.duration : (t.runtime || 0),
      index: J.index, count: J.queue.length, error: J.error, together: J.sync.info() } : { kind: null, error: J.error, together: J.sync.info() };
  };
  // ---- Watch together (Jellyfin SyncPlay) --------------------------------
  // Everyone in a group plays the same thing at the same moment. Anyone can
  // pause, seek, skip or pick something new: the request goes to the server,
  // which tells every member what to do and when (in server time).
  const S = J.sync = { group: null, state: '', people: [], ws: null, offset: 0, samples: [], rtt: 0,
    playlist: [], itemId: '', playlistItemId: '', ref: null, timers: [], note: '', wsTimer: 0, kaTimer: 0, pingTimer: 0 };
  const sp = (path, body) => api('/SyncPlay/' + path, { method: 'POST', body: JSON.stringify(body || {}) })
    .then((r) => { if (!r.ok && r.status !== 204) throw new Error('Jellyfin answered ' + r.status); return r; });
  const serverNow = () => Date.now() + S.offset;
  const iso = (ms) => new Date(ms).toISOString();

  // Clock: compare with the server's, keep the fastest of recent samples.
  const timeSample = async () => {
    const t0 = Date.now();
    const r = await api('/GetUtcTime');
    const t3 = Date.now();
    const d = await r.json();
    const t1 = Date.parse(d.RequestReceptionTime), t2 = Date.parse(d.ResponseTransmissionTime);
    const s = { offset: ((t1 - t0) + (t2 - t3)) / 2, delay: (t3 - t0) - (t2 - t1) };
    S.samples = [...S.samples.slice(-7), s];
    const best = S.samples.reduce((a, b) => (b.delay < a.delay ? b : a));
    S.offset = best.offset;
    S.rtt = Math.max(1, Math.round(best.delay));
  };
  const syncClock = async (n) => { for (let i = 0; i < n; i++) { try { await timeSample(); } catch (e) {} } };

  const clearTimers = () => { S.timers.forEach(clearTimeout); S.timers = []; };
  const at = (whenIso, fn) => {
    const wait = Date.parse(whenIso) - serverNow();
    if (wait <= 5) fn(); else S.timers.push(setTimeout(fn, wait));
  };

  const readyBody = () => {
    const m = media();
    return { When: iso(serverNow()), PositionTicks: ticks(m ? m.currentTime : 0), IsPlaying: !!(m && !m.paused),
      PlaylistItemId: S.playlistItemId };
  };
  // Tell the group once this player has enough to play.
  const whenReady = () => {
    const m = media();
    if (!m || !S.group) return;
    const send = () => { if (S.group) sp('Ready', readyBody()).catch(() => {}); };
    if (m.readyState >= 3) send(); else m.addEventListener('canplay', send, { once: true });
  };

  const trackFor = async (itemId) => {
    const known = J.queue.find((q) => q.id === itemId);
    if (known) return known;
    const r = await api(`/Items/${itemId}?userId=${J.cfg.userId}`);
    const it = await r.json();
    const audio = it.MediaType === 'Audio' || it.Type === 'Audio';
    const code = it.Type === 'Episode' && it.ParentIndexNumber != null ? `S${it.ParentIndexNumber}E${it.IndexNumber}` : '';
    return { id: it.Id, kind: audio ? 'audio' : 'video', title: it.Name || '?',
      sub: it.Type === 'Episode' ? [it.SeriesName, code].filter(Boolean).join(' · ') : String(it.ProductionYear || ''),
      artist: audio ? (it.Artists || []).join(', ') : '', album: it.Album || '', runtime: (it.RunTimeTicks || 0) / 1e7,
      resume: 0, artId: audio ? (it.AlbumId || it.Id) : ((it.ImageTags || {}).Primary ? it.Id : it.SeriesId) };
  };

  const onQueue = async (q) => {
    S.playlist = q.Playlist || [];
    const cur = S.playlist[q.PlayingItemIndex];
    if (!cur) { S.itemId = ''; S.playlistItemId = ''; clearTimers(); stopMedia(); J.cur = null; return; }
    const same = cur.PlaylistItemId === S.playlistItemId && J.cur;
    S.itemId = cur.ItemId;
    S.playlistItemId = cur.PlaylistItemId;
    if (same) return;  // queue edits that don't change what's playing
    clearTimers();
    try {
      const t = await trackFor(cur.ItemId);
      J.queue = [t];
      await start(0, false, { at: (q.StartPositionTicks || 0) / 1e7, autoplay: false });
      J.index = 0;
    } catch (e) { J.error = 'Couldn\'t load what the group is playing'; }
    whenReady();
  };

  const onCommand = (c) => {
    if (c.PlaylistItemId && S.playlistItemId && c.PlaylistItemId !== S.playlistItemId) return;
    const m = media();
    clearTimers();
    const pos = (c.PositionTicks || 0) / 1e7;
    if (c.Command === 'Unpause') {
      S.ref = { pos, when: Date.parse(c.When) };
      at(c.When, () => {
        const mm = media();
        if (!mm) return;
        const late = Math.max(0, (serverNow() - Date.parse(c.When)) / 1000);
        if (Math.abs(mm.currentTime - (pos + late)) > 0.3) mm.currentTime = pos + late;
        mm.play().catch(() => {});
      });
    } else if (c.Command === 'Pause') {
      S.ref = null;
      at(c.When, () => { const mm = media(); if (mm) { mm.pause(); if (c.PositionTicks != null) mm.currentTime = pos; } });
    } else if (c.Command === 'Seek') {
      S.ref = null;
      if (m) { m.pause(); m.currentTime = pos; }
      whenReady();
    } else if (c.Command === 'Stop') {
      S.ref = null;
      if (m) m.pause();
    }
  };

  // Stay in step while playing: nudge the speed for small gaps, jump for big ones.
  setInterval(() => {
    const m = media();
    if (!S.group || !S.ref || !m || m.paused) { if (m && m.playbackRate !== 1) m.playbackRate = 1; return; }
    const want = S.ref.pos + (serverNow() - S.ref.when) / 1000;
    const diff = m.currentTime - want;
    if (Math.abs(diff) > 1.5) { m.currentTime = want; m.playbackRate = 1; }
    else if (Math.abs(diff) > 0.12) m.playbackRate = diff > 0 ? 0.95 : 1.05;
    else m.playbackRate = 1;
  }, 1000);

  const onUpdate = (u) => {
    const d = u.Data;
    switch (u.Type) {
      case 'GroupJoined':
        S.group = { id: d.GroupId, name: d.GroupName };
        S.state = d.State || '';
        S.people = d.Participants || [];
        S.note = 'Joined ' + d.GroupName;
        clearInterval(S.pingTimer);
        S.pingTimer = setInterval(async () => { await syncClock(1); sp('Ping', { Ping: S.rtt }).catch(() => {}); }, 30000);
        sp('Ping', { Ping: S.rtt }).catch(() => {});
        break;
      case 'UserJoined': S.people = [...new Set([...S.people, d])]; S.note = d + ' joined'; break;
      case 'UserLeft': S.people = S.people.filter((p) => p !== d); S.note = d + ' left'; break;
      case 'GroupLeft': case 'NotInGroup': case 'GroupDoesNotExist':
        S.group = null; S.state = ''; S.people = []; S.ref = null; clearTimers(); clearInterval(S.pingTimer);
        S.note = u.Type === 'GroupDoesNotExist' ? 'That group has ended' : 'Left the group';
        break;
      case 'LibraryAccessDenied': S.note = "Someone in the group can't see this in their library"; break;
      case 'StateUpdate': S.state = d.State; break;
      case 'PlayQueue': onQueue(d); break;
    }
  };

  const connect = () => {
    if (S.ws && S.ws.readyState <= 1) return;
    const url = location.origin.replace(/^http/, 'ws') + `/socket?api_key=${J.cfg.token}&deviceId=${encodeURIComponent(J.cfg.deviceId)}`;
    const ws = S.ws = new WebSocket(url);
    ws.onmessage = (e) => {
      let msg;
      try { msg = JSON.parse(e.data); } catch (err) { return; }
      if (msg.MessageType === 'ForceKeepAlive') {
        clearInterval(S.kaTimer);
        const every = Math.max(5, (Number(msg.Data) || 60) / 2) * 1000;
        S.kaTimer = setInterval(() => { if (ws.readyState === 1) ws.send(JSON.stringify({ MessageType: 'KeepAlive' })); }, every);
      } else if (msg.MessageType === 'SyncPlayGroupUpdate') onUpdate(msg.Data || {});
      else if (msg.MessageType === 'SyncPlayCommand') onCommand(msg.Data || {});
    };
    ws.onclose = () => { clearInterval(S.kaTimer); clearTimeout(S.wsTimer); S.wsTimer = setTimeout(() => { if (S.group) connect(); }, 3000); };
  };

  const ensure = async () => {
    if (!J.cfg) throw new Error('Not set up');
    connect();
    for (let i = 0; i < 50 && S.ws.readyState !== 1; i++) await new Promise((r) => setTimeout(r, 100));
    if (S.ws.readyState !== 1) throw new Error("Couldn't open a live connection to the server");
    await post('/Sessions/Capabilities/Full', { PlayableMediaTypes: ['Audio', 'Video'], SupportedCommands: [], SupportsMediaControl: false });
    if (!S.samples.length) await syncClock(5);
  };

  S.setup = (cfg) => { J.cfg = cfg; look((J.cur && J.cur.kind) || 'video'); return 'ready'; };
  S.list = async () => {
    await ensure();
    const r = await api('/SyncPlay/List');
    const groups = await r.json();
    return (groups || []).map((g) => ({ id: g.GroupId, name: g.GroupName, state: g.State, people: g.Participants || [] }));
  };
  S.create = async (name) => { await ensure(); await sp('New', { GroupName: name || 'Couch PiP' }); return 'Started'; };
  S.join = async (id) => { await ensure(); await sp('Join', { GroupId: id }); return 'Joining'; };
  S.leave = async () => { if (S.group) await sp('Leave'); S.group = null; S.ref = null; clearTimers(); return 'Left'; };
  S.info = () => ({ group: S.group, state: S.state, people: S.people, note: S.note });
  S.setQueue = async (queue, resume) => {
    J.queue = queue;
    const first = queue[0];
    await sp('SetNewQueue', { PlayingQueue: queue.map((q) => q.id), PlayingItemPosition: 0,
      StartPositionTicks: resume && first && first.resume ? ticks(first.resume) : 0 });
    return first ? first.title : '';
  };
  S.toggle = () => {
    const playing = S.state === 'Playing' || (media() && !media().paused);
    sp(playing ? 'Pause' : 'Unpause').catch(() => {});
    return playing ? 'Pausing for everyone' : 'Playing for everyone';
  };
  S.seek = (delta) => {
    const m = media();
    if (!m) return 'Nothing playing';
    sp('Seek', { PositionTicks: ticks(Math.max(0, m.currentTime + delta)) }).catch(() => {});
    return (delta > 0 ? '+' : '') + delta + 's for everyone';
  };
  S.skip = (dir) => { sp(dir > 0 ? 'NextItem' : 'PreviousItem', { PlaylistItemId: S.playlistItemId }).catch(() => {}); return dir > 0 ? 'Next' : 'Previous'; };
  S.ended = () => { if (S.playlistItemId) sp('NextItem', { PlaylistItemId: S.playlistItemId }).catch(() => {}); };

  J.timer = setInterval(() => { const m = media(); if (m && !m.paused) report('Progress'); }, 10000);
  window.addEventListener('pagehide', () => report('Stopped'));
  return 'ready';
})()
"""

JF_PAGE = "/System/Info/Public"  # tiny public page on the server, the picture's home while playing
JF_FIELDS = "PrimaryImageAspectRatio,ProductionYear,ChildCount,RecursiveItemCount"


def _jf_norm_server(addr: str) -> str:
    addr = (addr or "").strip()
    if not addr:
        raise ValueError("Enter the server address")
    if "://" not in addr:
        addr = "http://" + addr
    u = urlparse(addr)
    if u.scheme not in ("http", "https") or not u.hostname:
        raise ValueError("That doesn't look like a server address")
    port = u.port
    if port is None and u.scheme == "http" and not addr.split("://", 1)[1].split("/")[0].count(":"):
        port = 8096  # Jellyfin's usual port when none is given
    host = u.hostname if ":" not in u.hostname else f"[{u.hostname}]"
    base = f"{u.scheme}://{host}" + (f":{port}" if port else "")
    # Keep a base path if the server lives under one (e.g. /jellyfin), but not /web.
    path = u.path.rstrip("/")
    for tail in ("/web/index.html", "/web"):
        if path.endswith(tail):
            path = path[: -len(tail)]
    return base + path


def _jf_ticks_to_s(t) -> float:
    try:
        return round(float(t) / 1e7, 1)
    except (TypeError, ValueError):
        return 0.0


class Jellyfin:
    """Small Jellyfin API client (stdlib only). Keeps the server, user and
    access token in the plugin's settings folder; never the password."""

    def __init__(self, settings_dir: str):
        self.path = os.path.join(settings_dir, "jellyfin.json")
        self.cfg: dict = {}
        try:
            with open(self.path) as f:
                data = json.load(f)
            if isinstance(data, dict):
                self.cfg = data
        except (OSError, ValueError):
            pass
        if not self.cfg.get("deviceId"):
            self.cfg["deviceId"] = "couch-pip-" + os.urandom(8).hex()

    def _save(self):
        os.makedirs(os.path.dirname(self.path), exist_ok=True)
        tmp = self.path + ".tmp"
        fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
        with os.fdopen(fd, "w") as f:
            json.dump(self.cfg, f)
        os.replace(tmp, self.path)

    @property
    def ready(self) -> bool:
        return bool(self.cfg.get("server") and self.cfg.get("token") and self.cfg.get("userId"))

    def _auth(self) -> str:
        parts = [f'Client="Couch PiP"', 'Device="Steam Machine"', f'DeviceId="{self.cfg["deviceId"]}"', 'Version="1"']
        if self.cfg.get("token"):
            parts.append(f'Token="{self.cfg["token"]}"')
        return "MediaBrowser " + ", ".join(parts)

    def _request(self, method: str, path: str, params: dict | None = None, body=None, server: str | None = None):
        import urllib.error
        import urllib.parse
        import urllib.request

        url = (server or self.cfg.get("server", "")) + path
        if params:
            url += ("&" if "?" in url else "?") + urllib.parse.urlencode({k: v for k, v in params.items() if v is not None})
        data = json.dumps(body).encode() if body is not None else None
        req = urllib.request.Request(url, data=data, method=method, headers={
            "Authorization": self._auth(), "X-Emby-Authorization": self._auth(),
            "Accept": "application/json", "Content-Type": "application/json"})
        try:
            with urllib.request.urlopen(req, timeout=12) as r:
                raw = r.read(16 * 1024 * 1024)
        except urllib.error.HTTPError as e:
            if e.code == 401:
                raise PermissionError("Jellyfin refused the sign-in. Check the name and password, or sign in again.")
            raise FileNotFoundError(f"{e.code}") if e.code == 404 else RuntimeError(f"Jellyfin answered {e.code}")
        except urllib.error.URLError as e:
            raise ConnectionError(f"Can't reach the server: {e.reason}")
        return json.loads(raw) if raw.strip() else None

    async def call(self, method, path, params=None, body=None, server=None):
        return await asyncio.to_thread(self._request, method, path, params, body, server)

    async def items(self, params: dict) -> dict:
        """/Items with a user (Jellyfin 10.9+), or the older per-user route."""
        p = {"Fields": JF_FIELDS, "EnableImageTypes": "Primary", "ImageTypeLimit": 1, **params}
        try:
            return await self.call("GET", "/Items", {"userId": self.cfg["userId"], **p})
        except FileNotFoundError:
            return await self.call("GET", f"/Users/{self.cfg['userId']}/Items", p)

    # ---- sign-in ---------------------------------------------------------

    async def login(self, server: str, username: str, password: str) -> dict:
        base = _jf_norm_server(server)
        info = await self.call("GET", "/System/Info/Public", server=base)
        if not isinstance(info, dict) or not info.get("Id"):
            raise ConnectionError("That address answered, but it isn't a Jellyfin server")
        self.cfg.pop("token", None)
        res = await self.call("POST", "/Users/AuthenticateByName", body={"Username": username, "Pw": password}, server=base)
        self.cfg.update({"server": base, "token": res["AccessToken"], "userId": res["User"]["Id"],
                         "userName": res["User"].get("Name", username), "serverName": info.get("ServerName", "")})
        self._save()
        return self.status()

    async def logout(self):
        if self.ready:
            try:
                await self.call("POST", "/Sessions/Logout")
            except Exception:
                pass
        for k in ("token", "userId", "userName"):
            self.cfg.pop(k, None)
        self._save()
        return self.status()

    def status(self) -> dict:
        return {"ok": True, "ready": self.ready, "server": self.cfg.get("server", ""),
                "serverName": self.cfg.get("serverName", ""), "user": self.cfg.get("userName", "")}

    # ---- browsing --------------------------------------------------------

    @staticmethod
    def _norm(it: dict) -> dict:
        t = it.get("Type", "")
        sub = ""
        if t == "Audio":
            sub = ", ".join(it.get("Artists") or []) or it.get("AlbumArtist", "")
        elif t == "MusicAlbum":
            sub = " · ".join(x for x in [it.get("AlbumArtist", ""), str(it.get("ProductionYear") or "")] if x)
        elif t == "Episode":
            s, e = it.get("ParentIndexNumber"), it.get("IndexNumber")
            code = f"S{s}E{e}" if s is not None and e is not None else ""
            sub = " · ".join(x for x in [it.get("SeriesName", ""), code] if x)
        elif t in ("Movie", "Series"):
            sub = str(it.get("ProductionYear") or "")
        elif t == "Season":
            sub = it.get("SeriesName", "")
        elif t in ("Playlist", "MusicArtist"):
            n = it.get("ChildCount") or it.get("RecursiveItemCount")
            sub = f"{n} items" if n else ""
        ud = it.get("UserData") or {}
        return {"id": it.get("Id"), "name": it.get("Name", "?"), "type": t, "sub": sub,
                "runtime": _jf_ticks_to_s(it.get("RunTimeTicks")),
                "resume": _jf_ticks_to_s(ud.get("PlaybackPositionTicks")),
                "played": bool(ud.get("Played")), "seriesId": it.get("SeriesId"), "seasonId": it.get("SeasonId"),
                "albumId": it.get("AlbumId"), "artist": ", ".join(it.get("Artists") or []) or it.get("AlbumArtist", ""),
                "album": it.get("Album", ""), "hasArt": bool((it.get("ImageTags") or {}).get("Primary"))}

    async def browse(self, view: str, parent: str = "", term: str = "", start: int = 0) -> dict:
        uid = self.cfg["userId"]
        page = {"StartIndex": start, "Limit": 200}
        sort = {"SortBy": "SortName", "SortOrder": "Ascending"}
        recent = {"SortBy": "DateCreated", "SortOrder": "Descending", "Limit": 60}
        rec = {"Recursive": "true"}
        if view == "albums":
            res = await self.items({**rec, **sort, **page, "IncludeItemTypes": "MusicAlbum"})
        elif view == "recent_albums":
            res = await self.items({**rec, **recent, "IncludeItemTypes": "MusicAlbum"})
        elif view == "artists":
            res = await self.call("GET", "/Artists/AlbumArtists", {"userId": uid, **sort, **page, "Fields": JF_FIELDS})
        elif view == "playlists":
            res = await self.items({**rec, **sort, **page, "IncludeItemTypes": "Playlist", "MediaTypes": "Audio"})
        elif view == "movies":
            res = await self.items({**rec, **sort, **page, "IncludeItemTypes": "Movie"})
        elif view == "recent_movies":
            res = await self.items({**rec, **recent, "IncludeItemTypes": "Movie"})
        elif view == "shows":
            res = await self.items({**rec, **sort, **page, "IncludeItemTypes": "Series"})
        elif view == "resume":
            p = {"userId": uid, "MediaTypes": "Video", "Limit": 40, "Fields": JF_FIELDS}
            try:
                res = await self.call("GET", "/UserItems/Resume", p)
            except FileNotFoundError:
                res = await self.call("GET", f"/Users/{uid}/Items/Resume", p)
        elif view == "nextup":
            res = await self.call("GET", "/Shows/NextUp", {"userId": uid, "Limit": 40, "Fields": JF_FIELDS})
        elif view == "search":
            if not term.strip():
                return {"ok": True, "items": [], "total": 0}
            res = await self.items({**rec, "searchTerm": term.strip(), "Limit": 60,
                                    "IncludeItemTypes": "Movie,Series,Episode,MusicAlbum,MusicArtist,Audio,Playlist"})
        elif view == "children":
            res = await self.children(parent)
        else:
            raise ValueError("Unknown list")
        items = res.get("Items", []) if isinstance(res, dict) else []
        total = res.get("TotalRecordCount", len(items)) if isinstance(res, dict) else len(items)
        return {"ok": True, "items": [self._norm(i) for i in items], "total": total}

    async def item(self, item_id: str) -> dict:
        try:
            return await self.call("GET", f"/Items/{item_id}", {"userId": self.cfg["userId"]})
        except FileNotFoundError:
            return await self.call("GET", f"/Users/{self.cfg['userId']}/Items/{item_id}")

    async def children(self, parent: str) -> dict:
        uid = self.cfg["userId"]
        it = await self.item(parent)
        t = it.get("Type")
        if t == "MusicAlbum":
            return await self.items({"ParentId": parent, "IncludeItemTypes": "Audio",
                                     "SortBy": "ParentIndexNumber,IndexNumber,SortName"})
        if t == "MusicArtist":
            return await self.items({"Recursive": "true", "IncludeItemTypes": "MusicAlbum", "AlbumArtistIds": parent,
                                     "SortBy": "ProductionYear,SortName", "SortOrder": "Descending"})
        if t == "Playlist":
            return await self.call("GET", f"/Playlists/{parent}/Items", {"userId": uid, "Fields": JF_FIELDS})
        if t == "Series":
            return await self.call("GET", f"/Shows/{parent}/Seasons", {"userId": uid, "Fields": JF_FIELDS})
        if t == "Season":
            return await self.call("GET", f"/Shows/{it.get('SeriesId')}/Episodes",
                                   {"userId": uid, "seasonId": parent, "Fields": JF_FIELDS})
        return await self.items({"ParentId": parent, "SortBy": "SortName"})

    # ---- what to play ------------------------------------------------------

    async def queue(self, item_id: str, context: str = "", shuffle: bool = False) -> list:
        """The list to play: the picked item and what comes after it (rest of
        the album, playlist or season), or a whole album / artist / playlist."""
        uid = self.cfg["userId"]
        if item_id == "__all_music__":
            res = await self.items({"Recursive": "true", "IncludeItemTypes": "Audio", "SortBy": "Random", "Limit": 300})
            return [self._norm(i) for i in res.get("Items", [])]
        it = await self.item(item_id)
        t = it.get("Type")
        if t in ("MusicAlbum", "Playlist", "Season"):
            items = (await self.children(item_id)).get("Items", [])
        elif t == "MusicArtist":
            items = (await self.items({"Recursive": "true", "IncludeItemTypes": "Audio", "ArtistIds": item_id,
                                       "SortBy": "Album,ParentIndexNumber,IndexNumber,SortName"})).get("Items", [])
        elif t == "Series":
            up = await self.call("GET", "/Shows/NextUp", {"userId": uid, "seriesId": item_id, "Limit": 1})
            first = (up or {}).get("Items") or []
            if not first:
                eps = await self.call("GET", f"/Shows/{item_id}/Episodes", {"userId": uid, "Limit": 1})
                first = (eps or {}).get("Items") or []
            if not first:
                return []
            return await self.queue(first[0]["Id"])
        elif t in ("Audio", "Episode"):
            ctx = context or (it.get("AlbumId") if t == "Audio" else it.get("SeasonId")) or ""
            items = (await self.children(ctx)).get("Items", []) if ctx else [it]
            ids = [i.get("Id") for i in items]
            items = items[ids.index(item_id):] if item_id in ids else [it]
        else:
            items = [it]
        out = []
        for i in items:
            if i.get("Type") not in ("Audio", "Movie", "Episode", "Video", "MusicVideo"):
                continue
            n = self._norm(i)
            audio = n["type"] == "Audio"
            out.append({"id": n["id"], "kind": "audio" if audio else "video", "title": n["name"], "sub": n["sub"],
                        "artist": n["artist"] if audio else "", "album": n["album"], "runtime": n["runtime"],
                        "resume": n["resume"],
                        "artId": (n["albumId"] or n["id"]) if audio else (n["id"] if n["hasArt"] else n["seriesId"])})
        if shuffle:
            import random
            random.shuffle(out)
        return out

    def page_url(self, kind: str) -> str:
        return self.cfg["server"] + JF_PAGE + ("#couchpip-music" if kind == "audio" else "#couchpip-video")

    def player_cfg(self) -> dict:
        return {"token": self.cfg["token"], "userId": self.cfg["userId"], "deviceId": self.cfg["deviceId"]}


# --------------------------------------------------------------------------
# Plugin
# --------------------------------------------------------------------------


def _host(url: str) -> str:
    h = (urlparse(url).hostname or "").lower()
    for prefix in ("www.", "m.", "app."):
        if h.startswith(prefix):
            h = h[len(prefix) :]
    return h


# Steam's own sites carry your Steam login; the remote must never touch them.
STEAM_DOMAINS = ("steampowered.com", "steamcommunity.com", "steam-chat.com", "steamstatic.com",
                 "steamusercontent.com", "steamloopback.host", "s.team", "valvesoftware.com")


def _is_steam_page(url: str) -> bool:
    if url.startswith(STEAM_URL_PREFIXES):
        return True
    if not url.startswith(("http://", "https://")):
        return True  # only ever drive normal web pages
    host = (urlparse(url).hostname or "").lower()
    return any(host == d or host.endswith("." + d) for d in STEAM_DOMAINS)


# Forgejo update check (forgejo_update.py, shared by all the plugins).
import importlib.util as _ilu
_fu_spec = _ilu.spec_from_file_location(
    "forgejo_update", os.path.join(os.path.dirname(os.path.abspath(__file__)), "forgejo_update.py"))
forgejo_update = _ilu.module_from_spec(_fu_spec)
_fu_spec.loader.exec_module(forgejo_update)
ForgejoUpdates = forgejo_update.ForgejoUpdates


class Plugin(ForgejoUpdates):
    session: CDPSession | None = None
    lock: asyncio.Lock | None = None
    opts: dict = {"autofill": True, "safe": False, "dark": "prefer", "opacity": 1.0,
                  "viz": False, "vizOnly": False, "vizHeight": 0.35}
    helper_script_id: str | None = None

    async def _main(self):
        self.lock = asyncio.Lock()
        log.info("Couch PiP backend started")

    async def _unload(self):
        if getattr(self, "pad_reader", None):
            self.pad_reader.stop()
        if self.session:
            self.session.close()
            self.session = None

    async def _uninstall(self):
        pass

    # ---- target discovery -------------------------------------------------

    async def list_targets(self):
        """All DevTools pages, for the diagnostics panel."""
        try:
            targets = await http_get_json("/json")
        except Exception as e:
            return {"ok": False, "error": f"Can't reach Steam's DevTools on port {CDP_PORT}: {e!r}"}
        return {
            "ok": True,
            "attached": self.session.target_id if self.session and self.session.alive else None,
            "targets": [
                {"id": t.get("id"), "type": t.get("type"), "title": t.get("title", "")[:80], "url": t.get("url", "")[:200]}
                for t in targets
            ],
        }

    async def attach(self, url: str, exclude_ids: list | None = None):
        """
        Find the PiP page among Steam's browser pages and connect to it.
        The page is matched by the site it is showing; the connection is then
        kept by page id, so later redirects (sign-in pages) don't lose it.
        """
        if self.lock is None:
            self.lock = asyncio.Lock()
        async with self.lock:
            return await self._attach(url, exclude_ids or [])

    async def _attach(self, url: str, exclude_ids: list):
        try:
            targets = await http_get_json("/json")
        except Exception as e:
            return {"ok": False, "error": f"Can't reach Steam's DevTools on port {CDP_PORT}: {e!r}"}
        pages = [
            t for t in targets
            if t.get("type") == "page" and t.get("webSocketDebuggerUrl")
            and not _is_steam_page(t.get("url", "")) and t.get("id") not in exclude_ids
        ]
        # Keep the current connection if its page still exists.
        if self.session and self.session.alive and any(t["id"] == self.session.target_id for t in pages):
            t = next(t for t in pages if t["id"] == self.session.target_id)
            return {"ok": True, "id": t["id"], "url": t.get("url"), "title": t.get("title")}
        want = _host(url)
        match = [t for t in pages if want and _host(t.get("url", "")) == want]
        if not match:
            match = [t for t in pages if want and want.split(".")[-2:] == _host(t.get("url", "")).split(".")[-2:]]
        if not match:
            return {"ok": False, "error": "PiP page not found yet", "pages": [t.get("url") for t in pages][:10]}
        t = match[0]
        if self.session:
            self.session.close()
        try:
            self.helper_script_id = None
            self.session = await CDPSession.open(t, focus=not self.opts.get("safe"))
        except Exception as e:
            self.session = None
            return {"ok": False, "error": f"Couldn't connect to page: {e}"}
        log.info(f"attached to {urlparse(t.get('url', '')).hostname or '?'}")
        await self._apply_view_settings()
        if not self.opts.get("safe"):
            await self._install_helper()
        return {"ok": True, "id": t["id"], "url": t.get("url"), "title": t.get("title")}

    def _helper_source(self) -> str:
        return JS_HELPER.replace("__OPTS__", json.dumps(self.opts))

    async def _apply_view_settings(self):
        """Dark mode and see-through background. These are browser settings for
        this page only, so they also apply in Safe mode."""
        if not self.session or not self.session.alive:
            return
        dark = self.opts.get("dark", "off")
        opacity = float(self.opts.get("opacity", 1.0))
        # "Visualizer only" also needs the see-through background.
        clear = opacity < 0.999 or (self.opts.get("viz") and self.opts.get("vizOnly") and not self.opts.get("safe"))
        steps = [
            # Tell sites you prefer dark mode, so the ones with a dark theme use it.
            ("Emulation.setEmulatedMedia",
             {"features": [{"name": "prefers-color-scheme", "value": "dark" if dark != "off" else ""}]}),
            # Force dark: the browser darkens sites that have no dark theme.
            ("Emulation.setAutoDarkModeOverride", {"enabled": True} if dark == "force" else {}),
            # Transparent background behind the page, for the transparency slider.
            ("Emulation.setDefaultBackgroundColorOverride",
             {"color": {"r": 0, "g": 0, "b": 0, "a": 0}} if clear else {}),
        ]
        for method, params in steps:
            try:
                await self.session.send(method, params)
            except Exception as e:
                log.warning(f"{method} unavailable: {e}")

    async def _install_helper(self):
        """Run the page helper now and on every page this view loads later."""
        if not self.session or not self.session.alive:
            return
        source = self._helper_source()
        try:
            await self.session.send("Page.enable")
        except Exception:
            pass
        try:
            if self.helper_script_id:
                await self.session.send("Page.removeScriptToEvaluateOnNewDocument", {"identifier": self.helper_script_id})
            res = await self.session.send("Page.addScriptToEvaluateOnNewDocument", {"source": source})
            self.helper_script_id = res.get("identifier")
        except Exception as e:
            log.warning(f"couldn't register page helper: {e}")
        try:
            await self.session.send("Runtime.evaluate", {"expression": source, "returnByValue": True})
        except Exception as e:
            log.warning(f"couldn't run page helper: {e}")

    async def set_options(self, autofill: bool, safe: bool = False, dark: str = "prefer", opacity: float = 1.0,
                          volume: float | None = None, viz: bool = False, viz_only: bool = False,
                          viz_height: float = 0.35):
        was_safe = bool(self.opts.get("safe"))
        try:
            opacity = min(1.0, max(0.2, float(opacity)))
        except (TypeError, ValueError):
            opacity = 1.0
        self.opts = {**self.opts, "autofill": bool(autofill), "safe": bool(safe),
                     "dark": dark if dark in ("off", "prefer", "force") else "off", "opacity": opacity}
        try:
            self.opts["volume"] = None if volume is None else min(1.0, max(0.0, float(volume)))
        except (TypeError, ValueError):
            self.opts["volume"] = None
        try:
            viz_height = min(1.0, max(0.1, float(viz_height)))
        except (TypeError, ValueError):
            viz_height = 0.35
        self.opts.update({"viz": bool(viz), "vizOnly": bool(viz_only), "vizHeight": viz_height})
        if self.session and self.session.alive:
            await self._apply_view_settings()
        if not (self.session and self.session.alive):
            pass
        elif safe and not was_safe:
            # Remove every page change: stop injecting, undo, reload clean.
            try:
                if self.helper_script_id:
                    await self.session.send("Page.removeScriptToEvaluateOnNewDocument", {"identifier": self.helper_script_id})
                self.helper_script_id = None
                await self.session.send("Emulation.setFocusEmulationEnabled", {"enabled": False})
                await self.session.send("Page.reload", {})
            except Exception as e:
                log.warning(f"safe mode cleanup: {e}")
        elif not safe:
            try:
                await self.session.send("Emulation.setFocusEmulationEnabled", {"enabled": True})
            except Exception:
                pass
            await self._install_helper()
        return {"ok": True, "opts": self.opts}

    # ---- Jellyfin -----------------------------------------------------------

    def _jf(self) -> Jellyfin:
        if getattr(self, "jellyfin", None) is None:
            settings = getattr(decky, "DECKY_PLUGIN_SETTINGS_DIR", None) if "decky" in globals() else None
            self.jellyfin = Jellyfin(settings or os.path.join(os.path.dirname(os.path.abspath(__file__)), ".settings"))
        return self.jellyfin

    async def _jf_safe(self, coro):
        try:
            return await coro
        except Exception as e:
            return {"ok": False, "error": str(e) or e.__class__.__name__}

    async def jf_status(self):
        return self._jf().status()

    async def jf_login(self, server: str, username: str, password: str):
        res = await self._jf_safe(self._jf().login(server, username, password))
        if res.get("ok"):
            log.info("Jellyfin: signed in")
        return res

    async def jf_logout(self):
        return await self._jf_safe(self._jf().logout())

    async def jf_browse(self, view: str, parent: str = "", term: str = "", start: int = 0):
        if not self._jf().ready:
            return {"ok": False, "error": "Set up Jellyfin first"}
        return await self._jf_safe(self._jf().browse(view, parent or "", term or "", int(start or 0)))

    async def jf_prepare(self, item_id: str, context: str = "", shuffle: bool = False, resume: bool = False):
        """Work out what to play. The panel then opens the returned page in the
        picture and calls jf_start."""
        jf = self._jf()
        if not jf.ready:
            return {"ok": False, "error": "Set up Jellyfin first"}

        async def run():
            queue = await jf.queue(item_id, context or "", bool(shuffle))
            if not queue:
                return {"ok": False, "error": "Nothing to play there"}
            self.jf_pending = {"queue": queue, "resume": bool(resume)}
            kind = queue[0]["kind"]
            return {"ok": True, "kind": kind, "url": jf.page_url(kind), "title": queue[0]["title"], "count": len(queue)}

        return await self._jf_safe(run())

    async def _jf_page(self, url: str):
        """Connect to the picture once it shows the server's page and put the
        player in it. Returns an error message, or None."""
        jf = self._jf()
        origin = "/".join(jf.cfg["server"].split("/", 3)[:3])
        for _ in range(40):
            a = await self.attach(url)
            if a.get("ok"):
                try:
                    ready = await self._eval(
                        f"location.origin === {json.dumps(origin)} && location.pathname.endsWith('{JF_PAGE}') "
                        "&& document.readyState !== 'loading'")
                except Exception:
                    ready = False
                if ready:
                    break
            await asyncio.sleep(0.5)
        else:
            return "The picture didn't open the Jellyfin server. Is the address right?"
        try:
            await self._eval(JS_JF.replace("__VERSION__", json.dumps(PLUGIN_VERSION)))
            if not await self._eval("!!window.Hls"):
                path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "vendor", "hls.light.min.js")
                with open(path, encoding="utf-8") as f:
                    await self._send("Runtime.evaluate", {"expression": f.read(), "returnByValue": True}, timeout=20)
            await self._eval(f"window.__cpip_jf.sync.setup({json.dumps(jf.player_cfg())})")
        except Exception as e:
            return f"Couldn't start the player: {e}"
        return None

    async def jf_start(self, url: str):
        """Play what jf_prepare picked, in the picture."""
        pending = getattr(self, "jf_pending", None)
        if not pending:
            return {"ok": False, "error": "Nothing to play"}
        err = await self._jf_page(url)
        if err:
            return {"ok": False, "error": err}
        jf = self._jf()
        try:
            res = await self._send("Runtime.evaluate", {
                "expression": f"window.__cpip_jf.load({json.dumps(jf.player_cfg())}, {json.dumps(pending['queue'])}, 0, "
                              f"{'true' if pending['resume'] else 'false'})",
                "returnByValue": True, "userGesture": True, "awaitPromise": True}, timeout=25)
        except Exception as e:
            return {"ok": False, "error": f"Couldn't start playing: {e}"}
        self.jf_pending = None
        if "exceptionDetails" in res:
            return {"ok": False, "error": res["exceptionDetails"].get("exception", {}).get("description", "Couldn't start playing")}
        return {"ok": True, "result": res.get("result", {}).get("value")}

    def jf_together_url(self):
        jf = self._jf()
        if not jf.ready:
            return {"ok": False, "error": "Set up Jellyfin first"}
        return {"ok": True, "url": jf.page_url("video")}

    async def jf_together(self, action: str, arg: str = "", url: str = ""):
        """Watch together (SyncPlay): list, create, join, leave, info. The
        player in the picture holds the group membership, so open it first."""
        if action not in ("list", "create", "join", "leave", "info"):
            return {"ok": False, "error": "Unknown action"}
        if not self._jf().ready:
            return {"ok": False, "error": "Set up Jellyfin first"}
        if url:
            err = await self._jf_page(url)
            if err:
                return {"ok": False, "error": err}
        expr = f"window.__cpip_jf ? Promise.resolve(window.__cpip_jf.sync.{action}({json.dumps(arg)})) : null"
        try:
            res = await self._send("Runtime.evaluate", {"expression": expr, "returnByValue": True,
                                                        "userGesture": True, "awaitPromise": True}, timeout=25)
        except Exception as e:
            return {"ok": False, "error": str(e)}
        if "exceptionDetails" in res:
            d = res["exceptionDetails"]
            msg = (d.get("exception") or {}).get("description") or d.get("text") or "Something went wrong"
            return {"ok": False, "error": msg.split("\n")[0].replace("Error: ", "")}
        return {"ok": True, "result": res.get("result", {}).get("value")}

    async def jf_control(self, action: str):
        if action not in ("toggle", "next", "prev", "stop", "status"):
            return {"ok": False, "error": "Unknown action"}
        expr = (f"window.__cpip_jf ? Promise.resolve(window.__cpip_jf.{action}()) : null")
        try:
            res = await self._send("Runtime.evaluate", {"expression": expr, "returnByValue": True,
                                                        "userGesture": True, "awaitPromise": True}, timeout=25)
        except Exception as e:
            return {"ok": False, "error": str(e)}
        return {"ok": True, "result": res.get("result", {}).get("value")}

    async def detach(self):
        if self.session:
            self.session.close()
            self.session = None
        self.helper_script_id = None
        return {"ok": True}

    async def _send(self, method: str, params: dict | None = None, timeout: float = 5.0):
        if not self.session or not self.session.alive:
            raise ConnectionError("Not connected to the PiP page")
        return await self.session.send(method, params, timeout=timeout)

    async def _eval(self, expression: str):
        res = await self._send(
            "Runtime.evaluate",
            {"expression": expression, "returnByValue": True, "userGesture": True, "awaitPromise": False},
        )
        if "exceptionDetails" in res:
            raise RuntimeError(res["exceptionDetails"].get("text", "script error"))
        return res.get("result", {}).get("value")

    async def _safe(self, coro):
        try:
            return {"ok": True, "result": await coro}
        except Exception as e:
            return {"ok": False, "error": str(e)}

    # ---- remote actions ---------------------------------------------------

    async def nav(self, direction: str):
        if direction not in ("up", "down", "left", "right"):
            return {"ok": False, "error": "bad direction"}
        return await self._safe(self._eval(JS_NAV % json.dumps(direction)))

    async def click(self):
        async def run():
            point = await self._eval(JS_TARGET_POINT)
            if not point:
                return "Nothing selected"
            x, y = point["x"], point["y"]
            base = {"x": x, "y": y, "button": "left", "clickCount": 1}
            await self._send("Input.dispatchMouseEvent", {"type": "mouseMoved", "x": x, "y": y})
            await self._send("Input.dispatchMouseEvent", {"type": "mousePressed", **base})
            await self._send("Input.dispatchMouseEvent", {"type": "mouseReleased", **base})
            return "editable" if point.get("editable") else "Clicked"

        return await self._safe(run())

    async def key(self, name: str):
        if name not in KEYS:
            return {"ok": False, "error": f"unknown key {name}"}
        key, code, vk, text = KEYS[name]

        async def run():
            down = {"type": "keyDown" if text else "rawKeyDown", "key": key, "code": code,
                    "windowsVirtualKeyCode": vk, "nativeVirtualKeyCode": vk}
            if text:
                down["text"] = text
                down["unmodifiedText"] = text
            await self._send("Input.dispatchKeyEvent", down)
            await self._send("Input.dispatchKeyEvent", {"type": "keyUp", "key": key, "code": code,
                                                        "windowsVirtualKeyCode": vk, "nativeVirtualKeyCode": vk})
            return name

        return await self._safe(run())

    async def insert_text(self, text: str):
        async def run():
            await self._send("Input.insertText", {"text": text})
            return "Typed"

        return await self._safe(run())

    async def media(self, action: str, amount: float = 0):
        return await self._safe(self._eval(JS_MEDIA % (json.dumps(action), json.dumps(amount))))

    async def back(self):
        return await self._safe(self._eval("history.back(), 'Back'"))

    async def reload(self):
        return await self._safe(self._send("Page.reload", {}))

    async def pointer(self, dx: float, dy: float, wheel: float = 0, click: bool = False):
        """
        Trackpad / stick mouse. dx, dy and wheel are fractions of the page size;
        the page helper keeps the cursor position and draws it.
        """

        async def run():
            expr = f"window.__cpip ? window.__cpip.pointer({float(dx)!r}, {float(dy)!r}) : null"
            pos = await self._eval(expr)
            if not pos:
                await self._install_helper()
                pos = await self._eval(expr)
            if not pos:
                return "Page helper not loaded"
            x, y = pos["x"], pos["y"]
            await self._send("Input.dispatchMouseEvent", {"type": "mouseMoved", "x": x, "y": y})
            if wheel:
                await self._send(
                    "Input.dispatchMouseEvent",
                    {"type": "mouseWheel", "x": x, "y": y, "deltaX": 0, "deltaY": float(wheel) * pos["h"]},
                )
            if click:
                base = {"x": x, "y": y, "button": "left", "clickCount": 1}
                await self._send("Input.dispatchMouseEvent", {"type": "mousePressed", **base})
                await self._send("Input.dispatchMouseEvent", {"type": "mouseReleased", **base})
                return "Clicked"
            return ""

        return await self._safe(run())

    async def drm_check(self):
        """Whether Steam's browser can play copy-protected video (Widevine),
        which paid streaming services need."""
        expr = r"""
(async () => {
  if (!navigator.requestMediaKeySystemAccess) return "No: this page can't use protected video (needs https)";
  const cfg = [{ initDataTypes: ['cenc'], videoCapabilities: [{ contentType: 'video/mp4; codecs="avc1.42E01E"' }],
                 audioCapabilities: [{ contentType: 'audio/mp4; codecs="mp4a.40.2"' }] }];
  try {
    const a = await navigator.requestMediaKeySystemAccess('com.widevine.alpha', cfg);
    await a.createMediaKeys();
    return 'Yes: Widevine is available. Paid services may still block Linux.';
  } catch (e) {
    return 'No: Widevine is missing (' + e.name + '). Paid streaming services can\'t play here.';
  }
})()
"""

        async def run():
            res = await self._send(
                "Runtime.evaluate", {"expression": expr, "awaitPromise": True, "returnByValue": True}
            )
            if "exceptionDetails" in res:
                raise RuntimeError(res["exceptionDetails"].get("text", "check failed"))
            return res.get("result", {}).get("value") or "Unknown"

        return await self._safe(run())

    async def fill_status(self):
        """What the page helper sees, for the diagnostics panel."""
        return await self._safe(self._eval("window.__cpip ? window.__cpip.status() : null"))

    async def snapshot(self):
        """A picture of what the browser itself is drawing for the page."""

        async def run():
            try:
                await self._send("Page.enable")
            except Exception:
                pass
            res = await self.session.send(
                "Page.captureScreenshot", {"format": "jpeg", "quality": 60}, timeout=8
            )
            return "data:image/jpeg;base64," + res["data"]

        return await self._safe(run())

    async def list_input_devices(self):
        """Controller devices the system sees (for choosing a direct-read approach)."""
        try:
            with open("/proc/bus/input/devices", "r", encoding="utf-8", errors="replace") as f:
                text = f.read()
        except Exception as e:
            return {"ok": False, "error": f"Can't read input devices: {e}"}
        devices = []
        for block in text.strip().split("\n\n"):
            name, handlers, abs_caps = "", "", ""
            for line in block.splitlines():
                if line.startswith("N: Name="):
                    name = line[8:].strip().strip('"')
                elif line.startswith("H: Handlers="):
                    handlers = line[12:].strip()
                elif line.startswith("B: ABS="):
                    abs_caps = line[7:].strip()
            events = [h for h in handlers.split() if h.startswith("event")]
            readable = [e for e in events if os.access(f"/dev/input/{e}", os.R_OK)]
            if name:
                devices.append({"name": name, "events": events, "readable": readable, "abs": abs_caps})
        hidraw = sorted(d for d in os.listdir("/dev") if d.startswith("hidraw")) if os.path.isdir("/dev") else []
        return {
            "ok": True,
            "user": os.environ.get("USER") or str(os.getuid()),
            "devices": devices,
            "hidraw": [{"dev": h, "readable": os.access(f"/dev/{h}", os.R_OK)} for h in hidraw],
        }


    async def pads_start(self):
        """Start reading the trackpads directly (while the remote is open)."""
        if not getattr(self, "pad_reader", None):
            self.pad_reader = PadReader(self)
        self.pad_reader.start()
        return {"ok": True, **self.pad_reader.stats}

    async def pads_stop(self):
        if getattr(self, "pad_reader", None):
            self.pad_reader.stop()
        return {"ok": True}

    async def pads_status(self):
        r = getattr(self, "pad_reader", None)
        return {"ok": True, **(r.stats if r else {"devices": 0, "reports": 0, "touches": 0, "sent": 0, "error": "not started"})}

# --------------------------------------------------------------------------
# Direct trackpad reading (Steam Controller 2 / "Triton")
# --------------------------------------------------------------------------
#
# Steam doesn't pass trackpad movement to plugins on newer builds, so while
# the remote is open we read the controller's HID reports ourselves, the same
# reports Steam reads (Linux gives every reader its own copy). Layout from
# SDL's SDL_hidapi_steam_triton.c / steam/controller_structs.h (packed, LE).

import struct as _struct

VALVE_VID = 0x28DE
TRITON_STATE_IDS = (0x42, 0x45)  # TritonMTUNoQuat_t
TRITON_STATE_TS_ID = 0x47  # TritonMTUNoQuat32TS_t (adds a 16-bit pad timestamp)
T_RIGHT_PAD_TOUCH = 0x00200000
T_RIGHT_PAD_CLICK = 0x00400000
T_LEFT_PAD_TOUCH = 0x02000000
T_LEFT_PAD_CLICK = 0x04000000

PAD_SPEED = 0.9  # one full right-pad swipe moves the cursor 90% across the page
SCROLL_SPEED = 2.0  # one full left-pad swipe scrolls two screens
ASPECT_FIX = 16 / 9  # pads are square, the page is wide


def parse_triton_report(data: bytes):
    """Return (buttons, lpx, lpy, rpx, rpy, rsx, rsy) or None if not a state report."""
    if not data:
        return None
    rid = data[0]
    if rid in TRITON_STATE_IDS and len(data) >= 1 + 29:
        _seq, buttons, _tl, _tr, _lsx, _lsy, rsx, rsy, lpx, lpy, _pl, rpx, rpy = _struct.unpack_from(
            "<BIhhhhhhhhHhh", data, 1
        )
    elif rid == TRITON_STATE_TS_ID and len(data) >= 1 + 31:
        _seq, buttons, _tl, _tr, _lsx, _lsy, rsx, rsy, _ts, lpx, lpy, _pl, rpx, rpy = _struct.unpack_from(
            "<BIhhhhhhHhhHhh", data, 1
        )
    else:
        return None
    return buttons, lpx, lpy, rpx, rpy, rsx, rsy


def find_valve_hidraw(sys_root: str = "/sys/class/hidraw", dev_root: str = "/dev"):
    """hidraw nodes that belong to Valve devices (controllers and the Puck receiver)."""
    found = []
    try:
        names = sorted(os.listdir(sys_root))
    except Exception:
        return found
    for name in names:
        try:
            with open(os.path.join(sys_root, name, "device", "uevent"), "r", errors="replace") as f:
                uevent = f.read()
        except Exception:
            continue
        hid_id = ""
        hid_name = ""
        for line in uevent.splitlines():
            if line.startswith("HID_ID="):
                hid_id = line[7:]
            elif line.startswith("HID_NAME="):
                hid_name = line[9:]
        parts = hid_id.split(":")
        if len(parts) == 3 and int(parts[1], 16) == VALVE_VID:
            found.append({"path": os.path.join(dev_root, name), "name": hid_name, "product": int(parts[2], 16)})
    return found


class PadReader:
    """Reads trackpads straight from the controller while the remote is open."""

    def __init__(self, plugin: "Plugin"):
        self.plugin = plugin
        self.fds: list[int] = []
        self.task = None
        self.stats = {"devices": 0, "reports": 0, "touches": 0, "sent": 0, "error": ""}
        self.acc = {"dx": 0.0, "dy": 0.0, "wheel": 0.0}
        self.right = None
        self.left = None
        self.stick = (0.0, 0.0)
        self.useful: set[int] = set()
        self.prune = None

    def start(self, sys_root="/sys/class/hidraw", dev_root="/dev", paths=None):
        self.stop()
        self.stats = {"devices": 0, "reports": 0, "touches": 0, "sent": 0, "error": ""}
        loop = asyncio.get_event_loop()
        candidates = paths if paths is not None else [d["path"] for d in find_valve_hidraw(sys_root, dev_root)]
        for path in candidates:
            try:
                fd = os.open(path, os.O_RDONLY | os.O_NONBLOCK)
            except Exception as e:
                self.stats["error"] = f"{os.path.basename(path)}: {e.__class__.__name__}"
                continue
            self.fds.append(fd)
            loop.add_reader(fd, self._on_readable, fd)
        self.stats["devices"] = len(self.fds)
        if not self.fds and not self.stats["error"]:
            self.stats["error"] = "no Valve controller found"
        self.useful: set[int] = set()
        self.task = asyncio.ensure_future(self._send_loop())
        self.prune = asyncio.ensure_future(self._close_unused(3.0))

    async def _close_unused(self, delay: float):
        """Stop reading any receiver interface that isn't sending trackpad data."""
        try:
            await asyncio.sleep(delay)
            loop = asyncio.get_event_loop()
            for fd in [f for f in self.fds if f not in self.useful]:
                try:
                    loop.remove_reader(fd)
                    os.close(fd)
                except Exception:
                    pass
                self.fds.remove(fd)
            self.stats["devices"] = len(self.fds)
        except asyncio.CancelledError:
            pass

    def stop(self):
        loop = asyncio.get_event_loop()
        for fd in self.fds:
            try:
                loop.remove_reader(fd)
            except Exception:
                pass
            try:
                os.close(fd)
            except Exception:
                pass
        self.fds = []
        for t in ("task", "prune"):
            if getattr(self, t, None):
                getattr(self, t).cancel()
                setattr(self, t, None)
        self.right = self.left = None

    def _on_readable(self, fd):
        while True:
            try:
                data = os.read(fd, 64)
            except BlockingIOError:
                return
            except Exception as e:
                self.stats["error"] = f"read: {e.__class__.__name__}"
                try:
                    asyncio.get_event_loop().remove_reader(fd)
                except Exception:
                    pass
                return
            if not data:
                return
            if self.handle(data):
                self.useful.add(fd)

    def handle(self, data: bytes):
        parsed = parse_triton_report(data)
        if not parsed:
            return False  # anything that isn't a controller state report is ignored
        self.stats["reports"] += 1
        buttons, lpx, lpy, rpx, rpy, rsx, rsy = parsed
        if buttons & T_RIGHT_PAD_TOUCH:
            self.stats["touches"] += 1
            if self.right:
                dx = (rpx - self.right[0]) / 65536
                dy = (rpy - self.right[1]) / 65536
                if abs(dx) < 0.25 and abs(dy) < 0.25:  # ignore jumps
                    self.acc["dx"] += dx * PAD_SPEED
                    self.acc["dy"] -= dy * PAD_SPEED * ASPECT_FIX  # pad Y points up
            self.right = (rpx, rpy)
        else:
            self.right = None
        if buttons & T_LEFT_PAD_TOUCH:
            self.stats["touches"] += 1
            if self.left:
                dy = (lpy - self.left[1]) / 65536
                if abs(dy) < 0.25:
                    self.acc["wheel"] -= dy * SCROLL_SPEED  # finger down = scroll down
            self.left = (lpx, lpy)
        else:
            self.left = None
        self.stick = (rsx / 32767, rsy / 32767)
        return True

    async def _send_loop(self):
        try:
            while True:
                await asyncio.sleep(0.033)
                sx, sy = self.stick
                mag = (sx * sx + sy * sy) ** 0.5
                if mag > 0.2:
                    k = (((mag - 0.2) / 0.8) ** 2 * 0.02) / mag
                    self.acc["dx"] += sx * k
                    self.acc["dy"] -= sy * k * ASPECT_FIX
                a = self.acc
                moved = abs(a["dx"]) + abs(a["dy"]) > 0.0005
                scrolled = abs(a["wheel"]) > 0.002
                if not moved and not scrolled:
                    continue
                dx, dy, wheel = a["dx"], a["dy"], a["wheel"] if scrolled else 0.0
                a["dx"] = a["dy"] = 0.0
                if scrolled:
                    a["wheel"] = 0.0
                r = await self.plugin.pointer(dx, dy, wheel, False)
                self.stats["sent"] += 1
                if not r.get("ok"):
                    self.stats["error"] = r.get("error", "")[:80]
        except asyncio.CancelledError:
            pass
