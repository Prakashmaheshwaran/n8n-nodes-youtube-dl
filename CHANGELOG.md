# 4.0.0

- Workflow-supplied yt-dlp flags are restricted to the README allowlist. Remove unsupported flags or configure an administrator-managed executable via `YT_DLP_PATH`.
- The installer verifies a pinned upstream binary. Read-only installations require a writable worker cache or a preinstalled executable. Downloads use isolated temporary directories and verified TLS.
- Full YouTube support uses Node 22+ as the JavaScript runtime; Node 18/20 workers need Deno 2.3+ on PATH. Some operations require FFmpeg.
- Verified loopback downloads in Node 22 Debian and Alpine containers and n8n 2.50.8. These fixtures do not establish availability for every remote site.
