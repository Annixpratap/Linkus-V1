# ADR 0043 — Private mock interviews

Accepted for local use on 2026-12-12 (Asia/Calcutta). Persistence is superseded by [ADR 0074](0074-saved-private-practice.md) on 2026-12-14.

Offer one scenario per seeded track and three answers in browser state. The default offline coach uses lexical overlap to choose a follow-up about a missing concept. It cannot check correctness. An explicitly configured loopback chat model can supply validated feedback instead. A hosted provider would need approval for data transfer, retention and cost.

Use an atomic daily counter with 30 requests per candidate in UTC, including failed provider calls. No answer or generated text is persisted by Linkus. Bound input, output, inference tokens and time. No recruiter DTO, rating, arbitrary URL, tools, or identity data enters the practice exchange. Use synthetic examples only and inspect local inference server logs and retention before enabling it. Quality review with independent examples remains required.
