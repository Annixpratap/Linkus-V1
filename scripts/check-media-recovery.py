"""Exercise local worker recovery with an isolated folder and synthetic transcription."""
import asyncio
import importlib.util
import json
import os
import sys
import tempfile
import threading
from pathlib import Path
from unittest.mock import AsyncMock, Mock, patch
import wave
from media_retention import preview

sys.path.insert(0, str(Path(".local/media-python").resolve()))
from aiohttp import web

spec = importlib.util.spec_from_file_location("worker", "scripts/interview-media.py")
worker = importlib.util.module_from_spec(spec)
with patch.object(web, "run_app"):
    spec.loader.exec_module(worker)
from media_recorder import RecordingTrack


class Query:
    headers = {"Authorization": "Bearer " + worker.TOKEN}

    def __init__(self, key="1" * 64, op="read"):
        self.key, self.op = key, op

    async def json(self):
        return dict(key=self.key, role="candidate", op=self.op)


async def check_lease(root):
    key = "2" * 64
    folder = root / key
    room = worker.rooms[key] = worker.Room(folder)
    folder.mkdir()
    (folder / "started").touch()
    for role in worker.ROLES:
        (folder / (role + ".mp4")).write_bytes(b"fixture")
    pc = Mock(connectionState="connected", close=AsyncMock())
    room.peers["candidate"] = dict(pc=pc, token="test", tracks={}, consent=True,
                                   seen=worker.time.monotonic() - worker.LEASE_SECONDS - 1)
    track = Mock()
    cutoff = None

    async def flush():
        nonlocal cutoff
        track.stop.assert_called_once()
        report = json.loads((await worker.handle(Query(key))).text)
        cutoff = report["stop"]
        assert cutoff >= report["start"] and report["finalizing"]
        assert not report["interrupted"] and not report["closed"]
        try:
            await worker.handle(Query(key, "candidate"))
        except web.HTTPNotFound:
            return
        raise AssertionError("Read unfinalized media")

    recorder = AsyncMock()
    recorder.stop.side_effect = flush
    room.recorders = [(recorder, [track])]
    pulse = dict(op="pulse", connection="test", allowed=True, endsAtMs=(worker.time.time() + 60) * 1000)
    with patch.object(worker, "process", new_callable=AsyncMock) as process:
        try:
            await room.update("candidate", pulse)
        except web.HTTPForbidden:
            pass
        else:
            raise AssertionError("Late heartbeat revived recording")
        await asyncio.sleep(0)
        process.assert_awaited_once_with(folder)
    pc.close.assert_awaited_once()
    assert room.finished and not room.peers and not room.recorders
    del worker.rooms[key]
    report = json.loads((await worker.handle(Query(key))).text)
    assert report["closed"] and report["limit"] == "connection" and report["stop"] == cutoff
    assert not report["interrupted"] and not report["finalizing"]
    restored = worker.Room(folder)
    for role in worker.ROLES:
        restored.peers[role] = dict(pc=pc, tracks={}, token="test", consent=True, seen=worker.time.monotonic())
    result = await restored.update("candidate", pulse)
    assert result["connected"] and result["finished"] and not result["recording"]
    (folder / "transcript.json").write_text("[]")


