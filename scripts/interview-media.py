"""Loopback-only WebRTC relay and recording agent for synthetic Linkus interviews."""
import asyncio
import json
import secrets
import sys
import time
import re
import shutil
from contextlib import suppress
from pathlib import Path
from media_retention import checked_directory
from media_storage import capture_state, check_store, remove_expired, scan

ROOT = Path(__file__).resolve().parents[1] / ".local"
sys.path.insert(0, str(ROOT / "media-python"))
from aiohttp import web
from aiortc import RTCConfiguration, RTCPeerConnection, RTCSessionDescription, MediaStreamTrack
from aiortc.contrib.media import MediaRelay
from aiortc.mediastreams import MediaStreamError
from media_recorder import MAX_ROOMS, RoomRecorder

STORE = ROOT / "interview-media"
MAX_CAPTURE_BYTES = 1024 ** 3
MIN_FREE_BYTES = 512 * 1024 ** 2
SAMPLE_RATE = 16000
WINDOW_SECONDS = 60
LEASE_SECONDS = 8


def expired(folder):
    return capture_state(folder)[0]


def storage_available(folder):
    try:
        due, files = capture_state(folder)
        if due:
            return False
        size = sum(info.st_size for name, info in files.items() if name.endswith(".mp4"))
        return size < MAX_CAPTURE_BYTES and shutil.disk_usage(STORE).free >= MIN_FREE_BYTES
    except (OSError, ValueError):
        return False


TOKEN = secrets.token_hex(32)
ROLES = ("candidate", "interviewer")
rooms = {}
scheduled = set()
jobs = set()
inference = asyncio.Semaphore(1)
model = None


def audio_windows(path):
    import av
    import numpy as np
    resampler = av.AudioResampler(format="flt", layout="mono", rate=SAMPLE_RATE)
    window = np.empty(SAMPLE_RATE * WINDOW_SECONDS, dtype=np.float32)
    offset = filled = 0
    with av.open(str(path)) as source:
        from itertools import chain
        for frame in chain(source.decode(audio=0), [None]):
            for out in resampler.resample(frame):
                data = out.to_ndarray().reshape(-1)
                while len(data):
                    n = min(len(data), len(window) - filled)
                    window[filled:filled + n] = data[:n]
                    data = data[n:]
                    filled += n
                    if filled == len(window):
                        yield offset / SAMPLE_RATE, window.copy()
                        offset += filled
                        filled = 0
    if filled:
        yield offset / SAMPLE_RATE, window[:filled]
    elif not offset:
        raise ValueError("Missing captured audio")


def transcribe(folder, completed):
    global model
    from faster_whisper import WhisperModel
    if model is None:
        model = WhisperModel(str(ROOT / "whisper-tiny"), device="cpu", compute_type="int8", cpu_threads=3)
    for role in ROLES:
        if role in completed:
            continue
        lines = []
        try:
            for offset, audio in audio_windows(folder / (role + ".mp4")):
                if expired(folder) or not (folder / "closed").exists():
                    return
                segments, _ = model.transcribe(audio, vad_filter=True, beam_size=2)
                for segment in segments:
                    text = segment.text.strip()
                    if text:
                        lines.append(dict(speaker=role, seconds=round(offset + segment.start, 1), text=text))
        except Exception as error:
            print("Audio processing failed", type(error).__name__, flush=True)
            continue
        completed[role] = lines


def read_transcript(folder):
    path = folder / "transcript.json"
    if not path.exists():
        return dict(lines=None, coverage=None)
    value = json.loads(path.read_text(encoding="utf8"))
    # Legacy captures stored only the chronological array.
    return dict(lines=value, coverage=None) if isinstance(value, list) else value


def schedule(folder):
    # One recovery attempt per bundle per worker lifetime, including the
    # bounded retries in process(). A later scan must never reorder corrections.
    if folder in scheduled:
        return
    scheduled.add(folder)
    job = asyncio.create_task(process(folder))
    jobs.add(job)
    job.add_done_callback(jobs.discard)


