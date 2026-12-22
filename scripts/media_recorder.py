"""Run each room's audio and video encoders off the WebRTC event loop."""
import asyncio
from concurrent.futures import Future, ThreadPoolExecutor

from aiortc.contrib.media import MediaRecorder
from aiortc.mediastreams import MediaStreamError


MAX_ROOMS = 16
encoders = ThreadPoolExecutor(max_workers=MAX_ROOMS, thread_name_prefix="recording")


class RecordingTrack:
    """One outstanding pull per track. Only the call loop touches relay state."""

    def __init__(self, track, allowed):
        self.kind = track.kind
        self.track = track
        self.allowed = allowed
        self.loop = asyncio.get_running_loop()

    async def pull(self):
        if not self.allowed():
            raise MediaStreamError
        frame = await self.track.recv()
        if not self.allowed():
            raise MediaStreamError
        return frame

    async def recv(self):
        pending = asyncio.run_coroutine_threadsafe(self.pull(), self.loop)
        return await asyncio.wrap_future(pending)


class RoomRecorder:
    def __init__(self, folder, feeds, allowed):
        self.folder = folder
        self.feeds = {
            role: [RecordingTrack(track, allowed) for track in tracks]
            for role, tracks in feeds.items()
        }
        self.halt = Future()
        self.ready = Future()
        self.task = None

    async def encode(self):
        sinks = []
        try:
            for role, tracks in self.feeds.items():
                if self.halt.done():
                    return
                sink = MediaRecorder(str(self.folder / (role + ".mp4")))
                sinks.append(sink)
                for track in tracks:
                    sink.addTrack(track)
                await sink.start()
            self.ready.set_result(None)
            await asyncio.wrap_future(self.halt)
        except Exception as error:
            if not self.ready.done():
                self.ready.set_exception(error)
            raise
        finally:
            results = await asyncio.gather(*(sink.stop() for sink in sinks), return_exceptions=True)
            if any(isinstance(result, BaseException) for result in results):
                raise OSError("Encoder finalization failed")

    def run(self):
        asyncio.run(self.encode())

    async def start(self):
        self.task = asyncio.get_running_loop().run_in_executor(encoders, self.run)
        await asyncio.wait_for(asyncio.wrap_future(self.ready), timeout=3)

    async def stop(self):
        if not self.halt.done():
            self.halt.set_result(None)
        if self.task is not None:
            await self.task
