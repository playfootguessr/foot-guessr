---
type: "Workflow"
title: "Deploy to GitHub Pages"
description: "The workflow run on every push to main."
resource: "../../.github/workflows/deploy.yml"
tags: ["workflows"]
generated:
  by: "claude-code/claude-sonnet-5-5"
  at: "2026-12-02T00:00:00Z"
---

# Deploy to GitHub Pages

* Triggers: push to `main` and manual dispatch. Build job: checkout, Node 24, `npm ci`, `npm test`, `npm run build`, upload `dist`. Deploy job: `actions/deploy-pages@v4`.
* The build script first runs [privacy.html generation](privacy-page.md).
* See [CLAUDE.md, Challenge link, deploy and public pages](../../CLAUDE.md#challenge-link-deploy-and-public-pages).