async def check_coverage(root):
    folder = root / ("3" * 64)
    folder.mkdir()
    (folder / "closed").touch()
    calls = []

    def windows(path):
        calls.append(path.stem)
        yield 0, path.stem
        if path.stem == "candidate":
            raise ValueError("Synthetic decode failure after first window")

    model = Mock()
    model.transcribe.side_effect = lambda audio, **_: ([Mock(start=1, text=audio)], None)
    with patch.dict(sys.modules, {"faster_whisper": Mock()}), patch.object(worker, "model", model), \
            patch.object(worker, "audio_windows", windows):
        await worker.process(folder)
        assert calls == ["candidate", "interviewer", "candidate"]
        report = json.loads((await worker.handle(Query(folder.name))).text)
        assert report["coverage"] == dict(candidate="failed", interviewer="text")
        assert report["lines"] == [dict(seconds=1, text="interviewer", speaker="interviewer")]
        worker.revise(folder, "candidate", dict(op="suggest", line=0, wording="synthetic"))
        assert worker.corrections(folder)["0"]["status"] == "pending"
        model.transcribe.side_effect = lambda *args, **kwargs: ([], None)
        empty = root / ("4" * 64)
        empty.mkdir()
        (empty / "closed").touch()
        await worker.process(empty)
        assert worker.read_transcript(empty) == dict(lines=[], coverage=dict(candidate="failed", interviewer="empty"))
        legacy = root / ("5" * 64)
        legacy.mkdir()
        (legacy / "closed").touch()
        (legacy / "transcript.json").write_text(json.dumps(report["lines"]))
        worker.revise(legacy, "candidate", dict(op="suggest", line=0, wording="legacy suggestion"))
        worker.revise(legacy, "interviewer", dict(op="review", line=0, approve=True))
        old = json.loads((await worker.handle(Query(legacy.name))).text)
        assert old["coverage"] is None and old["lines"] == report["lines"]
        assert old["corrections"]["0"]["status"] == "accepted"
        both = root / ("6" * 64)
        both.mkdir()
        (both / "closed").touch()
        model.transcribe.side_effect = ValueError("Synthetic failure")
        await worker.process(both)
        failed = json.loads((await worker.handle(Query(both.name))).text)
        assert failed["failed"] and failed["lines"] is None and failed["coverage"] is None


async def check_housekeeping(root):
    worker.ROOT = root
    worker.STORE = root / "interview-media"
    worker.STORE.mkdir()
    pending = worker.STORE / ("a" * 64)
    pending.mkdir()
    (pending / "closed").touch()
    (pending / "started").touch()
    blocked, release = threading.Event(), threading.Event()
    original = worker.scan
    attempts = 0

    def failing_scan(store):
        nonlocal attempts
        attempts += 1
        if attempts == 1:
            blocked.set()
            release.wait(8)
            raise PermissionError()
        return original(store)

    with patch.object(worker, "scan", failing_scan), patch.object(worker, "process", new_callable=AsyncMock) as process:
        ctx = worker.lifetime(None)
        await ctx.__anext__()
        try:
            assert await asyncio.to_thread(blocked.wait, 2)
            for key, end in [("b", True), ("c", False)]:
                room = worker.Room(worker.STORE / (key * 64))
                worker.rooms[room.folder.name] = room
                room.deadline = 0 if end else float("inf")
                room.peers["candidate"] = dict(pc=Mock(connectionState="connected", close=AsyncMock()), seen=0)
                room.stop = AsyncMock()
                if end:
                    deadline = room
                else:
                    disconnected = room
            for _ in range(30):
                if not worker.rooms:
                    break
                await asyncio.sleep(.1)
            assert not worker.rooms and attempts == 1
            deadline.stop.assert_any_await("deadline")
            disconnected.stop.assert_awaited_once_with("connection")
            release.set()
            for _ in range(50):
                if attempts >= 3:
                    break
                await asyncio.sleep(.1)
            assert attempts >= 3
            process.assert_awaited_once_with(pending)
            for problem in (ValueError(), PermissionError()):
                with patch.object(worker, "capture_state", side_effect=problem):
                    try:
                        await worker.handle(Query(pending.name, "candidate"))
                    except web.HTTPServiceUnavailable:
                        continue
                    raise AssertionError("Unverified recording returned")
        finally:
            release.set()
            await ctx.aclose()


async def check_inflight(root):
    for reason in ("deadline", "permission", "connection"):
        room = worker.Room(root / reason)
        for role in worker.ROLES:
            room.peers[role] = dict(pc=Mock(connectionState="connected"), tracks={},
                                    consent=True, seen=worker.time.monotonic())
        requested = asyncio.Event()
        arriving = asyncio.Event()

        async def frame():
            requested.set()
            await arriving.wait()
            return "late frame"

        source = Mock(kind="audio", recv=AsyncMock(side_effect=frame))
        track = RecordingTrack(source, room.capture_allowed)
        task = asyncio.create_task(asyncio.to_thread(lambda: asyncio.run(track.recv())))
        await asyncio.wait_for(requested.wait(), timeout=2)
        peer = room.peers["candidate"]
        if reason == "deadline":
            room.deadline = 0
        elif reason == "permission":
            peer["consent"] = False
        else:
            peer["seen"] -= worker.LEASE_SECONDS + 1
        arriving.set()
        try:
            await asyncio.wait_for(task, timeout=2)
        except worker.MediaStreamError:
            pass
        else:
            raise AssertionError("Late frame crossed the cutoff")
        assert room.cutoff == reason
        peer.update(consent=True, seen=worker.time.monotonic())
        room.deadline = float("inf")
        assert not room.capture_allowed()


