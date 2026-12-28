"""Frame art add-on service.

Every few minutes it asks render.mjs to read the house and draw a new picture.
When "send_to_tv" is on, it then sends the picture to The Frame's Art Mode
(over the local network, with samsungtvws) and deletes the picture it sent the
time before, so the TV's "My Photos" never fills up.

It also serves a small page in the Home Assistant sidebar (ingress) with the
latest picture, what it found, and three buttons: draw now, send a test
picture, remove the picture it sent.
"""

from __future__ import annotations

import ipaddress
import json
import logging
import os
import socket
import subprocess
import threading
import time
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

DATA = Path(os.environ.get("FRAME_DATA", "/data"))
APP = Path(__file__).resolve().parent
LATEST = DATA / "latest.png"
FOUND = DATA / "found.json"
STATE = DATA / "state.json"
TOKEN = DATA / "tv-token.txt"
OPTIONS = DATA / "options.json"
LEFT_ART = DATA / "left-art.img"
DOORBELL = DATA / "doorbell.jpg"
THUMBS = DATA / "thumbs"
COUNTDOWNS = DATA / "countdowns.json"
SEED_COUNTDOWNS = [{"name": "Masters", "date": "2027-04-05"}, {"name": "Japan", "date": "2027-05-29"}]
WATCH_SECONDS = 90
PORT = int(os.environ.get("FRAME_PORT", "8099"))
# Home Assistant's ingress gateway and the Supervisor reach the page from here.
ALLOWED_PEERS = {"172.30.32.2", "127.0.0.1"}

# s6-overlay starts the service with a clean environment, so the Supervisor's
# token can be missing; it is kept in a file too.
if not os.environ.get("SUPERVISOR_TOKEN"):
    try:
        os.environ["SUPERVISOR_TOKEN"] = Path("/run/s6/container_environment/SUPERVISOR_TOKEN").read_text().strip()
    except OSError:
        pass

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("frame_art")
lock = threading.Lock()


# ----------------------------------------------------------------- settings and state

def options() -> dict:
    try:
        o = json.loads(OPTIONS.read_text())
    except (OSError, ValueError):
        o = {}
    return {
        "tv_host": str(o.get("tv_host") or "").strip(),
        "refresh_minutes": max(5, min(120, int(o.get("refresh_minutes") or 15))),
        "send_to_tv": bool(o.get("send_to_tv", False)),
        "sports": bool(o.get("sports", True)),
        "camera": str(o.get("camera") or "").strip(),
        "lock_sensors": str(o.get("lock_sensors") or "").strip(),
        "more_tvs": str(o.get("more_tvs") or "").strip(),
    }


def load_state() -> dict:
    try:
        return json.loads(STATE.read_text())
    except (OSError, ValueError):
        return {}


_state_lock = threading.RLock()


def save_state(**changes) -> dict:
    with _state_lock:
        return _save_state(**changes)


def _save_state(**changes) -> dict:
    s = load_state()
    s.update(changes)
    tmp = STATE.with_suffix(".tmp")
    tmp.write_text(json.dumps(s, indent=2))
    tmp.replace(STATE)
    return s


# ----------------------------------------------------------------- one TV or several
# The TV in the options (or the one found first) keeps its state and files where they always were.
# Any other TV gets its own: state under "tvs", files in /data/tv-<address>/, its own pairing token.

def primary_host() -> str:
    return options()["tv_host"] or str((load_state().get("tv") or {}).get("host") or "")


def is_primary(host: str) -> bool:
    return not host or host == primary_host()


def tv_state(host: str) -> dict:
    s = load_state()
    return s if is_primary(host) else dict((s.get("tvs") or {}).get(host) or {})


def save_tv(host: str, **changes) -> None:
    if is_primary(host):
        save_state(**changes)
        return
    with _state_lock:
        _save_tv(host, **changes)


def _save_tv(host: str, **changes) -> None:
    s = load_state()
    tvs = dict(s.get("tvs") or {})
    t = dict(tvs.get(host) or {})
    t.update(changes)
    tvs[host] = t
    save_state(tvs=tvs)


def art_paths(host: str) -> tuple[Path, Path, Path]:
    """The art drawn on the left, the TV's preview of it, and the sharpened one."""
    if is_primary(host):
        base = DATA
    else:
        base = DATA / f"tv-{host}"
        base.mkdir(parents=True, exist_ok=True)
    return base / "left-art.img", base / "left-art-original.img", base / "left-art-upscaled.jpg"