async def process(folder):
    async with inference:
        completed = {}
        for attempt in range(2):
            try:
                due, files = capture_state(folder)
                if due or "closed" not in files or "transcript.json" in files:
                    return
                await asyncio.to_thread(transcribe, folder, completed)
                if expired(folder) or not (folder / "closed").exists():
                    return
                if not completed or (attempt == 0 and len(completed) < len(ROLES)):
                    await asyncio.sleep(1)
                    continue
                coverage = {
                    role: "failed" if role not in completed else "text" if completed[role] else "empty"
                    for role in ROLES
                }
                lines = sorted((line for role in ROLES for line in completed.get(role, [])),
                               key=lambda line: line["seconds"])
                temp = folder / "draft.json"
                temp.write_text(json.dumps(dict(lines=lines, coverage=coverage)), encoding="utf8")
                temp.replace(folder / "transcript.json")
                (folder / "failed").unlink(missing_ok=True)
                return
            except Exception as error:
                print("Transcription failed", type(error).__name__, flush=True)
                await asyncio.sleep(attempt + 1)
        with suppress(OSError, ValueError):
            if not expired(folder) and (folder / "closed").exists():
                (folder / "failed").touch()


class Forward(MediaStreamTrack):
    def __init__(self, room, other, kind):
        super().__init__()
        self.room, self.other, self.kind = room, other, kind
        self.source = None

    async def recv(self):
        while self.readyState == "live":
            if not self.source:
                peer = self.room.peers.get(self.other)
                if not peer or self.kind not in peer["tracks"]:
                    await asyncio.sleep(.1)
                    continue
                self.source = self.room.relay.subscribe(peer["tracks"][self.kind], buffered=False)
            try:
                return await self.source.recv()
            except MediaStreamError:
                self.source = None
                await asyncio.sleep(.1)
        raise MediaStreamError

    def stop(self):
        if self.source:
            self.source.stop()
        super().stop()


