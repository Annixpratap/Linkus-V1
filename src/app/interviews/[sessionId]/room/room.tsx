"use client";
import { useState, useRef, useEffect } from "react";
import { saveRecordingPreference } from "../recording/actions";
const stopReasons = {
  storage: "Recording stopped at the local storage limit.",
  deadline: "Recording ended at the scheduled cutoff.",
  connection: "Recording stopped when Linkus lost contact with a participant.",
  departure: "Recording stopped when a participant disconnected.",
  permission: "Recording stopped because permission was no longer available.",
  shutdown: "Recording stopped when the local media service shut down.",
};

function elapsed(seconds: number) {
  const whole = Math.max(0, Math.floor(seconds));
  return `${Math.floor(whole / 60)}m ${whole % 60}s`;
}

type Report = {
  limit: keyof typeof stopReasons | null;
  finalizing?: boolean;
  coverage?: Record<
    "candidate" | "interviewer",
    "text" | "empty" | "failed"
  > | null;
  role: "candidate" | "interviewer";
  corrections: Record<
    string,
    { wording: string; status: "pending" | "accepted" | "declined" }
  >;
  start: number | null;
  stop: number | null;
  interrupted: boolean;
  closed: boolean;
  failed: boolean;
  lines: { seconds: number; speaker: string; text: string }[] | null;
};
export default function Room({
  id,
  canJoin,
  endsAtMs,
}: {
  id: string;
  canJoin: boolean;
  endsAtMs: number;
}) {
  const url = "/api/interviews/" + encodeURIComponent(id) + "/media";
  const [saving, setSaving] = useState(false);
  const [reviewError, setReviewError] = useState("");
  async function revise(line: number, change: string | boolean) {
    setSaving(true);
    setReviewError("");
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          typeof change === "string"
            ? { op: "suggest", line, wording: change }
            : { op: "review", line, approve: change },
        ),
        signal: AbortSignal.timeout(10000),
      });
      if (!response.ok) throw Error();
      setReport(await response.json());
    } catch {
      setReviewError(
        "Could not save this change. Check the latest review and try again.",
      );
    } finally {
      setSaving(false);
    }
  }
  const local = useRef<HTMLVideoElement>(null),
    remote = useRef<HTMLVideoElement>(null);
  const cleanup = useRef<(() => void) | null>(null);
  const [busy, setBusy] = useState(false),
    [status, setStatus] = useState("Offline"),
    [report, setReport] = useState<Report | null>(null),
    [muted, setMuted] = useState(false);
  useEffect(() => {
    let open = true;
    const refresh = async () => {
      try {
        const r = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ op: "read" }),
        });
        if (!r.ok) throw Error();
        const value = await r.json();
        if (open) setReport(value);
      } catch {
        if (open) setReport(null);
      }
    };
    void refresh();
    const interval = setInterval(refresh, 4000);
    const leave = () => cleanup.current?.();
    window.addEventListener("pagehide", leave);
    return () => {
      open = false;
      clearInterval(interval);
      leave();
      window.removeEventListener("pagehide", leave);
    };
  }, [url]);
  async function join() {
    if (cleanup.current) return;
    const connection = crypto.randomUUID();
    const send = async (op: string, offer?: string) => {
      const r = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ op, connection, offer }),
        keepalive: op === "leave",
        signal: AbortSignal.timeout(7000),
      });
      if (!r.ok) throw Error();
      return r.json();
    };
    let stream: MediaStream | undefined,
      pc: RTCPeerConnection | undefined,
      timer: number | undefined,
      closed = false;
    const leave = () => {
      if (closed) return;
      closed = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
      pc?.close();
      void send("leave").catch(() => {});
      cleanup.current = null;
      setBusy(false);
      setMuted(false);
      setStatus("Disconnected");
    };
    cleanup.current = leave;
    setBusy(true);
    setStatus("Connecting…");
    const fail = (lostContact = false) => {
      if (!closed) {
        leave();
        setStatus(
          lostContact
            ? "Connection lost. Check your network, then rejoin the room."
            : "Connection failed. Check device permissions and room availability, then try again.",
        );
      }
    };
    async function pulse() {
      try {
        const data = await send("pulse");
        if (closed) return;
        setStatus(
          data.recording
            ? "Recording audio and video"
            : data.connected
              ? data.limit === "storage"
                ? "Connected · Recording off because local storage is limited."
                : data.finished
                  ? "Connected · Capture has ended and will not restart."
                  : "Connected · Recording off"
              : data.finished
                ? "Waiting for the other participant · Recording has ended."
                : "Waiting for the other participant",
        );
        timer = window.setTimeout(pulse, 1200);
      } catch {
        fail(true);
      }
    }
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: { width: 640, height: 360, frameRate: 20 },
      });
      if (closed) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      local.current!.srcObject = stream;
      pc = new RTCPeerConnection({ iceServers: [] });
      const incoming = new MediaStream();
      remote.current!.srcObject = incoming;
      pc.ontrack = (e) => incoming.addTrack(e.track);
      pc.onconnectionstatechange = () => {
        if (pc?.connectionState === "failed") fail(true);
      };
      for (const track of stream.getTracks()) pc.addTrack(track, stream);
      await pc.setLocalDescription(await pc.createOffer());
      if (pc.iceGatheringState !== "complete")
        await new Promise<void>((resolve) => {
          const end = setTimeout(resolve, 2500);
          pc!.onicegatheringstatechange = () => {
            if (pc?.iceGatheringState === "complete") {
              clearTimeout(end);
              resolve();
            }
          };
        });
      if (closed) return;
      const reply = await send("join", pc.localDescription!.sdp);
      await pc.setRemoteDescription({ type: "answer", sdp: reply.answer });
      void pulse();
    } catch (e) {
      console.error("Room admission", e instanceof Error ? e.name : "error");
      fail();
    }
  }
  async function withdraw() {
    const form = new FormData();
    form.set("sessionId", id);
    form.set("decision", "decline");
    cleanup.current?.();
    try {
      const result = await saveRecordingPreference(
        { kind: "idle", message: "" },
        form,
      );
      setStatus(result.message);
    } catch {
      setStatus("Disconnected. Confirm your choice in recording preferences.");
    }
  }
  return (
    <>
      <p className="lead">
        Use synthetic devices only. When both participants agree, Linkus
        automatically records both video feeds with sound and prepares a private
        transcript. Local files expire after 24 hours. Recording stops at the
        scheduled end, at the local storage limit, or when either participant
        disconnects. Rejoining continues the call without recording.
      </p>
      <p>
        <a href={`/interviews/${id}/recording`}>Recording preferences</a>
      </p>
      {canJoin ? (
        <>
          <div className="room-streams">
            {["You", "Other participant"].map((name, i) => (
              <div key={name}>
                <video
                  aria-label={name}
                  autoPlay
                  playsInline
                  controls={i === 1}
                  muted={!i}
                  ref={i ? remote : local}
                />
                <p>{name}</p>
              </div>
            ))}
          </div>
          <p role="status" className="notice">
            {status}
          </p>
          <div className="row-start">
            {busy ? (
              <>
                <button onClick={() => cleanup.current?.()}>Leave room</button>
                <button
                  className="secondary"
                  onClick={() => {
                    const s = local.current?.srcObject as MediaStream | null;
                    if (s) {
                      s.getAudioTracks().forEach((t) => (t.enabled = muted));
                      setMuted(!muted);
                    }
                  }}
                >
                  {muted ? "Unmute" : "Mute"}
                </button>
                <button className="secondary" onClick={withdraw}>
                  Withdraw and leave
                </button>
              </>
            ) : (
              <button onClick={join}>Join with camera and microphone</button>
            )}
          </div>
        </>
      ) : (
        <p>
          Joining is available during the scheduled time once the interviewer
          starts the session.
        </p>
      )}
      <section className="divider">
        <h2>Recording and transcript</h2>
        {!report ? (
          <p>
            Checking local media service. If this persists, the service is
            unavailable.
          </p>
        ) : (
          <>
            {report.stop && (
              <div className="notice" aria-live="polite">
                <strong>
                  {report.limit
                    ? stopReasons[report.limit]
                    : "Recording ended."}
                </strong>
                {endsAtMs / 1000 - report.stop >= 1 && (
                  <p>
                    The scheduled window had{" "}
                    {elapsed(endsAtMs / 1000 - report.stop)} remaining. Later
                    conversation is outside this recording.
                  </p>
                )}
                {canJoin && (
                  <p>Rejoining the call will not restart recording.</p>
                )}
              </div>
            )}
            {report.start && (
              <p className="small muted tabular">
                Capture began {new Date(report.start * 1000).toUTCString()}.
                {report.stop && (
                  <>
                    {" "}
                    Stopped {new Date(report.stop * 1000).toUTCString()}.
                    Capture window {elapsed(report.stop - report.start)}.
                  </>
                )}{" "}
                Feed times are approximate. Connection gaps can leave out
                speech.
              </p>
            )}
            {report.closed && (
              <div className="room-streams">
                {["candidate", "interviewer"].map((role) => (
                  <div key={role}>
                    <h3>{role}</h3>
                    <video
                      aria-label={
                        role === "candidate"
                          ? "Candidate recording"
                          : "Interviewer recording"
                      }
                      controls
                      preload="metadata"
                      src={url + "?track=" + role}
                    />
                  </div>
                ))}
              </div>
            )}
            {report.finalizing ? (
              <p>Saving the recorded segment…</p>
            ) : report.interrupted ? (
              <p>
                Capture was interrupted. Incomplete files are unavailable for
                review.
              </p>
            ) : report.failed ? (
              <p>Processing failed. The record may be incomplete.</p>
            ) : report.lines ? (
              <>
                <p>
                  Automatic transcript · Check wording against the recordings.
                </p>
                {report.coverage &&
                  Object.entries(report.coverage).map(([role, state]) =>
                    state === "text" ? null : (
                      <p className="notice" key={role}>
                        {state === "failed"
                          ? `The ${role} audio could not be fully processed. This transcript omits that speaker. Check the recording.`
                          : `No words were detected in the ${role} audio. Check the recording for missed speech.`}
                      </p>
                    ),
                  )}
                {report.lines.length > 0 && (
                  <p className="small muted">
                    One suggestion per line, up to 100 per interview. Reviewed
                    wording stays alongside the original until the recording
                    expires. Scores stay unchanged.
                  </p>
                )}
                {reviewError && <p role="alert">{reviewError}</p>}
                {report.lines.length
                  ? report.lines.map((line, i) => {
                      const change = report.corrections[i];
                      return (
                        <div className="divider" key={i}>
                          <p>
                            <strong>
                              {line.seconds}s · {line.speaker}
                            </strong>{" "}
                            {line.text}
                          </p>
                          {change ? (
                            <>
                              <p>
                                <strong>Correction · {change.status}</strong>{" "}
                                {change.wording}
                              </p>
                              {change.status === "pending" &&
                                report.role === "interviewer" && (
                                  <div className="row">
                                    <button
                                      disabled={saving}
                                      onClick={() => revise(i, true)}
                                    >
                                      Accept wording
                                    </button>
                                    <button
                                      className="secondary"
                                      disabled={saving}
                                      onClick={() => revise(i, false)}
                                    >
                                      Keep original
                                    </button>
                                  </div>
                                )}
                            </>
                          ) : (
                            report.role === "candidate" && (
                              <details>
                                <summary>Suggest a correction</summary>
                                <form
                                  onSubmit={(event) => {
                                    event.preventDefault();
                                    void revise(
                                      i,
                                      String(
                                        new FormData(event.currentTarget).get(
                                          "wording",
                                        ),
                                      ),
                                    );
                                  }}
                                >
                                  <label>
                                    Proposed wording for line {i + 1}
                                    <textarea
                                      name="wording"
                                      required
                                      maxLength={600}
                                    />
                                  </label>
                                  <button disabled={saving}>
                                    Send for review
                                  </button>
                                </form>
                              </details>
                            )
                          )}
                        </div>
                      );
                    })
                  : !report.coverage && <p>No speech detected.</p>}
              </>
            ) : (
              <p>
                {report.closed
                  ? "Transcribing…"
                  : report.start
                    ? "Recording in progress."
                    : "No saved recording yet."}
              </p>
            )}
          </>
        )}
      </section>
      <a href="/workspace">Return to workspace</a>
    </>
  );
}