def token_file(host: str) -> Path:
    return TOKEN if is_primary(host) else DATA / f"tv-token-{host}.txt"


# ----------------------------------------------------------------- countdowns

def load_countdowns() -> list:
    try:
        return json.loads(COUNTDOWNS.read_text())
    except (OSError, ValueError):
        return list(SEED_COUNTDOWNS)


def save_countdowns(items) -> dict:
    """Keeps up to 10 {name, date} items with a name and a YYYY-MM-DD date."""
    import re

    if not isinstance(items, list):
        return {"ok": False, "error": "a list is needed"}
    clean = []
    for it in items[:10]:
        if not isinstance(it, dict):
            continue
        name = str(it.get("name") or "").strip()[:40]
        date = str(it.get("date") or "").strip()
        if name and re.fullmatch(r"\d{4}-\d{2}-\d{2}", date):
            clean.append({"name": name, "date": date})
    tmp = COUNTDOWNS.with_suffix(".tmp")
    tmp.write_text(json.dumps(clean, indent=2))
    tmp.replace(COUNTDOWNS)
    return {"ok": True, "countdowns": clean}


# ----------------------------------------------------------------- drawing

def draw(host: str = "") -> dict:
    """Runs render.mjs once, with the left art of that TV. Returns its JSON answer."""
    o = options()
    env = dict(
        os.environ,
        FRAME_SPORTS="true" if o["sports"] else "false",
        FRAME_CAMERA=o["camera"],
        FRAME_LOCK_SENSORS=o["lock_sensors"],
        FRAME_LEFT_ART=str(art_paths(host)[0]),
        FRAME_DOORBELL_FILE=str(DOORBELL),
        FRAME_COUNTDOWNS=json.dumps(load_countdowns()),
    )
    try:
        out = subprocess.run(
            ["node", str(APP / "render.mjs"), "--out", str(LATEST), "--found", str(FOUND)],
            capture_output=True, text=True, timeout=180, env=env, check=False,
        )
        last = (out.stdout.strip().splitlines() or ['{"ok": false, "error": "no answer"}'])[-1]
        result = json.loads(last)
    except (subprocess.TimeoutExpired, ValueError) as err:
        result = {"ok": False, "error": f"drawing failed: {err}"[:300]}
    if result.get("ok"):
        save_state(last_draw=int(time.time() * 1000), last_draw_ms=result.get("renderMs"), draw_error=None)
    else:
        save_state(draw_error={"at": int(time.time() * 1000), "message": result.get("error")})
        log.warning("drawing failed: %s", result.get("error"))
    return result


# ----------------------------------------------------------------- the front door

def pick_camera() -> str | None:
    """The camera named in the options, or the first whose id has "door" or "bell". "off" means none."""
    want = options()["camera"].lower()
    if want in ("off", "none"):
        return None
    token = os.environ.get("SUPERVISOR_TOKEN", "")
    if not token:
        return None
    try:
        req = urllib.request.Request("http://supervisor/core/api/states", headers={"Authorization": f"Bearer {token}"})
        with urllib.request.urlopen(req, timeout=15) as res:
            ids = [str(x.get("entity_id", "")) for x in json.loads(res.read().decode())]
    except Exception:  # noqa: BLE001
        return None
    cams = [i for i in ids if i.startswith("camera.")]
    if want:
        return want if want in cams else None
    return next((c for c in cams if "door" in c or "bell" in c), None)


def grab_doorbell() -> dict:
    """One frame from the front door camera's live video, saved for the next drawing."""
    cam = pick_camera()
    if not cam:
        return {"ok": False, "error": "no front door camera"}
    try:
        out = subprocess.run(
            ["python3", str(APP / "doorbell.py"), cam, str(DOORBELL)],
            capture_output=True, text=True, timeout=90, check=False,
        )
        last = (out.stdout.strip().splitlines() or ['{"ok": false, "error": "no answer"}'])[-1]
        result = json.loads(last)
        if not result.get("ok") and out.stderr:
            result["stderr"] = out.stderr.strip()[-400:]
    except (subprocess.TimeoutExpired, ValueError) as err:
        result = {"ok": False, "error": f"{type(err).__name__}: {err}"[:300]}
    result["camera"] = cam
    if not result.get("ok"):
        log.warning("front door frame: %s", json.dumps(result)[:600])
    return result


# ----------------------------------------------------------------- finding the TV

