import { execFile } from 'child_process';
import { promisify } from 'util';

const run = promisify(execFile);
const { resolveBinary } = require('../../../scripts/binary') as {
  resolveBinary(): Promise<{ bin: string; version: string }>;
};
let resolution: ReturnType<typeof resolveBinary> | undefined;

export async function ensureBinary(): Promise<string> {
  resolution ??= resolveBinary().catch(error => {
    resolution = undefined;
    throw error;
  });
  return (await resolution).bin;
}

export async function runYtDlp(bin: string, args: string[], timeout = 300_000) {
  const flags = ['--ignore-config', '--no-playlist', '--playlist-end', '1'];
  // Older user-managed yt-dlp releases predate the external JS runtime option.
  const resolved = await resolution;
  if (Number(process.versions.node.split('.')[0]) >= 22 &&
      resolved && resolved.version >= '2025.11.12') {
    flags.push('--js-runtimes', `node:${process.execPath}`);
  }
  try {
    return await run(bin, [...flags, ...args], {
      encoding: 'utf8', maxBuffer: 100 * 1024 * 1024, timeout, windowsHide: true,
    });
  } catch (error: any) {
    // execFile's default message includes the entire argv (including proxy credentials).
    throw new Error(`yt-dlp failed (${error.signal || error.code || 'unknown status'})`);
  }
}

export async function getInfo(url: string, extraFlags: string[] = []): Promise<any> {
  const bin = await ensureBinary();
  const { stdout } = await runYtDlp(bin, [
    '--dump-single-json', '--skip-download', '--no-warnings', ...extraFlags, '--', url,
  ]);
  try {
    return JSON.parse(stdout);
  } catch {
    throw new Error('yt-dlp returned invalid metadata JSON');
  }
}

export async function download(url: string, outputTemplate: string, extraFlags: string[] = [], timeout = 600_000) {
  await runYtDlp(await ensureBinary(), [
    '--no-warnings', '-o', outputTemplate, ...extraFlags, '--', url,
  ], timeout);
}
