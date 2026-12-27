"""One picture from a camera's live video, through Home Assistant's WebRTC.

Some cameras (Ring's live view among them) have no still picture in Home
Assistant, only live video. This opens the live video the way Home Assistant's
own camera card does, keeps the first good frame, and closes it again.

    python3 doorbell.py camera.front_door_live_view /data/doorbell.jpg

Prints one JSON line: {"ok": true, "bytes": ...} or {"ok": false, "error": ...}.
"""

from __future__ import annotations

import asyncio
import json
import os
import sys
import time

WS_URL = os.environ.get("FRAME_HA_WS", "ws://supervisor/core/websocket")
DEADLINE_S = 40
SETTLE_FRAMES = 8  # the first frames after a keyframe can be dark while the camera adjusts
MAX_WIDTH = 1280


async def grab(entity_id: str, out_path: str) -> dict:
    import aiohttp
    from aiortc import RTCConfiguration, RTCIceServer, RTCPeerConnection, RTCSessionDescription
    from aiortc.sdp import candidate_from_sdp

    token = os.environ.get("SUPERVISOR_TOKEN", "")
    if not token:
        return {"ok": False, "error": "no Supervisor token"}

    async with aiohttp.ClientSession() as http, http.ws_connect(WS_URL, heartbeat=20) as ws:
        hello = await ws.receive_json()
        if hello.get("type") != "auth_required":
            return {"ok": False, "error": f"unexpected hello {hello.get('type')}"}
        await ws.send_json({"type": "auth", "access_token": token})
        if (await ws.receive_json()).get("type") != "auth_ok":
            return {"ok": False, "error": "Home Assistant refused the token"}

        # Ask for the camera's WebRTC settings (ICE servers, data channel), as the camera card does.
        await ws.send_json({"id": 1, "type": "camera/webrtc/get_client_config", "entity_id": entity_id})
        cfg_msg = await _result(ws, 1)
        if not cfg_msg.get("success"):
            return {"ok": False, "error": f"no WebRTC for {entity_id}: {cfg_msg.get('error')}"}
        cfg = (cfg_msg.get("result") or {})
        servers = []
        for s in ((cfg.get("configuration") or {}).get("iceServers") or []):
            urls = s.get("urls")
            if urls:
                servers.append(RTCIceServer(urls=urls, username=s.get("username"), credential=s.get("credential")))

        pc = RTCPeerConnection(RTCConfiguration(iceServers=servers or None))
        got: asyncio.Future = asyncio.get_running_loop().create_future()

        @pc.on("track")
        def on_track(track):  # noqa: ANN001
            if track.kind != "video":
                return

            async def read() -> None:
                n = 0
                try:
                    while not got.done():
                        frame = await track.recv()
                        n += 1
                        if n >= SETTLE_FRAMES:
                            got.set_result(frame)
                except Exception as err:  # noqa: BLE001
                    if not got.done():
                        got.set_exception(err)

            asyncio.ensure_future(read())

        pc.addTransceiver("audio", direction="recvonly")
        pc.addTransceiver("video", direction="recvonly")
        if cfg.get("dataChannel"):
            pc.createDataChannel(cfg["dataChannel"])
        await pc.setLocalDescription(await pc.createOffer())

        try:
            await ws.send_json({"id": 2, "type": "camera/webrtc/offer", "entity_id": entity_id, "offer": pc.localDescription.sdp})
            ack = await _result(ws, 2)
            if not ack.get("success"):
                return {"ok": False, "error": f"offer refused: {ack.get('error')}"}

            # Answer and candidates arrive as events; the frame arrives on the track.
            async def listen() -> None:
                answered = False
                pending = []
                while not got.done():
                    msg = await ws.receive_json()
                    if msg.get("id") != 2 or msg.get("type") != "event":
                        continue
                    ev = msg.get("event") or {}
                    kind = ev.get("type")
                    if kind == "answer":
                        await pc.setRemoteDescription(RTCSessionDescription(sdp=ev["answer"], type="answer"))
                        answered = True
                        for c in pending:
                            await pc.addIceCandidate(c)
                    elif kind == "candidate":
                        c = ev.get("candidate") or {}
                        text = str(c.get("candidate") or "")
                        if not text:
                            continue
                        cand = candidate_from_sdp(text.split(":", 1)[1] if text.startswith("candidate:") else text)
                        cand.sdpMid = c.get("sdpMid")
                        cand.sdpMLineIndex = c.get("sdpMLineIndex")
                        if answered:
                            await pc.addIceCandidate(cand)
                        else:
                            pending.append(cand)
                    elif kind == "error":
                        if not got.done():
                            got.set_exception(RuntimeError(f"{ev.get('code')}: {ev.get('message')}"))

            listener = asyncio.ensure_future(listen())
            try:
                frame = await asyncio.wait_for(got, DEADLINE_S)
            finally:
                listener.cancel()

            img = frame.to_image()
            if img.width > MAX_WIDTH:
                img = img.resize((MAX_WIDTH, round(img.height * MAX_WIDTH / img.width)))
            tmp = out_path + ".tmp"
            img.convert("RGB").save(tmp, "JPEG", quality=85)
            os.replace(tmp, out_path)
            return {"ok": True, "bytes": os.path.getsize(out_path), "size": [img.width, img.height]}
        except asyncio.TimeoutError:
            return {"ok": False, "error": "no video within the deadline"}
        finally:
            await pc.close()


async def _result(ws, msg_id: int) -> dict:  # noqa: ANN001
    while True:
        msg = await ws.receive_json()
        if msg.get("id") == msg_id and msg.get("type") == "result":
            return msg


def main() -> None:
    if len(sys.argv) != 3:
        print(json.dumps({"ok": False, "error": "usage: doorbell.py camera.x out.jpg"}))
        sys.exit(2)
    t0 = time.time()
    try:
        result = asyncio.run(asyncio.wait_for(grab(sys.argv[1], sys.argv[2]), DEADLINE_S + 20))
    except Exception as err:  # noqa: BLE001
        result = {"ok": False, "error": f"{type(err).__name__}: {err}"[:300]}
    result["seconds"] = round(time.time() - t0, 1)
    print(json.dumps(result))


if __name__ == "__main__":
    main()
