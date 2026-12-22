# ADR 0048 — Compact signed-in navigation

Accepted for synthetic use on 2026-12-13 (Asia/Calcutta)

On narrow screens the signed-in header occupied roughly 190 pixels before the first line of content. Use a single header row and a disclosure below 1101 pixels, with sign-out always visible. Show the account name inside the menu. Escape closes it and restores focus. Close it on navigation or when focus leaves. Keep role-aware links server-selected, and include private practice for candidates.

A permanently wrapped set of links obscured content during long interviews and practice. A separate mobile sidebar would require more focus management. Public navigation remains unchanged. Services remain responsible for every permission check.
