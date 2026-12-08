const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const { once } = require('node:events');
const wrapper = require('../dist/nodes/YouTubeDL/ytdlp');
const { YouTubeDL } = require('..');
const { assetName, install } = require('../scripts/binary');

function execute(params) {
  const context = {
    getInputData: () => [{}],
    getNodeParameter: (name, i, fallback) => params[name] ?? fallback,
    getNode: () => ({ name: 'fixture', type: 'fixture', typeVersion: 1 }),
    continueOnFail: () => false,
    helpers: {
      async prepareBinaryData(stream, fileName, mimeType) {
        const chunks = [];
        for await (const chunk of stream) chunks.push(chunk);
        return { data: Buffer.concat(chunks).toString('base64'), fileName, mimeType };
      },
    },
  };
  return new YouTubeDL().execute.call(context);
}

test('selects native assets; a failed verification leaves no executable or staging file', async t => {
  assert.equal(assetName('linux', 'arm64', false), 'yt-dlp_musllinux_aarch64');
  assert.equal(assetName('linux', 'x64', true), 'yt-dlp_linux');
  assert.throws(() => assetName('linux', 'riscv64', false));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ytdlp-check-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const fetch = global.fetch;
  t.after(() => { global.fetch = fetch; });
  global.fetch = async () => new Response('fixture');
  await assert.rejects(install(dir, 'yt-dlp_linux'), /checksum mismatch/);
  assert.deepEqual(fs.readdirSync(path.join(dir, fs.readdirSync(dir)[0])), []);
});

test('real yt-dlp downloads only the local fixture and streams matching bytes', async t => {
  // Surface setup errors before n8n maps filesystem errors to generic messages.
  await wrapper.ensureBinary();
  const media = Buffer.alloc(64);
  media.write('RIFF'); media.writeUInt32LE(56, 4); media.write('WAVEfmt ', 8);
  media.writeUInt32LE(16, 16); media.writeUInt16LE(1, 20); media.writeUInt16LE(1, 22);
  media.writeUInt32LE(8000, 24); media.writeUInt32LE(8000, 28);
  media.writeUInt16LE(1, 32); media.writeUInt16LE(8, 34);
  media.write('data', 36); media.writeUInt32LE(20, 40);
  const server = http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'audio/wav', 'Content-Length': media.length });
    res.end(media);
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const videoUrl = `http://127.0.0.1:${server.address().port}/fixture.wav`;
  const [[result]] = await execute({ videoUrl, operation: 'downloadVideo', videoQuality: 'best' });
  assert.equal(result.json.fileSize, media.length);
  assert.equal(result.binary.data.data, media.toString('base64'));
});

test('handles transcript timing, subtitle conversion, audio MIME and partial-file cleanup', async t => {
  const params = { videoUrl: 'https://example.invalid/fixture', subtitleLanguage: 'en' };
  t.mock.method(wrapper, 'getInfo', async () => ({ title: 'fixture' }));
  t.mock.method(wrapper, 'ensureBinary', async () => 'fixture');
  let dir;
  t.mock.method(wrapper, 'runYtDlp', async (_bin, args) => {
    const template = args[args.indexOf('-o') + 1];
    dir = path.dirname(template);
    assert.deepEqual(args.slice(-2), ['--', params.videoUrl]);
    fs.writeFileSync(path.join(dir, 'unfinished.part'), '');
    if (args.includes('--convert-subs')) {
      fs.writeFileSync(template.replace('%(ext)s', 'en.srt'), 'subtitles');
    } else {
      fs.writeFileSync(template.replace('%(ext)s', 'en.vtt'),
        'WEBVTT\n\n00:01.000 --> 00:02.500\nHello world\n');
    }
  });
  const [[transcript]] = await execute({ ...params, operation: 'getTranscript' });
  assert.deepEqual(transcript.json.segments, [{ start: 1, end: 2.5, text: 'Hello world' }]);
  assert.equal(transcript.json.wordCount, 2);
  assert.equal(fs.existsSync(dir), false);
  const [[subtitle]] = await execute({ ...params, operation: 'downloadSubtitles', subtitleFormat: 'srt' });
  assert.equal(subtitle.json.format, 'srt');
  assert.equal(fs.existsSync(dir), false);
  const download = t.mock.method(wrapper, 'download', async (_, template) => {
    dir = path.dirname(template);
    fs.writeFileSync(template.replace('%(ext)s', 'webm'), 'audio');
  });
  const [[audio]] = await execute({ ...params, operation: 'downloadAudio' });
  assert.equal(audio.binary.data.mimeType, 'audio/webm');
  download.mock.mockImplementation(async (_, template) => {
    dir = path.dirname(template);
    fs.writeFileSync(`${template}.part`, '');
    throw new Error('fixture interrupted');
  });
  await assert.rejects(execute({ ...params, operation: 'downloadAudio' }), /fixture interrupted/);
  assert.equal(fs.existsSync(dir), false);
  await assert.rejects(execute({ ...params, operation: 'getInfo', customFlags: '--unknown' }), /Unsupported custom/);
});