def tv_info(host: str, timeout: float = 1.5) -> dict | None:
    """The TV's own description (model, name, Frame support), or None."""
    try:
        with urllib.request.urlopen(f"http://{host}:8001/api/v2/", timeout=timeout) as res:
            data = json.loads(res.read().decode("utf-8", "replace"))
    except Exception:  # noqa: BLE001 - anything means "not a Samsung TV here"
        return None
    device = data.get("device") or {}
    return {
        "host": host,
        "name": str(data.get("name") or device.get("name") or "")[:80],
        "model": str(device.get("modelName") or "")[:40],
        "frame": str(device.get("FrameTVSupport", "")).lower() == "true",
        "firmware": str(device.get("firmwareVersion") or "")[:40],
        "os": str(device.get("OS") or "")[:20],
    }


def local_networks() -> list[ipaddress.IPv4Network]:
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.connect(("10.255.255.255", 1))
            ip = s.getsockname()[0]
        return [ipaddress.ip_network(f"{ip}/24", strict=False)]
    except OSError:
        return []


def find_frames() -> list[dict]:
    hosts = [str(h) for net in local_networks() for h in net.hosts()]
    with ThreadPoolExecutor(max_workers=64) as pool:
        found = [r for r in pool.map(lambda h: tv_info(h, 0.8), hosts) if r and r["frame"]]
    # The living room one first, if there are several.
    return sorted(found, key=lambda t: (0 if "living" in t["name"].lower() else 1, t["host"]))


def the_tv() -> dict | None:
    host = options()["tv_host"]
    if host:
        info = tv_info(host)
        return info if info else {"host": host, "name": "", "model": "", "frame": True, "firmware": "", "os": ""}
    s = load_state()
    if s.get("tv", {}).get("host"):
        info = tv_info(s["tv"]["host"])
        if info and info["frame"]:
            return info
    frames = find_frames()
    if frames:
        save_state(tv=frames[0], frames_seen=frames)
        return frames[0]
    return None


# ----------------------------------------------------------------- sending to the TV

def art_api(host: str):
    from samsungtvws.art import SamsungTVArt  # imported late: only needed to send

    return SamsungTVArt(host, port=8002, token_file=str(token_file(host)), timeout=20, name="Frame art")


def send(test: bool = False, host: str = "") -> dict:
    """Uploads the latest picture, shows it if Art Mode is on, deletes the one sent before."""
    if not LATEST.exists():
        return {"ok": False, "error": "No picture drawn yet"}
    tv = (tv_info(host) or {"host": host}) if host else the_tv()
    if not tv:
        return {"ok": False, "error": "No Frame TV found on the network. Is it on?"}
    art = art_api(tv["host"])
    try:
        mode = str(art.get_artmode() or "")
        content_id = art.upload(LATEST.read_bytes(), matte="none", portrait_matte="none", file_type="png")
        art.select_image(content_id, show=(mode == "on"))
        h = tv["host"]
        before = tv_state(h)
        previous = before.get("sent_id") if before.get("sent_host", h) == h else None
        if previous and previous != content_id and previous != before.get("kept_art"):
            try:
                art.delete_list([previous])
            except Exception as err:  # noqa: BLE001
                log.warning("couldn't delete the previous picture %s: %s", previous, err)
        ours = [content_id] + [c for c in before.get("ours", []) if c != content_id]
        save_tv(h, ours=ours[:50], sent_id=content_id, sent_host=h, sent_at=int(time.time() * 1000), sent_test=test, send_error=None, art_mode=mode)
        log.info("sent %s to %s (art mode %s)", content_id, tv["host"], mode)
        return {"ok": True, "content_id": content_id, "art_mode": mode}
    except Exception as err:  # noqa: BLE001 - the TV may be off, asleep, or not yet allowed
        message = f"{type(err).__name__}: {err}"[:300]
        save_tv(tv["host"], send_error={"at": int(time.time() * 1000), "message": message})
        log.warning("send to %s failed: %s", tv["host"], message)
        return {"ok": False, "error": message}
    finally:
        try:
            art.close()
        except Exception:  # noqa: BLE001
            pass


def remove() -> dict:
    """Deletes the picture this add-on sent last."""
    s = load_state()
    content_id = s.get("sent_id")
    if not content_id or content_id == s.get("kept_art"):
        return {"ok": True, "removed": None}
    tv = {"host": s["sent_host"]} if s.get("sent_host") else the_tv()
    if not tv:
        return {"ok": False, "error": "No Frame TV found on the network. Is it on?"}
    art = art_api(tv["host"])
    try:
        art.delete_list([content_id])
        save_state(sent_id=None, sent_host=None, sent_test=False)
        return {"ok": True, "removed": content_id, "host": tv["host"]}
    except Exception as err:  # noqa: BLE001
        return {"ok": False, "error": f"{type(err).__name__}: {err}"[:300]}
    finally:
        try:
            art.close()
        except Exception:  # noqa: BLE001
            pass


