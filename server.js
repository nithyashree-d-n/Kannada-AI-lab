import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { credentialsReady, discover, metadata } from './server/bhashini.js';
import { adapters } from './server/adapters.js';
import { geminiReady, geminiAdapters, geminiMetadata } from './server/gemini.js';

try { process.loadEnvFile('.env'); } catch { /* .env is optional; platform environment variables also work. */ }

const root = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(root, 'public');
const port = Number(process.env.PORT || 3000);
const maxAudio = Number(process.env.BHASHINI_MAX_AUDIO_BYTES || 8_000_000);
const specs = {
  transliteration: [{ taskType: 'transliteration', sourceLanguage: 'en' }],
  translation: [{ taskType: 'translation', sourceLanguage: 'kn', targetLanguage: 'en' }],
  asr: [{ taskType: 'asr', sourceLanguage: 'kn' }],
  tts: [{ taskType: 'tts', sourceLanguage: 'kn' }],
  speechTranslation: [
    { taskType: 'asr', sourceLanguage: 'kn' },
    { taskType: 'translation', sourceLanguage: 'kn', targetLanguage: 'en' },
    { taskType: 'tts', sourceLanguage: 'en' }
  ],
  ner: [{ taskType: 'ner', sourceLanguage: 'kn' }]
};
const geminiOnlyTools = new Set(['imageGen', 'assistant']);
const allTools = [...Object.keys(specs), ...geminiOnlyTools];
function requestedFor(tool, direction = 'kn-to-en') {
  if (tool === 'transliteration') return [{ taskType: 'transliteration', sourceLanguage: direction === 'kn-to-en' ? 'kn' : 'en' }];
  if (tool === 'translation') {
    const [sourceLanguage = 'kn', targetLanguage = 'en'] = String(direction || 'kn-to-en').split('-to-');
    return [{ taskType: 'translation', sourceLanguage, targetLanguage }];
  }
  if (tool === 'speechTranslation') {
    const [sourceLanguage, targetLanguage] = direction === 'en-to-kn' ? ['en', 'kn'] : ['kn', 'en'];
    return [{ taskType: 'asr', sourceLanguage }, { taskType: 'translation', sourceLanguage, targetLanguage }, { taskType: 'tts', sourceLanguage: targetLanguage }];
  }
  return specs[tool];
}
const json = (res, status, data) => { res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(data)); };

async function bodyOf(req) {
  let raw = '';
  for await (const chunk of req) { raw += chunk; if (raw.length > maxAudio * 1.5 + 100_000) throw new Error('Request too large'); }
  return JSON.parse(raw || '{}');
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  if (req.method === 'GET' && url.pathname === '/api/status') {
    const bhashiniReady = credentialsReady();
    const geminiConnected = geminiReady();
    let bhashiniResults = {};
    if (bhashiniReady) {
      const checks = await Promise.all(Object.keys(specs).map(async key => {
        const directions = ['transliteration', 'translation', 'speechTranslation'].includes(key)
          ? ['kn-to-en', 'en-to-kn'] : ['kn-to-en'];
        const found = await Promise.all(directions.map(direction => discover(requestedFor(key, direction))));
        return [key, found.every(Boolean) ? { available: true } : { available: false }];
      }));
      bhashiniResults = Object.fromEntries(checks);
    }
    const results = Object.fromEntries(allTools.map(key => {
      const bhashini = Boolean(bhashiniResults[key]?.available);
      const gemini = geminiConnected;
      const providers = [...(bhashini ? ['bhashini'] : []), ...(gemini ? ['gemini'] : [])];
      return [key, { available: bhashini || gemini, bhashini, gemini, providers }];
    }));
    const bhashiniConnected = Object.values(bhashiniResults).some(v => v.available);
    const connected = Object.values(results).some(v => v.available);
    return json(res, 200, {
      connected,
      bhashiniConnected,
      geminiConnected,
      results,
      maxAudioBytes: maxAudio,
      ...(!connected ? { reason: 'missing-credentials' } : {})
    });
  }
  if (req.method === 'POST' && url.pathname === '/api/run') {
    try {
      const input = await bodyOf(req);
      const tool = input.tool;
      if (!allTools.includes(tool)) return json(res, 400, { error: 'Unsupported capability' });
      if (tool === 'asr' || tool === 'speechTranslation') {
        if (!input.audio?.content) return json(res, 400, { error: 'Choose or record an audio file first.' });
        if (Buffer.byteLength(input.audio.content, 'base64') > maxAudio) return json(res, 413, { error: 'Audio file exceeds the upload limit.' });
      } else if (tool === 'translation') {
        if (input.image?.content && Buffer.byteLength(input.image.content, 'base64') > maxAudio) return json(res, 413, { error: 'Image file exceeds the upload limit.' });
        if (!input.image?.content && !String(input.text || '').trim()) return json(res, 400, { error: 'Enter text or upload an image first.' });
      } else if (tool === 'assistant') {
        if (input.audio?.content && Buffer.byteLength(input.audio.content, 'base64') > maxAudio) return json(res, 413, { error: 'Audio file exceeds the upload limit.' });
        if (!input.audio?.content && !String(input.text || '').trim()) return json(res, 400, { error: 'Enter a prompt or record audio first.' });
      } else if (!String(input.text || '').trim()) return json(res, 400, { error: 'Enter some text first.' });

      const requestedProvider = input.provider || 'auto';
      const useGeminiOnly = geminiOnlyTools.has(tool) || requestedProvider === 'gemini' || (tool === 'translation' && Boolean(input.image?.content));

      if (!useGeminiOnly && specs[tool] && adapters[tool]) {
        const discovered = await discover(requestedFor(tool, input.direction));
        if (discovered) {
          const result = await adapters[tool]({ ...input, discovered });
          return json(res, 200, { result, metadata: metadata(discovered) });
        }
        if (requestedProvider === 'bhashini') {
          return json(res, 503, { error: 'No compatible Kannada pipeline is configured.' });
        }
      }

      if (geminiReady() && geminiAdapters[tool]) {
        const result = await geminiAdapters[tool](input);
        return json(res, 200, { result, metadata: geminiMetadata(tool, result) });
      }

      return json(res, 503, { error: 'No compatible Kannada pipeline is configured.' });
    } catch (error) {
      const status = error.message === 'Request too large' ? 413 : 502;
      return json(res, status, { code: error.message?.toLowerCase().includes('timed out') ? 'timeout' : 'network', error: error.message || 'Model request failed' });
    }
  }
  if (req.method === 'GET') {
    const name = url.pathname === '/' ? 'index.html' : path.basename(url.pathname);
    const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml' };
    try { const file = await readFile(path.join(publicDir, name)); res.writeHead(200, { 'Content-Type': types[path.extname(name)] || 'application/octet-stream' }); return res.end(file); }
    catch { return json(res, 404, { error: 'Not found' }); }
  }
  json(res, 405, { error: 'Method not allowed' });
});

server.listen(port, () => console.log(`Kannada AI Lab running at http://localhost:${port}`));
