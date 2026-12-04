---
type: "Module"
title: "Interface languages (English and Arabic)"
description: "t() lookup, Arabic table and the test that enforces translations."
resource: "../../src/lib/i18n.ts"
tags: ["systems"]
generated:
  by: "claude-code/claude-sonnet-5-5"
  at: "2026-12-02T00:00:00Z"
---

# Interface languages (English and Arabic)

* `t('English sentence', vars)` returns `AR[key]` when the language is `ar`, else the key; `{name}` placeholders are substituted (isolated for bidi in Arabic). `ltr()` wraps text that must read left to right.
* Arabic strings live in `src/lib/ar.ts`. `src/lib/i18n.test.ts` fails if a literal `t('...')`, a round label, a difficulty label or blurb, a number-target prompt, or a listed rank/verdict word has no Arabic, and if placeholders differ.
* Match, player, stadium and lesson content stays English. Use `start`/`end` Tailwind classes, not `left`/`right`.
* See [CLAUDE.md, Languages](../../CLAUDE.md#languages).