# ----------------------------------------------------------------- the TV's own art

def _host(host: str) -> str | None:
    if host:
        return host
    tv = the_tv()
    return tv["host"] if tv else None


def art_info(host: str = "") -> dict:
    """What the TV holds: the current art, the slideshow, and the pictures by category (read only)."""
    h = _host(host)
    if not h:
        return {"ok": False, "error": "No Frame TV found"}
    out: dict = {"ok": True, "host": h}
    # The TV never answers some requests, and the library would wait for ever: each one gets its own
    # connection, closed after a deadline.
    for key, name in (("current", "get_current"), ("slideshow", "get_slideshow_status")):
        out[key] = _guarded(h, lambda a, n=name: getattr(a, n)())
    items = _guarded(h, lambda a: a.available(), 60)
    if isinstance(items, list):
        out["count"] = len(items)
        by_cat: dict = {}
        for i in items:
            if isinstance(i, dict):
                c = str(i.get("category_id"))
                by_cat[c] = by_cat.get(c, 0) + 1
        out["by_category"] = by_cat
        # Our own uploads (MY_F...) last, so the TV's other art shows first.
        items = sorted((i for i in items if isinstance(i, dict)), key=lambda i: str(i.get("content_id", "")).startswith("MY_F"))
        out["items"] = [
            {k: i.get(k) for k in ("content_id", "category_id", "image_date", "width", "height", "matte_id", "content_type") if i.get(k) is not None}
            for i in items if isinstance(i, dict)
        ][:80]
    else:
        out["items"] = items
    return out


def _guarded(host: str, fn, seconds: float = 20):
    """Runs one art request with a hard deadline (closing the connection ends a stuck wait)."""
    art = art_api(host)
    timer = threading.Timer(seconds, lambda: _close_quietly(art))
    timer.start()
    try:
        return fn(art)
    except Exception as err:  # noqa: BLE001
        return f"error: {type(err).__name__}: {err}"[:200]
    finally:
        timer.cancel()
        _close_quietly(art)


def _close_quietly(art) -> None:
    try:
        art.close()
    except Exception:  # noqa: BLE001
        pass


def keep_art(content_id: str, host: str = "") -> dict:
    """Saves the TV's picture of one artwork, for the left side of the dashboard. Changes nothing on the TV."""
    h = _host(host)
    if not h:
        return {"ok": False, "error": "No Frame TV found"}
    art = art_api(h)
    timer = threading.Timer(60, lambda: _close_quietly(art))
    timer.start()
    try:
        # The TV has two ways to hand out a preview; keep whichever is larger.
        found = []
        try:
            got = art.get_thumbnail_list([content_id])
            if isinstance(got, dict):
                found += [bytes(v) for v in got.values() if v]
        except Exception as err:  # noqa: BLE001
            log.info("thumbnail list: %s", err)
        try:
            got = art.get_thumbnail(content_id)
            if isinstance(got, (bytes, bytearray)):
                found.append(bytes(got))
            elif isinstance(got, list):
                found += [bytes(v) for v in got if v]
            elif isinstance(got, dict):
                found += [bytes(v) for v in got.values() if v]
        except Exception as err:  # noqa: BLE001
            log.info("thumbnail: %s", err)
        data = max(found, key=_pixels, default=None)
        log.info("art previews from the TV: %s", [_dims(f) for f in found])
        if not data or len(data) < 100:
            return {"ok": False, "error": "The TV sent no picture"}
        left, raw, _ = art_paths(h)
        raw.write_bytes(bytes(data))
        size = smooth_art(raw, left)
        save_tv(h, kept_art=content_id, kept_art_size=size, upscaled=None)
        start_upscale(h)
        return {"ok": True, "kept": content_id, "bytes": len(data), "size": size}
    except Exception as err:  # noqa: BLE001
        return {"ok": False, "error": f"{type(err).__name__}: {err}"[:300]}
    finally:
        timer.cancel()
        try:
            art.close()
        except Exception:  # noqa: BLE001
            pass


