# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run build          # Compile TypeScript + copy icons to dist (runs before publish)
npm run dev            # Watch mode TypeScript compilation
npm run lint           # ESLint on nodes and credentials
npm test               # After build: checksum, operation, and loopback media tests
npm run format         # Prettier format on nodes/ directory
```

## Architecture

This is an **n8n community node package** with two source directories:

- `nodes/YouTubeDL/` — The n8n node
- `credentials/` — Cookie-based authentication credential

### Two-file node design

**`YouTubeDL.node.ts`** is the UI/UX layer: n8n parameter definitions, operation dispatch, output formatting, and error handling. It implements five operations: Download Video, Download Audio, Get Video Info, Get Transcript, Download Subtitles.

**`ytdlp.ts`** invokes yt-dlp without a shell and manages per-process resolution.

### Binary management in scripts/binary.js

Postinstall and runtime share a release pin and SHA-256 digests. Update these together from the upstream release assets. Alpine uses the upstream musllinux binaries. `YT_DLP_PATH` and PATH installations are administered by the host.

### Output format convention

- **Downloads** (video/audio/subtitles): Returns n8n binary data via `prepareBinaryData` with file streams — never buffer entire files in memory.
- **Metadata/transcript**: Returns JSON in `json` field of the output item.

### Build output

TypeScript compiles to `dist/`. The `gulp build:icons` step copies `*.svg` from `nodes/` to `dist/nodes/`. The `n8n` field in `package.json` points to compiled paths under `dist/`.
