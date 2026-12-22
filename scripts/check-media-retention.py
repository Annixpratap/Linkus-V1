"""Standard-library synthetic checks. Never inspect the demo media store."""
import os
import stat
from pathlib import Path
import tempfile
import time
import unittest
from unittest.mock import Mock, patch

from media_retention import linked, preview
from media_storage import capture_state, remove_expired, scan


class MediaRetention(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.store = Path(temp.name) / "store"
        self.now = 1800000000

    def capture(self, key, age, *files):
        folder = self.store / (key * 64)
        folder.mkdir(parents=True)
        if age is not None:
            marker = folder / "started"
            marker.touch()
            os.utime(marker, (self.now - age, self.now - age))
        for name in files:
            (folder / name).write_bytes(b"synthetic")
        return folder

    def test_counts_only_and_exact_cutoff(self):
        self.assertFalse(any(preview(self.store, self.now).values()))
        self.assertFalse(self.store.exists())
        self.capture("a", 86400, "closed", "candidate.mp4", "interviewer.mp4", "corrections.json")
        self.capture("b", 86399, "stopped", "candidate.mp4")
        self.capture("c", 86401, "candidate.mp4", "unknown")
        self.capture("d", 15, "failed")
        self.capture("e", 5, "closed", "candidate.mp4").joinpath("interviewer.mp4").touch()
        self.capture("f", 4, "candidate.mp4")
        self.capture("1", 4, "closed", "failed", "candidate.mp4", "interviewer.mp4")
        (self.store / "ignored").mkdir()
        self.capture("2", 4).joinpath("nested").mkdir()
        def snapshot():
            return {p: (p.stat().st_size, p.stat().st_mtime_ns) for p in self.store.rglob("*")}
        before = snapshot()
        with patch("builtins.open", side_effect=AssertionError), patch("io.open", side_effect=AssertionError):
            counts = preview(self.store, self.now)
        self.assertEqual(counts, dict(finalized=2, incomplete=3, stoppedUnfinalized=1,
                                     openOrInterrupted=1, expiredFolders=2, expiredFiles=8,
                                     missingStart=0, unexpectedFiles=1, skippedEntries=2))
        self.assertEqual(before, snapshot())

    def test_legacy_clock_and_unavailable_folders(self):
        folder = self.capture("a", None, "candidate.mp4")
        clock = folder.stat().st_ctime
        self.assertEqual(preview(self.store, clock + 86399)["expiredFolders"], 0)
        counts = preview(self.store, clock + 86401)
        self.assertEqual(counts["expiredFolders"], 1)
        self.assertEqual(counts["missingStart"], 1)
        with patch("media_retention.inspect_capture", side_effect=PermissionError):
            self.assertEqual(preview(self.store, clock)["skippedEntries"], 1)

    def test_reject_linked_store_and_skip_linked_capture(self):
        self.assertTrue(linked(Mock(st_mode=stat.S_IFLNK)))
        self.assertTrue(linked(Mock(st_mode=stat.S_IFDIR, st_file_attributes=stat.FILE_ATTRIBUTE_REPARSE_POINT)))
        self.capture("a", 86401, "candidate.mp4")
        with patch("media_retention.linked", return_value=True):
            with self.assertRaises(ValueError):
                preview(self.store, self.now)
        with patch("media_retention.linked", side_effect=[False, False, True]):
            counts = preview(self.store, self.now)
            self.assertEqual(counts["skippedEntries"], 1)
            self.assertEqual(counts["expiredFolders"], 0)

    def test_discovery_recovers_and_rechecks_before_removal(self):
        self.now = int(time.time())
        stale = self.capture("a", 86401, "closed", "candidate.mp4")
        ready = self.capture("b", 1, "closed")
        blocked = self.capture("c", 1, "closed")
        preserved = self.capture("d", 86401, "unknown", "candidate.mp4")
        self.capture("e", 1, "closed", "transcript.json")
        (self.store / "outside").mkdir()
        (self.store / "outside" / "closed").touch()

        def unavailable(folder):
            if folder == blocked:
                raise PermissionError()
            return capture_state(folder)

        with patch("media_storage.capture_state", side_effect=unavailable):
            due, pending = scan(self.store)
            self.assertCountEqual(due, [stale, preserved])
            self.assertEqual(pending, [ready])
        self.assertCountEqual(scan(self.store)[1], [ready, blocked])
        (stale / "started").touch()
        remove_expired(stale)
        self.assertTrue((stale / "candidate.mp4").exists())
        remove_expired(preserved)
        self.assertCountEqual([p.name for p in preserved.iterdir()], ["unknown", "started"])
        self.assertTrue(capture_state(preserved)[0])

    def test_legacy_partial_cleanup_remains_expired(self):
        folder = self.capture("a", None, "closed", "candidate.mp4", "interviewer.mp4")
        original = folder.stat().st_ctime
        unlink = Path.unlink

        def busy(path, *args, **kwargs):
            if path.name == "candidate.mp4":
                raise PermissionError()
            return unlink(path, *args, **kwargs)

        with patch("media_storage.time.time", return_value=original + 86401):
            with patch.object(Path, "unlink", busy):
                remove_expired(folder)
            self.assertTrue((folder / "candidate.mp4").exists())
            self.assertAlmostEqual((folder / "started").stat().st_mtime, original, places=4)
            self.assertTrue(capture_state(folder)[0])
            self.assertEqual(preview(self.store, original + 86401)["expiredFolders"], 1)
            remove_expired(folder)
            self.assertFalse(folder.exists())

    @unittest.skipIf(os.name == "nt", "Windows symlink creation may require elevation")
    def test_real_links_are_not_followed(self):
        self.now = int(time.time())
        target = self.capture("a", 86401, "candidate.mp4")
        (self.store / ("b" * 64)).symlink_to(target, target_is_directory=True)
        self.capture("c", 86401).joinpath("closed").symlink_to(target / "started")
        counts = preview(self.store, self.now)
        self.assertEqual(counts["skippedEntries"], 2)
        self.assertEqual(counts["expiredFolders"], 1)
        self.assertEqual(scan(self.store), ([target], []))
        for key in ("b", "c"):
            with self.assertRaises(ValueError):
                remove_expired(self.store / (key * 64))
        self.assertTrue((target / "candidate.mp4").exists())
        pending = self.capture("d", 1, "closed")
        (self.store / ("e" * 64)).symlink_to(pending, target_is_directory=True)
        self.assertEqual(scan(self.store)[1], [pending])


if __name__ == "__main__":
    unittest.main()