def favourites(host: str = "") -> dict:
    """His Favorites on the TV, with a small picture of each (cached), for the picker on the page."""
    h = _host(host)
    if not h:
        return {"ok": False, "error": "No Frame TV found"}
    items = _guarded(h, lambda a: a.available("MY-C0004"), 60)
    if not isinstance(items, list):
        return {"ok": False, "error": str(items)}
    ids = [str(i.get("content_id")) for i in items if isinstance(i, dict) and i.get("content_id")][:40]
    THUMBS.mkdir(parents=True, exist_ok=True)
    missing = [c for c in ids if _safe_id(c) and not (THUMBS / f"{c}.img").exists()]
    if missing:
        got = _guarded(h, lambda a: a.get_thumbnail_list(missing), 90)
        if isinstance(got, dict):
            for name, data in got.items():
                cid = next((c for c in missing if c in str(name)), None)
                if cid and data and len(data) > 100:
                    (THUMBS / f"{cid}.img").write_bytes(bytes(data))
    kept = load_state().get("kept_art")
    return {"ok": True, "items": [{"content_id": c, "thumb": (THUMBS / f"{c}.img").exists(), "kept": c == kept} for c in ids if _safe_id(c)]}


def is_ours(cid: str, t: dict) -> bool:
    """Pictures this add-on sent. It only ever uploads to My Photos, whose ids start MY_F, so any
    MY_F picture counts as ours: the TV's own art (Art Store, Favorites) is never mistaken for it."""
    return cid.startswith("MY_F") or cid == t.get("sent_id") or cid in t.get("ours", [])


def _safe_id(cid: str) -> bool:
    return 0 < len(cid) <= 64 and all(c.isalnum() or c in "-_" for c in cid)


def refresh_hosts() -> list[str]:
    """The TVs that get a new picture every refresh: the main one, then "more_tvs"."""
    o = options()
    hosts = []
    first = primary_host() or ((the_tv() or {}).get("host") or "")
    if first:
        hosts.append(first)
    for h in o["more_tvs"].split(","):
        h = h.strip()
        try:
            ipaddress.ip_address(h)
        except ValueError:
            continue
        if h not in hosts:
            hosts.append(h)
    return hosts


def catch_up(host: str) -> None:
    """A Frame's network sleeps with its screen; a picture sent then fails. When it answers again
    (someone walked in), send a fresh picture right away instead of waiting for the next refresh."""
    t = tv_state(host)
    err = t.get("send_error") or {}
    if not err or err.get("at", 0) <= t.get("sent_at", 0):
        return
    if not tv_info(host):
        return
    log.info("%s is awake again: sending a fresh picture", host)
    with lock:
        grab_doorbell()
        if draw(host).get("ok"):
            send(host=host)


def watch_pick(host: str) -> dict | None:
    """If a TV shows art that isn't one of our pictures, that's his new pick there: keep it and redraw."""
    cur = _guarded(host, lambda a: a.get_current(), 20)
    if not isinstance(cur, dict):
        return None
    cid = str(cur.get("content_id") or "")
    t = tv_state(host)
    if not _safe_id(cid) or cid == t.get("kept_art") or is_ours(cid, t):
        return None
    with lock:
        kept = keep_art(cid, host)
        if kept.get("ok"):
            log.info("new art picked on %s: %s", host, cid)
            if draw(host).get("ok"):
                send(host=host)
    return kept


def watcher() -> None:
    while True:
        time.sleep(WATCH_SECONDS)
        try:
            for h in list(load_state().get("pending_release", [])):
                if tv_info(h):
                    with lock:
                        r = release(h)
                    log.info("released %s now that it's awake: %s", h, json.dumps(r))
                    if r.get("ok"):
                        save_state(pending_release=[x for x in load_state().get("pending_release", []) if x != h])
            if options()["send_to_tv"]:
                for h in refresh_hosts():
                    catch_up(h)
                    watch_pick(h)
        except Exception as err:  # noqa: BLE001
            log.warning("watching the TV's art: %s", err)


def _dims(data: bytes) -> list | None:
    try:
        from io import BytesIO

        from PIL import Image

        with Image.open(BytesIO(data)) as im:
            return [im.width, im.height]
    except Exception:  # noqa: BLE001
        return None


def _pixels(data: bytes) -> int:
    d = _dims(data)
    return d[0] * d[1] if d else len(data) // 10


# The space the art fills on the picture (BIG_ART in render.ts).
ART_BOX = (2420, 1960)


