# ADR 0057 · Explain interrupted interview recordings

Accepted for local synthetic use on 2026-12-14 (Asia/Calcutta).

Capture is limited to a single segment under ADRs 0040 and 0046. A missed renewal previously looked like an ordinary end. The timestamp reflected encoder finalization, which can lag the moment subscriptions stop. A delayed renewal could also arrive after the lease but before the next sweep.

Stop both subscriptions before flushing the encoders. Persist the cutoff at detachment and a worker-observed reason. Distinguish loss of contact, client departure, unavailable consent, scheduled cutoff and storage pressure. Never attribute intent or identify who withdrew. A late renewal cannot revive a stale peer. Keep unfinalized files private and preserve already finalized media for participant review until expiry.

Show elapsed capture time and both UTC boundaries. Distinguish the remaining scheduled interval from actual lost speech. A clock window cannot prove continuous frames or an exact amount of missing content. Older recordings can lack a reason. Rejoining allows conversation only. Restarting capture or merging segments would need a new consent and transcript timing design.
