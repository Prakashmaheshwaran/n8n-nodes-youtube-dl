const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const { createHash } = require('node:crypto');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');

const run = promisify(execFile);
const version = '2026.12.06';
// GitHub release asset SHA-256 digests, reviewed alongside the version.
const hashes = {
  'yt-dlp_linux': 'babeaad74de6d6457ea026b3934fff8de57e0d65a353d93895957af07c427046',
  'yt-dlp_linux_aarch64': '08f4e51c5b8ed97db1a9ee4b0a30d4865472223f8ebb8684dc343f726e2cac31',
  'yt-dlp_musllinux': 'de21a46c4d117fcf3f5385772a25e906923718a0d9540a5826abb8c77eeead80',
  'yt-dlp_musllinux_aarch64': 'cec99908fc61561d909a8b36fba78c089eb95594ffb23d58778378526e76ff47',
  'yt-dlp_macos': '4cc85940e10e5d7f8705d1461dba87fda6d9f703fc3ea3de978349c4492c1417',
  'yt-dlp.exe': 'ac8abef21e2c2a6a341cff7969b05497aad40390b22beb5ab1bd1cdcf8792df5',
  'yt-dlp_arm64.exe': 'c573b573e0a12d6889ab9c39a96377026cfb31b50503499f9793cca69c0f6c82',
};

function assetName(platform, arch, glibc) {
  if (!['x64', 'arm64'].includes(arch)) throw new Error(`Unsupported architecture: ${arch}`);
  if (platform === 'darwin') return 'yt-dlp_macos';
  if (platform === 'win32') return arch === 'arm64' ? 'yt-dlp_arm64.exe' : 'yt-dlp.exe';
  if (platform !== 'linux') throw new Error(`Unsupported platform: ${platform}`);
  return `yt-dlp_${glibc ? 'linux' : 'musllinux'}${arch === 'arm64' ? '_aarch64' : ''}`;
}

async function install(dir, asset) {
  const dest = path.join(dir, version, asset);
  const verify = bytes => createHash('sha256').update(bytes).digest('hex') === hashes[asset];
  try {
    if (verify(await fs.readFile(dest))) return dest;
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
  }
  const parent = path.dirname(dest);
  await fs.mkdir(parent, { recursive: true, mode: 0o700 });
  const stage = await fs.mkdtemp(path.join(parent, '.install-'));
  try {
    const url = `https://github.com/yt-dlp/yt-dlp/releases/download/${version}/${asset}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(120000) });
    if (!res.ok) throw new Error(`yt-dlp download returned HTTP ${res.status}`);
    const bytes = Buffer.from(await res.arrayBuffer());
    if (!verify(bytes)) throw new Error(`yt-dlp checksum mismatch for ${asset}`);
    const tmp = path.join(stage, asset);
    await fs.writeFile(tmp, bytes, { mode: 0o755 });
    await fs.rename(tmp, dest);
    return dest;
  } finally {
    await fs.rm(stage, { recursive: true, force: true });
  }
}

async function resolveBinary() {
  const override = process.env.YT_DLP_PATH;
  let bin;
  let output;
  try {
    bin = override || 'yt-dlp';
    output = await run(bin, ['--ignore-config', '--version'], { timeout: 15000 });
  } catch (err) {
    if (override) throw new Error(`Cannot run YT_DLP_PATH: ${err.message}`);
    const glibc = process.platform === 'linux' && process.report.getReport().header.glibcVersionRuntime;
    const asset = assetName(process.platform, process.arch, glibc);
    try {
      bin = await install(path.join(__dirname, '..', 'bin'), asset);
    } catch (err) {
      // Recursive mkdir on a read-only Linux bind mount can report ENOENT for
      // its missing child. Retry filesystem failures in the user cache, never
      // retry an HTTP or integrity failure with a different destination.
      if (!['mkdir', 'mkdtemp', 'open', 'rename', 'unlink', 'rmdir'].includes(err.syscall)) throw err;
      const home = process.env.N8N_USER_FOLDER || path.join(os.homedir(), '.n8n');
      bin = await install(path.join(home, 'ytdlp'), asset);
    }
    output = await run(bin, ['--ignore-config', '--version'], { timeout: 15000 });
  }
  return { bin, version: output.stdout.trim() };
}

module.exports = { resolveBinary, assetName, install };