def smooth_art(src: Path, dest: Path) -> list | None:
    """The TV only hands out a small preview of its art. Enlarge it smoothly to the size it's
    drawn at, so it looks soft rather than blocky. Without Pillow, the preview is used as is."""
    try:
        from PIL import Image, ImageFilter

        with Image.open(src) as im:
            im = im.convert("RGB")
            size = [im.width, im.height]
            scale = max(ART_BOX[0] / im.width, ART_BOX[1] / im.height)
            if scale > 1:
                im = im.resize((round(im.width * scale), round(im.height * scale)), Image.Resampling.LANCZOS)
                im = im.filter(ImageFilter.UnsharpMask(radius=2, percent=60, threshold=2))
            tmp = dest.with_suffix(".tmp")
            im.save(tmp, "JPEG", quality=92)
            tmp.replace(dest)
            return size
    except Exception as err:  # noqa: BLE001
        log.warning("couldn't enlarge the art smoothly: %s", err)
        tmp = dest.with_suffix(".tmp")
        tmp.write_bytes(src.read_bytes())
        tmp.replace(dest)
        return None


_upscaling: dict = {}


def start_upscale(host: str = "") -> None:
    """Sharpens a TV's kept art with Real-ESRGAN in the background (minutes, once per artwork)."""
    threading.Thread(target=_upscale, args=(host or primary_host(),), daemon=True).start()


def _upscale(host: str) -> None:
    gate = _upscaling.setdefault(host, threading.Lock())
    if not gate.acquire(blocking=False):
        return  # one at a time per TV; the running one re-checks below
    try:
        while True:
            t = tv_state(host)
            cid = t.get("kept_art")
            left, raw, out = art_paths(host)
            if not cid or t.get("upscaled") == cid or not raw.exists():
                return
            log.info("sharpening the art %s for %s (Real-ESRGAN, a few minutes)", cid, host)
            try:
                r = subprocess.run(
                    ["nice", "-n", "15", "python3", str(APP / "upscale.py"), str(raw), str(out), "--box", f"{ART_BOX[0]}x{ART_BOX[1]}"],
                    capture_output=True, text=True, timeout=45 * 60, check=False,
                )
                last = (r.stdout.strip().splitlines() or ['{"ok": false, "error": "no answer"}'])[-1]
                result = json.loads(last)
            except (subprocess.TimeoutExpired, ValueError) as err:
                result = {"ok": False, "error": f"{type(err).__name__}: {err}"[:300]}
            if tv_state(host).get("kept_art") != cid:
                continue  # a new pick while this ran: start over with it
            if not result.get("ok"):
                log.warning("sharpening the art failed: %s", result.get("error"))
                save_tv(host, upscaled=cid, upscale_error=result.get("error"))
                return
            out.replace(left)
            save_tv(host, upscaled=cid, upscale_error=None, upscale_seconds=result.get("seconds"))
            log.info("art sharpened for %s: %s", host, json.dumps(result))
            # Replace the picture on that TV with the sharper one: the main TV when sending is on,
            # another TV only if a picture was already sent there.
            again = options()["send_to_tv"] if is_primary(host) else bool(tv_state(host).get("sent_id"))
            if again:
                with lock:
                    if draw(host).get("ok"):
                        send(host=host)
    finally:
        gate.release()


def cleanup(host: str) -> dict:
    """Deletes old dashboard pictures (My Photos, MY_F...) from a TV, keeping the one showing now."""
    keep = tv_state(host).get("sent_id")
    items = _guarded(host, lambda a: a.available("MY-C0002"), 60)
    if not isinstance(items, list):
        return {"ok": False, "error": str(items)}
    old = [str(i.get("content_id")) for i in items if isinstance(i, dict) and str(i.get("content_id", "")).startswith("MY_F") and i.get("content_id") != keep]
    if old:
        r = _guarded(host, lambda a: a.delete_list(old), 60)
        if isinstance(r, str):
            return {"ok": False, "error": r, "tried": old}
    return {"ok": True, "deleted": old, "kept": keep}


def release(host: str) -> dict:
    """Takes the dashboard off a TV: shows the art it had before again, then deletes every picture
    this add-on put in its My Photos (MY_F...). Nothing else on the TV is touched."""
    t = tv_state(host)
    art_id = t.get("kept_art")
    out: dict = {"ok": True, "host": host}
    if art_id and not str(art_id).startswith("MY_F"):
        mode = _guarded(host, lambda a: a.get_artmode(), 20)
        r = _guarded(host, lambda a: a.select_image(art_id, show=(str(mode) == "on")), 20)
        out["selected"] = art_id if not isinstance(r, str) else None
        if isinstance(r, str):
            out["select_error"] = r
    items = _guarded(host, lambda a: a.available("MY-C0002"), 60)
    if not isinstance(items, list):
        return {**out, "ok": False, "error": str(items)}
    ours = [str(i.get("content_id")) for i in items if isinstance(i, dict) and str(i.get("content_id", "")).startswith("MY_F")]
    if ours:
        r = _guarded(host, lambda a: a.delete_list(ours), 60)
        if isinstance(r, str):
            return {**out, "ok": False, "error": r, "tried": ours}
    out["deleted"] = ours
    save_tv(host, sent_id=None, send_error=None, released=True)
    cur = _guarded(host, lambda a: a.get_current(), 20)
    out["now_showing"] = cur.get("content_id") if isinstance(cur, dict) else cur
    return out


