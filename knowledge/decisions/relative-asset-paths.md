---
type: "Decision"
title: "Decision: relative asset paths"
description: "Data image paths go through asset()."
resource: "../../src/lib/asset.ts"
tags: ["decisions"]
generated:
  by: "claude-code/claude-sonnet-5-5"
  at: "2026-12-02T00:00:00Z"
---

# Decision: relative asset paths

* `asset(path)` prefixes `import.meta.env.BASE_URL` so the site works in a GitHub Pages subfolder; `vite.config.ts` uses `base: './'`. See [CLAUDE.md, Challenge link, deploy and public pages](../../CLAUDE.md#challenge-link-deploy-and-public-pages).
