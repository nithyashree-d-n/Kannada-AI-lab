import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { geminiReady, geminiSupports, runGemini } from './server/gemini.js';

try { process.loadEnvFile('.env'); } catch { /* .env is optional; platform environment variables also work. */ }

const root = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(root, 'public');
const port = Number(process.env.PORT || 3000);
const maxUpload = Number(process.env.MAX_UPLOAD_BYTES || 8_000_000);
const allTools = [
  'transliteration', 'translation', 'textLanguage', 'ner', 'asr', 'tts',
  'speechTranslation', 'audioLanguage', 'speakerDiarization', 'languageDiarization',
  'kws', 'ocr', 'lipSync', 'speakerEnrollment', 'speakerVerification', 'voiceCloning'
];
const localOnlyTools = new Set(['lipSync', 'speakerEnrollment', 'speakerVerification', 'voiceCloning']);
const json = (res, status, data) => { res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(data)); };
async function bodyOf(req) {
  let raw = '';
  for await (const chunk of req) { raw += chunk; if (raw.length > maxUpload * 1.6 + 150_000) throw new Error('Request too large'); }
  return JSON.parse(raw || '{}');
}
function checkMedia(media, label) {
  if (!media?.content) throw new Error(`Choose a ${label} file first.`);
  if (Buffer.byteLength(media.content, 'base64') > maxUpload) throw new Error(`${label} file exceeds the upload limit.`);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  if (req.method === 'GET' && url.pathname === '/api/status') {
    const providerConnected = geminiReady();
    const result = Object.fromEntries(allTools.map(key => {
      const available = geminiSupports(key);
      const reason = available ? null : localOnlyTools.has(key) || providerConnected ? 'local-runtime-required' : 'provider-key-required';
      return [key, { available, reason }];
    }));
    const connected = Object.values(result).some(v => v.available);
    return json(res, 200, { connected, results: result, maxUploadBytes: maxUpload, providerConnected, ...(!providerConnected ? { reason: 'missing-provider-key' } : {}) });
  }
  if (req.method === 'POST' && url.pathname === '/api/run') {
    try {
      const input = await bodyOf(req);
      const tool = input.tool;
      if (!allTools.includes(tool)) return json(res, 400, { error: 'Unsupported capability' });
      if (['asr', 'speechTranslation', 'audioLanguage', 'speakerDiarization', 'languageDiarization', 'speakerEnrollment', 'speakerVerification', 'kws'].includes(tool)) checkMedia(input.audio, 'audio');
      if (tool === 'ocr') checkMedia(input.image, 'image');
      if (tool === 'lipSync') { checkMedia(input.video, 'video'); checkMedia(input.audio, 'audio'); }
      if (tool === 'voiceCloning') { checkMedia(input.audio, 'voice sample'); if (!String(input.text || '').trim()) throw new Error('Enter text to speak in the sample voice.'); }
      if (['transliteration', 'translation', 'tts', 'ner', 'textLanguage'].includes(tool) && !String(input.text || '').trim()) throw new Error('Enter some text first.');
      if (!geminiSupports(tool)) return json(res, 503, { error: 'This feature needs a local model runtime that is not installed. See the README for the free model options and setup requirements.' });
      const result = await runGemini(input);
      return json(res, 200, { result });
    } catch (error) {
      const status = error.message === 'Request too large' ? 413 : /choose a .* file|enter some text/i.test(error.message) ? 400 : /exceeds the upload limit/i.test(error.message) ? 413 : 502;
      return json(res, status, { code: error.message?.toLowerCase().includes('timed out') ? 'timeout' : 'request', error: error.message || 'Request failed' });
    }
  }
  if (req.method === 'GET') {
    const name = url.pathname === '/' ? 'index.html' : path.basename(url.pathname);
    const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml' };
    try { const file = await readFile(path.join(publicDir, name)); res.writeHead(200, { 'Content-Type': types[path.extname(name)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); return res.end(file); }
    catch { return json(res, 404, { error: 'Not found' }); }
  }
  json(res, 405, { error: 'Method not allowed' });
});

server.listen(port, () => console.log(`Kannada AI Lab running at http://localhost:${port}`));