def push_once(host: str) -> dict:
    """One dashboard picture to another TV, with the art that TV shows now on the left."""
    cur = _guarded(host, lambda a: a.get_current(), 20)
    if isinstance(cur, dict):
        cid = str(cur.get("content_id") or "")
        t = tv_state(host)
        if _safe_id(cid) and cid != t.get("kept_art") and not is_ours(cid, t):
            kept = keep_art(cid, host)
            log.info("art on %s: %s", host, json.dumps(kept))
    with lock:
        r = draw(host)
        return send(host=host) if r.get("ok") else r


def drop_art() -> dict:
    LEFT_ART.unlink(missing_ok=True)
    save_state(kept_art=None)
    return {"ok": True}


# ----------------------------------------------------------------- schedule

def loop() -> None:
    while True:
        o = options()
        with lock:
            grab_doorbell()
            if not o["send_to_tv"]:
                draw()
        if o["send_to_tv"]:
            for h in refresh_hosts():
                with lock:
                    if draw(h).get("ok"):
                        send(host=h)
        time.sleep(o["refresh_minutes"] * 60)


# ----------------------------------------------------------------- page (ingress)

def status() -> dict:
    try:
        found = json.loads(FOUND.read_text())
    except (OSError, ValueError):
        found = None
    s = load_state()
    s.pop("frames_seen", None)
    return {"options": options(), "state": s, "found": found, "hasPicture": LATEST.exists()}


class Page(BaseHTTPRequestHandler):
    def log_message(self, *_args) -> None:  # quiet
        pass

    def _allowed(self) -> bool:
        if self.client_address[0] in ALLOWED_PEERS:
            return True
        self.send_error(403)
        return False

    def _json(self, body: dict, code: int = 200) -> None:
        data = json.dumps(body).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self) -> None:  # noqa: N802
        if not self._allowed():
            return
        path = self.path.split("?")[0]
        if path.endswith("/latest.png"):
            if not LATEST.exists():
                self.send_error(404)
                return
            data = LATEST.read_bytes()
            self.send_response(200)
            self.send_header("Content-Type", "image/png")
            self.send_header("Cache-Control", "no-store")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)
        elif path.endswith("/api/status"):
            self._json(status())
        elif path.endswith("/api/frames"):
            self._json({"frames": find_frames()})
        elif path.endswith("/api/countdowns"):
            self._json({"ok": True, "countdowns": load_countdowns()})
        elif path.endswith("/api/favourites"):
            self._json(favourites())
        elif "/thumb/" in path:
            cid = path.rsplit("/", 1)[-1]
            f = THUMBS / f"{cid}.img"
            if not _safe_id(cid) or not f.exists():
                self.send_error(404)
                return
            data = f.read_bytes()
            self.send_response(200)
            self.send_header("Content-Type", "image/png" if data[:4] == b"\x89PNG" else "image/jpeg")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)
        else:
            data = (APP / "index.html").read_bytes()
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Cache-Control", "no-store")
            self.send_header("Content-Security-Policy", "default-src 'self'; img-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'")
            self.end_headers()
            self.wfile.write(data)

    def do_POST(self) -> None:  # noqa: N802
        if not self._allowed():
            return
        path = self.path.split("?")[0]
        with lock:
            if path.endswith("/api/draw"):
                self._json(draw())
            elif path.endswith("/api/test"):
                r = draw()
                self._json(send(test=True) if r.get("ok") else r)
            elif path.endswith("/api/remove"):
                self._json(remove())
            elif path.endswith("/api/countdowns"):
                try:
                    n = min(int(self.headers.get("Content-Length") or 0), 20_000)
                    body = json.loads(self.rfile.read(n) or b"[]")
                except ValueError:
                    body = None
                r = save_countdowns(body)
                if r.get("ok") and draw().get("ok") and options()["send_to_tv"]:
                    send()
                self._json(r)
            elif path.endswith("/api/keep"):
                cid = self.path.split("content_id=", 1)[-1].split("&")[0] if "content_id=" in self.path else ""
                if not _safe_id(cid):
                    self._json({"ok": False, "error": "content_id needed"}, 400)
                else:
                    r = keep_art(cid)
                    if r.get("ok") and draw().get("ok") and options()["send_to_tv"]:
                        send()
                    self._json(r)
            else:
                self._json({"error": "not_found"}, 404)


