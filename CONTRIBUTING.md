# Contributing

Thanks for your interest in contributing. This project is maintained by Prakash Maheshwaran.

## Reporting issues

Use the GitHub issue tracker. Pick the right template:

- **Bug report** — for anything broken
- **Feature request** — for new ideas or scope changes
- For questions, open a regular issue with a clear title

Before opening a new issue, search existing ones. Duplicate issues slow things down.

## Pull requests

1. Fork the repo and create a branch off `main`.
2. Make your change. Keep the diff focused. One concern per PR.
3. Use Node.js 20 and run `npm ci --ignore-scripts` followed by `npm run build`.
   Ignoring install scripts prevents the optional yt-dlp binary download.
   There is currently no automated test suite; describe any manual checks.
4. Use the PR template. Fill in the summary and the test plan.
5. Open the PR against `main`.

Keep unrelated changes in separate PRs and explain how you verified your changes.

## Labels we use

| Label | Meaning |
|---|---|
| `bug` | Reported broken behavior |
| `enhancement` | New functionality request |
| `documentation` | Documentation only |
| `question` | User is asking, not filing |
| `good first issue` | Beginner-friendly, mentoring welcome |
| `help wanted` | Maintainer is open to outside help |

## Voice

Read a few existing issues and PR comments before writing your first comment. Match the tone of the repo, don't impose a different one.