async def check_capacity_and_timeout(root):
    worker.ROOT = worker.STORE = root
    with patch.dict(worker.rooms, {str(i): Mock() for i in range(worker.MAX_ROOMS)}):
        try:
            await worker.handle(Query(op="join"))
        except web.HTTPServiceUnavailable:
            pass
        else:
            raise AssertionError("Excess room admitted")
        assert len(worker.rooms) == worker.MAX_ROOMS
    folder = root / ("a" * 64)
    room = worker.Room(folder)
    folder.mkdir()
    (folder / "started").touch()
    for role in worker.ROLES:
        (folder / (role + ".mp4")).write_bytes(b"unfinalized")
    recorder = AsyncMock()
    recorder.stop.side_effect = asyncio.Event().wait
    track = Mock()
    room.recorders = [(recorder, [track])]
    await asyncio.wait_for(room.stop("deadline"), timeout=5)
    track.stop.assert_called_once()
    report = json.loads((await worker.handle(Query(folder.name))).text)
    assert report["failed"] and not report["closed"] and not report["finalizing"]
    for role in worker.ROLES:
        try:
            await worker.handle(Query(folder.name, role))
        except web.HTTPNotFound:
            continue
        raise AssertionError("Timed-out segment available for playback")


async def check_concurrent(root, mode):
    worker.ROOT = root
    worker.STORE = root / "interview-media"
    stalled, release = threading.Event(), threading.Event()
    stops = []

    class Sink:
        def __init__(self, path):
            self.path = Path(path)

        def addTrack(self, track):
            pass

        async def start(self):
            self.path.write_bytes(b"fixture")

        async def stop(self):
            stops.append(self.path)
            if mode != "lock" and self.path.parent.name == "a" * 64 and self.path.name == "candidate.mp4":
                # Model aiortc's synchronous native flush, with no yield to its event loop.
                stalled.set()
                release.wait(5)

    with patch("media_recorder.MediaRecorder", Sink), patch.object(worker, "process", new_callable=AsyncMock):
        ctx = worker.lifetime(None)
        await ctx.__anext__()
        subscriptions = []
        for key in ("a" * 64, "b" * 64):
            room = worker.rooms[key] = worker.Room(worker.STORE / key)
            room.folder.mkdir()
            (room.folder / "started").touch()
            feeds = {}
            for role in worker.ROLES:
                pc = Mock(connectionState="connected", close=AsyncMock())
                room.peers[role] = dict(pc=pc, tracks={}, consent=True, seen=worker.time.monotonic())
                feeds[role] = [Mock(kind=kind) for kind in ("audio", "video")]
            tracks = sum(feeds.values(), [])
            subscriptions.extend(tracks)
            recorder = worker.RoomRecorder(room.folder, feeds, room.capture_allowed)
            room.recorders = [(recorder, tracks)]
            await recorder.start()
        first, second = worker.rooms.values()
        start = worker.time.monotonic()
        closing = None
        holding_second = False
        try:
            if mode == "shutdown":
                await second.lock.acquire()
                holding_second = True
                closing = asyncio.create_task(ctx.aclose())
            else:
                if mode == "lock":
                    await first.lock.acquire()
                first.deadline = 0
                second.deadline = start + (1.3 if mode == "flush" else 0)
            if mode != "lock":
                assert await asyncio.to_thread(stalled.wait, 2.5)
            if mode == "shutdown":
                assert all(track.stop.call_count == 1 for track in subscriptions)
                second.lock.release()
                holding_second = False
            for _ in range(55):
                if (second.folder / "closed").exists():
                    break
                await asyncio.sleep(.04)
            assert (second.folder / "closed").exists()
            assert second.limit == ("shutdown" if closing else "deadline")
            if mode == "lock":
                assert first.lock.locked() and first.recorders
            else:
                assert first.finalizing and not (first.folder / "closed").exists()
                assert all(track.stop.call_count == 1 for track in subscriptions)
            print(mode, "independent cutoff after", round(worker.time.monotonic() - start, 2), "seconds")
        finally:
            release.set()
            if holding_second:
                second.lock.release()
            if mode == "lock":
                first.lock.release()
            if closing:
                await closing
            else:
                await ctx.aclose()
        assert len(stops) == len(set(stops)) == 4
        assert all(track.stop.call_count == 1 for track in subscriptions)
        assert not worker.rooms and not worker.jobs