# ----------------------------------------------------------------- commands (stdin)

def command(line: str) -> dict:
    """One command from Home Assistant's hassio.app_stdin action.

    Takes "frames", "draw", "test", "remove", "art", "drop_art", {"cmd": "keep_art", "content_id": "SAM-..."},
    or {"cmd": "test", "host": "192.168.1.20"}.
    The answer goes to the add-on's log.
    """
    try:
        msg = json.loads(line)
    except ValueError:
        msg = line.strip()
    if isinstance(msg, str):
        msg = {"cmd": msg}
    if not isinstance(msg, dict):
        return {"ok": False, "error": "unknown command"}
    cmd = str(msg.get("cmd") or "").strip().lower()
    host = str(msg.get("host") or "").strip()
    if host:
        try:
            ipaddress.ip_address(host)
        except ValueError:
            return {"ok": False, "error": "host must be an IP address"}
    if cmd == "frames":
        return {"ok": True, "frames": find_frames()}
    if cmd == "art":
        return art_info(host)
    if cmd == "keep_art":
        cid = str(msg.get("content_id") or "").strip()
        if not _safe_id(cid):
            return {"ok": False, "error": "content_id needed"}
        if cid.startswith("MY_F"):
            return {"ok": False, "error": "that's one of the dashboard pictures"}
        return keep_art(cid, host)
    if cmd == "drop_art":
        return drop_art()
    if cmd == "push_once":
        if not host or is_primary(host):
            return {"ok": False, "error": "push_once needs another TV's address"}
        return push_once(host)
    if cmd == "release":
        host = host or primary_host()
        if not host:
            return {"ok": False, "error": "no TV address"}
        if options()["send_to_tv"] and host in refresh_hosts():
            return {"ok": False, "error": "turn off send_to_tv (or take that TV out of more_tvs) first"}
        if not tv_info(host):
            # Its network sleeps with the screen off: do it when it wakes.
            pend = [h for h in load_state().get("pending_release", []) if h != host] + [host]
            save_state(pending_release=pend)
            return {"ok": True, "pending": True, "host": host, "note": "TV not answering; will release it when it wakes"}
        with lock:
            r = release(host)
        if r.get("ok"):
            save_state(pending_release=[h for h in load_state().get("pending_release", []) if h != host])
        return r
    if cmd == "cleanup":
        with lock:
            return cleanup(host or primary_host())
    if cmd == "state":
        st = load_state()
        st.pop("frames_seen", None)
        return {"ok": True, "state": st}
    if cmd == "countdowns":
        if "items" in msg:
            return save_countdowns(msg.get("items"))
        return {"ok": True, "countdowns": load_countdowns()}
    if cmd == "doorbell":
        with lock:
            return grab_doorbell()
    with lock:
        if cmd == "draw":
            return draw()
        if cmd == "test":
            r = draw()
            return send(test=True, host=host) if r.get("ok") else r
        if cmd == "remove":
            return remove()
    return {"ok": False, "error": f"unknown command {cmd!r}"}


def read_stdin() -> None:
    for line in sys.stdin:
        if not line.strip():
            continue
        try:
            result = command(line)
        except Exception as err:  # noqa: BLE001
            result = {"ok": False, "error": f"{type(err).__name__}: {err}"[:300]}
        log.info("command %s -> %s", line.strip()[:120], json.dumps(result)[:2000])


def main() -> None:
    DATA.mkdir(parents=True, exist_ok=True)
    threading.Thread(target=loop, daemon=True).start()
    threading.Thread(target=read_stdin, daemon=True).start()
    threading.Thread(target=watcher, daemon=True).start()
    raw = LEFT_ART.with_name("left-art-original.img")
    if LEFT_ART.exists() and not raw.exists():
        # Art kept by an older version: enlarge it smoothly once.
        raw.write_bytes(LEFT_ART.read_bytes())
        save_state(kept_art_size=smooth_art(raw, LEFT_ART))
    start_upscale()
    log.info("Frame art page on port %s", PORT)
    ThreadingHTTPServer(("0.0.0.0", PORT), Page).serve_forever()


if __name__ == "__main__":
    main()