class Room:
    def __init__(self, folder):
        self.folder = folder
        self.peers = {}
        self.recorders = []
        self.relay = MediaRelay()
        self.lock = asyncio.Lock()
        self.finished = folder.exists()
        self.finalizing = False
        self.deadline = float("inf")
        self.limit = None
        self.cutoff = None
        self.detached = False

    def connected(self):
        return len(self.peers) == 2 and all(
            p["pc"].connectionState == "connected" and
            all(t.readyState == "live" for t in p["tracks"].values())
            for p in self.peers.values())

    def capture_allowed(self):
        # All four relay pulls run here on the call loop. A failed check ends
        # this segment for every track, even if contact returns before a pulse.
        if self.finished or self.cutoff:
            return False
        now = time.monotonic()
        if now >= self.deadline:
            self.cutoff = "deadline"
        elif not self.connected() or any(now - p["seen"] >= LEASE_SECONDS for p in self.peers.values()):
            self.cutoff = "connection"
        elif not all(p["consent"] for p in self.peers.values()):
            self.cutoff = "permission"
        return self.cutoff is None

    def detach(self, reason):
        if self.detached:
            return
        self.detached = True
        self.finished = True
        self.cutoff = self.cutoff or reason
        for _, tracks in self.recorders:
            for track in tracks:
                track.stop()

    async def stop(self, reason):
        if not self.recorders:
            return
        self.detach(reason)
        self.finalizing = True
        self.limit = self.cutoff
        recorders, self.recorders = self.recorders, []
        failed = False
        try:
            if expired(self.folder):
                raise OSError("Expired capture")
            (self.folder / "stopped").touch()
            (self.folder / "limit").write_text(self.cutoff, encoding="ascii")
        except (OSError, ValueError):
            self.limit = "storage"
            print("Recording cutoff metadata unavailable", flush=True)
        for recorder, _ in recorders:
            try:
                await asyncio.wait_for(recorder.stop(), timeout=3)
            except Exception:
                failed = True
        try:
            if expired(self.folder):
                raise OSError("Expired capture")
            files = (self.folder / (role + ".mp4") for role in ROLES)
            if failed or not all(path.is_file() and path.stat().st_size > 0 for path in files):
                (self.folder / "failed").touch()
            else:
                (self.folder / "closed").touch()
                schedule(self.folder)
        except (OSError, ValueError):
            self.limit = "storage"
            print("Recording metadata unavailable", flush=True)
        finally:
            self.finalizing = False

    async def leave(self, role, reason="departure"):
        await self.stop(reason)
        peer = self.peers.pop(role, None)
        if peer:
            await peer["pc"].close()

    async def prune(self):
        now = time.monotonic()
        for role, peer in list(self.peers.items()):
            if now - peer["seen"] >= LEASE_SECONDS or peer["pc"].connectionState in ("failed", "closed"):
                await self.leave(role, "connection")

    async def join(self, role, data):
        if role in self.peers:
            raise web.HTTPConflict()
        pc = RTCPeerConnection(RTCConfiguration(iceServers=[]))
        tracks = {}
        peer = dict(pc=pc, tracks=tracks, token=data["connection"], seen=time.monotonic(), consent=False)
        self.peers[role] = peer
        try:
            await pc.setRemoteDescription(RTCSessionDescription(sdp=data["offer"], type="offer"))
            for receiver in pc.getReceivers():
                tracks[receiver.track.kind] = receiver.track
            if set(tracks) != {"audio", "video"} or len(pc.getReceivers()) != 2:
                raise ValueError()
            for kind in tracks:
                pc.addTrack(Forward(self, "interviewer" if role == "candidate" else "candidate", kind))
            await pc.setLocalDescription(await pc.createAnswer())
            return {"answer": pc.localDescription.sdp}
        except Exception:
            await self.leave(role)
            raise web.HTTPBadRequest()

    async def update(self, role, data):
        remaining = data["endsAtMs"] / 1000 - time.time()
        self.deadline = min(self.deadline, time.monotonic() + min(remaining, 3600))
        if time.monotonic() >= self.deadline:
            await self.stop("deadline")
            raise web.HTTPGone()
        # Do not let a delayed heartbeat revive a lease between sweeps.
        await self.prune()
        if data["op"] == "join":
            return await self.join(role, data)
        peer = self.peers.get(role)
        if not peer or peer["token"] != data["connection"]:
            raise web.HTTPForbidden()
        if data["op"] == "leave":
            await self.leave(role)
            return {}
        peer.update(seen=time.monotonic(), consent=data["allowed"])
        connected = self.connected()
        if self.cutoff:
            await self.stop(self.cutoff)
        elif not connected:
            await self.stop("connection")
        elif not all(p["consent"] for p in self.peers.values()):
            await self.stop("permission")
        elif not self.finished and not self.recorders:
            if not storage_available(self.folder):
                self.finished = True
                self.limit = "storage"
                return dict(connected=True, recording=False, finished=True, limit=self.limit)
            try:
                self.folder.mkdir()
                (self.folder / "started").touch()
                feeds = {
                    name: [self.relay.subscribe(t, buffered=False) for t in peer["tracks"].values()]
                    for name, peer in self.peers.items()
                }
                recorder = RoomRecorder(self.folder, feeds, self.capture_allowed)
                self.recorders.append((recorder, [track for tracks in feeds.values() for track in tracks]))
                await recorder.start()
            except Exception:
                self.finished = True
                await self.stop("storage")
                raise web.HTTPServiceUnavailable()
        return dict(connected=connected, recording=bool(self.recorders), finished=self.finished, limit=self.limit)


def corrections(folder):
    path = folder / "corrections.json"
    return json.loads(path.read_text(encoding="utf8")) if path.exists() else {}


def revise(folder, role, data):
    # One loopback worker, no awaits between reading and replacing this file.
    lines = read_transcript(folder)["lines"]
    index = data.get("line")
    if not lines or type(index) is not int or not 0 <= index < len(lines):
        raise web.HTTPBadRequest()
    entries = corrections(folder)
    key = str(index)
    current = entries.get(key)
    if data["op"] == "suggest" and role == "candidate":
        if current or len(entries) >= 100:
            raise web.HTTPConflict()
        entries[key] = dict(wording=data["wording"], status="pending", requested=time.time())
    elif data["op"] == "review" and role == "interviewer":
        if not current or current["status"] != "pending":
            raise web.HTTPConflict()
        current.update(status="accepted" if data["approve"] else "declined", reviewed=time.time())
    else:
        raise web.HTTPForbidden()
    temp = folder / "review.tmp"
    temp.write_text(json.dumps(entries), encoding="utf8")
    temp.replace(folder / "corrections.json")