async def check():
    with tempfile.TemporaryDirectory(dir=".local") as temp:
        await check_inflight(Path(temp))
        await check_capacity_and_timeout(Path(temp))
    for mode in ("lock", "flush", "shutdown"):
        with tempfile.TemporaryDirectory(dir=".local") as temp:
            await check_concurrent(Path(temp), mode)
    with tempfile.TemporaryDirectory(dir=".local") as temp:
        await check_housekeeping(Path(temp))
    with tempfile.TemporaryDirectory(dir=".local") as temp:
        worker.ROOT = worker.STORE = Path(temp)
        await check_lease(worker.STORE)
        await check_coverage(worker.STORE)
        audio = worker.STORE / "fixture.wav"
        with wave.open(str(audio), "wb") as output:
            output.setparams((1, 2, 16000, 0, "NONE", "NONE"))
            output.writeframes(bytes(61 * 16000 * 2))
        assert [(offset, len(chunk)) for offset, chunk in worker.audio_windows(audio)] == [
            (0, 960000), (60, 16000)]
        recorder, track = AsyncMock(), Mock()
        room = worker.Room(worker.STORE / "unavailable")
        room.recorders = [(recorder, [track])]
        await room.stop("storage")
        track.stop.assert_called_once()
        recorder.stop.assert_awaited_once()
        assert not room.recorders and room.finished
        try:
            await room.update("candidate", dict(op="join", endsAtMs=0))
        except web.HTTPGone:
            pass
        else:
            raise AssertionError("Expired session joined")
        folder = worker.STORE / ("1" * 64)
        folder.mkdir()
        (folder / "started").touch()
        (folder / "candidate.mp4").touch()
        with patch.object(worker, "MAX_CAPTURE_BYTES", 0):
            assert not worker.storage_available(folder)
        report = json.loads((await worker.handle(Query())).text)
        assert report["interrupted"] and not report["closed"] and not report["lines"]
        (folder / "closed").touch()
        lines = [{"text": "synthetic", "speaker": "candidate", "seconds": 1}]
        worker.transcribe = lambda _, completed: completed.update(candidate=lines, interviewer=[])
        ctx = worker.lifetime(None)
        await ctx.__anext__()
        try:
            for _ in range(30):
                report = json.loads((await worker.handle(Query())).text)
                if report["lines"]:
                    break
                await asyncio.sleep(.1)
            assert report["lines"] == lines and not report["interrupted"]
            worker.revise(folder, "candidate", dict(op="suggest", line=0, wording="synthetic correction"))
            try:
                worker.revise(folder, "candidate", dict(op="review", line=0, approve=True))
            except web.HTTPForbidden:
                pass
            else:
                raise AssertionError("Candidate approved own wording")
            # Age just this capture. Recent review changes must not delay expiry.
            old = worker.time.time() - 86401
            os.utime(folder / "started", (old, old))
            assert preview(worker.STORE, worker.time.time())["expiredFolders"] == 1
            try:
                await worker.handle(Query())
            except web.HTTPGone:
                pass
            else:
                raise AssertionError("Expired capture returned")
            for _ in range(30):
                if not folder.exists():
                    break
                await asyncio.sleep(.1)
            assert not folder.exists()
            assert preview(worker.STORE, worker.time.time())["expiredFolders"] == 0
        finally:
            await ctx.aclose()
        print("Blocked scan, deadline, lease, recovery, rejoin, per-speaker text, restart, review and expiry passed")


if __name__ == "__main__":
    asyncio.run(check())
