# ADR 0053 · Separate practice observations from question history

Accepted for synthetic development on 2026-12-13 (Asia/Calcutta). Amends [ADR 0047](0047-local-semantic-practice.md).

The original eight retrieval examples passed while only 11 of 21 turns in longer conversations produced the expected guidance. Terms from earlier turns appeared in feedback for unrelated replies. Words such as “time” and “order” also counted as technical evidence.

Use earlier turns to avoid covering an idea twice. Base observations on the latest turn alone. A semantic result below the confidence or separation threshold receives neutral guidance. Keyword matching is reserved for the offline coach or an unavailable model. The smaller keyword lists can miss some valid descriptions. Correctness and scoring remain outside practice.

Normalize question punctuation, case and spacing before comparing the proposed follow-up with previous questions and the opening scenario. Replace a repeated provider question with an unused authored one locally without another provider call. This catches textual repetition only. Semantically equivalent rephrasings can still get through.

The server checks that each supplied question has a corresponding earlier answer and every turn meets the 10–780 character limit before consuming quota. Prior turns still come from the tab and have no authority over budgets or scores. No answer storage is introduced.

Run `npm.cmd run practice:check` with the local model installed. The 21 synthetic turns use one paraphrase per track followed by the same vague and unrelated replies. This is regression evidence only. Independent quality review across answer styles and languages is still pending.
