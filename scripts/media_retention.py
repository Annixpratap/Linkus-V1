"""Read-only, host-wide counts for the local synthetic recording store."""
import json
import os
from pathlib import Path
import re
import stat
import sys
import time


def is_due(started, directory, now):
    # Only legacy captures without a start marker depend on directory metadata.
    start = started.st_mtime if started is not None else directory.st_ctime
    return now - start >= 24 * 60 * 60


def linked(info):
    return stat.S_ISLNK(info.st_mode) or bool(
        getattr(info, "st_file_attributes", 0) & stat.FILE_ATTRIBUTE_REPARSE_POINT
    )


def checked_directory(path):
    info = path.lstat()
    if linked(info) or not stat.S_ISDIR(info.st_mode):
        raise ValueError("Unsafe directory")
    return info


def capture_files(folder):
    markers = {}
    files = unexpected = 0
    with os.scandir(folder) as entries:
        for entry in entries:
            info = entry.stat(follow_symlinks=False)
            if linked(info) or not stat.S_ISREG(info.st_mode):
                raise ValueError("Unexpected file type")
            files += 1
            if entry.name in {
                "started", "stopped", "closed", "failed", "limit", "candidate.mp4",
                "interviewer.mp4", "draft.json", "transcript.json", "review.tmp", "corrections.json",
            }:
                markers[entry.name] = info
            else:
                unexpected += 1
    return markers, files, unexpected


def inspect_capture(folder, directory, now):
    markers, files, unexpected = capture_files(folder)
    due = is_due(markers.get("started"), directory, now)
    if "closed" in markers:
        complete = all(name in markers and markers[name].st_size > 0
                       for name in ("candidate.mp4", "interviewer.mp4"))
        state = "finalized" if complete else "incomplete"
    elif due or "failed" in markers:
        state = "incomplete"
    elif "stopped" in markers:
        state = "stoppedUnfinalized"
    else:
        state = "openOrInterrupted"
    return state, due, files, unexpected, "started" not in markers


def preview(store, now):
    counts = dict(finalized=0, incomplete=0, stoppedUnfinalized=0, openOrInterrupted=0,
                  expiredFolders=0, expiredFiles=0, missingStart=0, unexpectedFiles=0,
                  skippedEntries=0)
    for path in (store.parent, store):
        try:
            checked_directory(path)
        except FileNotFoundError:
            return counts
    with os.scandir(store) as entries:
        for entry in entries:
            try:
                info = entry.stat(follow_symlinks=False)
                if (not re.fullmatch("[a-f0-9]{64}", entry.name)
                        or linked(info) or not stat.S_ISDIR(info.st_mode)):
                    counts["skippedEntries"] += 1
                    continue
                state, due, files, unexpected, missing = inspect_capture(entry.path, info, now)
            except (OSError, ValueError):
                # A concurrent sweep may remove a folder. Never log its key.
                counts["skippedEntries"] += 1
                continue
            counts[state] += 1
            counts["missingStart"] += int(missing)
            counts["unexpectedFiles"] += unexpected
            if due:
                counts["expiredFolders"] += 1
                counts["expiredFiles"] += files
    return counts


if __name__ == "__main__":
    if os.environ.get("NODE_ENV") == "production":
        sys.exit("Media preview is for local development only.")
    try:
        store = Path(__file__).resolve().parents[1] / ".local" / "interview-media"
        print(json.dumps(preview(store, time.time()), indent=2))
    except (OSError, ValueError):
        sys.exit("Preview unavailable. Check local media storage access.")
