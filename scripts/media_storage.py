"""Local recording worker storage checks. The operator preview never imports this module."""
import os
import re
import tempfile
import time

from media_retention import capture_files, checked_directory, is_due


def check_store(store):
    checked_directory(store.parent)
    checked_directory(store)


def capture_state(folder):
    check_store(folder.parent)
    try:
        directory = checked_directory(folder)
    except FileNotFoundError:
        return False, {}
    markers, _, _ = capture_files(folder)
    return is_due(markers.get("started"), directory, time.time()), markers


def scan(store):
    """Return candidate work only. A failed scan never grants permission to read or remove."""
    due, pending = [], []
    check_store(store)
    for folder in store.iterdir():
        if not re.fullmatch("[a-f0-9]{64}", folder.name):
            continue
        try:
            expired, files = capture_state(folder)
        except (OSError, ValueError):
            continue
        if expired:
            due.append(folder)
        elif "closed" in files and "transcript.json" not in files:
            pending.append(folder)
    return due, pending


def remove_expired(folder):
    # Recheck after discovery. Never recurse, touch unknown files or remove the
    # age marker while any artifact remains.
    if not re.fullmatch("[a-f0-9]{64}", folder.name):
        return
    expired, files = capture_state(folder)
    if not expired:
        return
    if "started" not in files:
        # An unlink changes directory ctime on Unix. Pin the already-expired
        # fallback time first so a partial cleanup cannot reopen the bundle.
        directory = checked_directory(folder)
        if not is_due(None, directory, time.time()):
            return
        with tempfile.NamedTemporaryFile(dir=folder.parent, delete=False) as marker:
            pass
        try:
            os.utime(marker.name, ns=(directory.st_ctime_ns, directory.st_ctime_ns))
            # Atomic create without replacing a concurrently created marker.
            os.link(marker.name, folder / "started")
        finally:
            os.unlink(marker.name)
    for name in ("candidate.mp4", "interviewer.mp4", "transcript.json", "draft.json", "failed",
                 "closed", "corrections.json", "review.tmp", "stopped", "limit"):
        if name in files:
            try:
                (folder / name).unlink()
            except OSError:
                continue
    if all(p.name == "started" for p in folder.iterdir()):
        (folder / "started").unlink(missing_ok=True)
        folder.rmdir()
