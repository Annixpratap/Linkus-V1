# ADR 0047 — Local semantic follow-ups

Accepted for local synthetic use on 2026-12-13 (Asia/Calcutta)

The owner wants useful interview practice before scoring. Exact words miss paraphrases. Add an opt-in CPU model using the pinned [MiniLM assets](https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2/tree/1110a243fdf4706b3f48f1d95db1a4f5529b4d41). The installer checks the model SHA-256 and tokenizer Git object ID. Assets stay in ignored local storage. No external inference service receives answers.

The practice service passes at most three candidate turns and three authored prompts to an isolated Python process on standard input. The model ranks related prompts. Only a strongest match of at least 0.38 with a lead of at least 0.05 selects a matching study tip. These are tentative retrieval thresholds. No suitability judgment or numerical rating comes from the model. The separate optional chat adapter stays opt-in.

Two concurrent jobs per application process, a 3.2-second process timeout, a 4 KiB output limit and the existing daily candidate quota bound this local flow. Unavailable models and ambiguous matches fall back to lexical guidance. Production cannot launch this local interpreter. A persistent model service would reduce startup costs but requires more operational controls.

Eight authored English examples check retrieval on each seeded track and one unrelated answer. They are smoke checks. Independent multilingual quality, negation, borderline and bias review remain open before any wider use.
