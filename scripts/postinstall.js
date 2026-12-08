// Best effort: a read-only or offline installation can retry on first use.
if (!process.env.YT_DLP_PATH) {
  require('./binary').resolveBinary().catch(err => console.warn(`[yt-dlp] ${err.message}`));
}