async def handle(request):
    if not secrets.compare_digest(request.headers.get("Authorization", ""), "Bearer " + TOKEN):
        raise web.HTTPForbidden()
    data = await request.json()
    key, role = data["key"], data["role"]
    if not re.fullmatch("[a-f0-9]{64}", key) or role not in ROLES:
        raise web.HTTPBadRequest()
    folder = STORE / key
    try:
        if expired(folder):
            raise web.HTTPGone()
    except (OSError, ValueError):
        raise web.HTTPServiceUnavailable() from None
    if data["op"] in ("suggest", "review"):
        revise(folder, role, data)
    if data["op"] in ("read", "suggest", "review"):
        transcript = read_transcript(folder)
        started, stopped = folder / "started", folder / "stopped"
        limit = folder / "limit"
        room = rooms.get(key)
        finalizing = room is not None and room.finalizing
        return web.json_response(dict(
            limit=limit.read_text(encoding="ascii") if limit.is_file() else None,
            corrections=corrections(folder), role=role,
            start=started.stat().st_mtime if started.exists() else None,
            stop=stopped.stat().st_mtime if stopped.exists() else None,
            finalizing=finalizing,
            interrupted=folder.exists() and (room is None or room.finished) and not finalizing and not (folder / "closed").exists(),
            closed=(folder / "closed").exists(),
            failed=transcript["lines"] is None and (folder / "failed").exists(),
            lines=transcript["lines"], coverage=transcript["coverage"]))
    if data["op"] in ROLES:
        if not (folder / "closed").exists():
            raise web.HTTPNotFound()
        return web.FileResponse(folder / (data["op"] + ".mp4"))
    room = rooms.get(key)
    if room is None:
        if data["op"] != "join":
            raise web.HTTPNotFound()
        if len(rooms) >= MAX_ROOMS:
            raise web.HTTPServiceUnavailable()
        room = rooms[key] = Room(folder)
    async with room.lock:
        if rooms.get(key) is not room:
            raise web.HTTPConflict()
        return web.json_response(await room.update(role, data))


async def check_room(key, room):
    async with room.lock:
        if rooms.get(key) is not room:
            return
        if time.monotonic() >= room.deadline:
            await room.stop("deadline")
            for role in list(room.peers):
                await room.leave(role, "deadline")
        else:
            await room.prune()
            if room.cutoff:
                await room.stop(room.cutoff)
            elif room.recorders and not storage_available(room.folder):
                await room.stop("storage")
        if not room.peers:
            rooms.pop(key, None)


async def sweep():
    pending = {}

    def finished(room, task):
        pending.pop(room, None)
        if not task.cancelled() and task.exception() is not None:
            print("Room timer failed, retrying", flush=True)

    try:
        while True:
            await asyncio.sleep(1)
            for key, room in list(rooms.items()):
                if room in pending or room.lock.locked():
                    continue
                task = pending[room] = asyncio.create_task(check_room(key, room))
                task.add_done_callback(lambda done, current=room: finished(current, done))
    finally:
        await asyncio.gather(*pending.values(), return_exceptions=True)


async def shutdown_room(room):
    async with room.lock:
        await room.stop("shutdown")
        for role in list(room.peers):
            await room.leave(role, "shutdown")


async def housekeeping():
    while True:
        try:
            due, pending = await asyncio.to_thread(scan, STORE)
        except (OSError, ValueError):
            # Keep the lease timer independent of inaccessible storage.
            await asyncio.sleep(1)
            continue
        for folder in pending:
            schedule(folder)
        for folder in due:
            if folder.name in rooms:
                continue
            with suppress(OSError, ValueError):
                await asyncio.to_thread(remove_expired, folder)
                scheduled.discard(folder)
        await asyncio.sleep(1)


async def lifetime(app):
    checked_directory(ROOT)
    STORE.mkdir(exist_ok=True)
    check_store(STORE)
    (ROOT / "media-token").write_text(TOKEN, encoding="ascii")
    tasks = [asyncio.create_task(sweep()), asyncio.create_task(housekeeping())]
    try:
        yield
    finally:
        for task in tasks:
            task.cancel()
        # Stop all frame delivery before waiting on any room lock or encoder.
        for room in rooms.values():
            room.detach("shutdown")
        await asyncio.gather(*tasks, *(shutdown_room(room) for room in list(rooms.values())),
                             return_exceptions=True)
        rooms.clear()
        for job in jobs:
            job.cancel()
        await asyncio.gather(*jobs, return_exceptions=True)
        scheduled.clear()


app = web.Application(client_max_size=131072)
app.router.add_post("/", handle)
app.cleanup_ctx.append(lifetime)
web.run_app(app, host="127.0.0.1", port=8789, access_log=None)
