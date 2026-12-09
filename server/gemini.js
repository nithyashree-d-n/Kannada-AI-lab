const API = 'https://generativelanguage.googleapis.com/v1beta';

const geminiTools = new Set([
  'transliteration', 'translation', 'textLanguage', 'ner', 'asr', 'tts',
  'speechTranslation', 'audioLanguage', 'speakerDiarization',
  'languageDiarization', 'kws', 'ocr'
]);

export function geminiReady() {
  return Boolean(process.env.GEMINI_API_KEY?.trim());
}

export function geminiSupports(tool) {
  return geminiReady() && geminiTools.has(tool);
}

const key = () => process.env.GEMINI_API_KEY?.trim();
const textModel = () => process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite';
const transcribeModel = () => process.env.GEMINI_TRANSCRIBE_MODEL?.trim() || 'models/gemini-3.5-transcribe';
const ttsModel = () => process.env.GEMINI_TTS_MODEL?.trim() || 'gemini-3.8-flash-lite-tts';
const voiceName = () => process.env.GEMINI_VOICE?.trim() || 'Kore';
const timeoutMs = () => Number(process.env.GEMINI_TIMEOUT_MS || 45000);

function mimeFor(format, fallback = 'application/octet-stream') {
  const value = String(format || '').toLowerCase();
  if (value.includes('/')) return value;
  return ({ wav: 'audio/wav', mp3: 'audio/mpeg', mpeg: 'audio/mpeg',
    flac: 'audio/flac', ogg: 'audio/ogg', webm: 'audio/webm',
    png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg',
    webp: 'image/webp', mp4: 'video/mp4', mov: 'video/quicktime' })[value] || fallback;
}

async function request(url, body, headers = {}) {
  for (let attempt = 0; ; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs());
    let shouldRetry = false;
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key(), ...headers },
        body: JSON.stringify(body), signal: controller.signal
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        const message = result.error?.message || `Gemini request returned HTTP ${response.status}`;
        const error = new Error(message);
        error.status = response.status;
        if (response.status === 503 && attempt < 2) {
          shouldRetry = true;
        } else {
          throw error;
        }
      } else {
        return result;
      }
    } catch (error) {
      if (error.name === 'AbortError') throw new Error('Gemini request timed out');
      throw error;
    } finally {
      clearTimeout(timer);
    }

    if (shouldRetry) {
      const delayMs = 1000 * (2 ** attempt) + Math.floor(Math.random() * 250);
      await new Promise(resolve => setTimeout(resolve, delayMs));
    }
  }
}

function generatePayload(model, parts, options = {}) {
  return request(`${API}/models/${encodeURIComponent(model)}:generateContent`, {
    contents: [{ parts }],
    generationConfig: { temperature: options.temperature ?? 0.1,
      ...(options.json ? { responseMimeType: 'application/json' } : {}) }
  });
}

function textFromGenerate(response) {
  return (response.candidates?.[0]?.content?.parts || []).map(part => part.text || '').join('\n').trim();
}

function textFromInteraction(response) {
  if (response.output_text) return response.output_text.trim();
  return (response.steps || []).flatMap(step => step.content || [])
    .filter(item => item.type === 'text').map(item => item.text || '').join('\n').trim();
}

function jsonFromText(text) {
  const clean = String(text || '').replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim();
  return JSON.parse(clean);
}

function languageName(code) {
  return ({ kn: 'Kannada', en: 'English', hi: 'Hindi' })[code] || code || 'English';
}

function pair(direction) {
  const [from = 'kn', to = 'en'] = String(direction || 'kn-to-en').split('-to-');
  return [languageName(from), languageName(to)];
}

async function uploadAudio(audio) {
  const bytes = Buffer.from(audio.content, 'base64');
  const contentType = mimeFor(audio.mimeType || audio.format, 'audio/wav');
  const start = await fetch('https://generativelanguage.googleapis.com/upload/v1beta/files', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json', 'x-goog-api-key': key(),
      'X-Goog-Upload-Protocol': 'resumable', 'X-Goog-Upload-Command': 'start',
      'X-Goog-Upload-Header-Content-Length': String(bytes.length),
      'X-Goog-Upload-Header-Content-Type': contentType
    },
    body: JSON.stringify({ file: { display_name: `kannada-ai-lab-${Date.now()}` } })
  });
  if (!start.ok) throw new Error(`Gemini audio upload could not start (HTTP ${start.status}).`);
  const uploadUrl = start.headers.get('x-goog-upload-url');
  if (!uploadUrl) throw new Error('Gemini did not return an audio upload URL.');
  const finish = await fetch(uploadUrl, {
    method: 'POST', headers: {
      'X-Goog-Upload-Offset': '0',
      'X-Goog-Upload-Command': 'upload, finalize'
    }, body: bytes
  });
  const data = await finish.json().catch(() => ({}));
  if (!finish.ok || !data.file?.uri) throw new Error(data.error?.message || 'Gemini audio upload failed.');
  return data.file;
}

async function deleteUploadedFile(file) {
  if (!file?.name) return;
  try {
    await fetch(`${API}/${file.name}`, { method: 'DELETE', headers: { 'x-goog-api-key': key() } });
  } catch { /* Gemini also expires uploaded files automatically. */ }
}

async function transcribe(audio, options = {}) {
  const file = await uploadAudio(audio);
  try {
    const generation_config = options.diarize ? {
      transcription_config: { mode: { type: 'verbatim', diarization_mode: 'speaker', timestamp_granularities: ['word'] } }
    } : options.timestamps ? {
      transcription_config: { mode: { type: 'verbatim', timestamp_granularities: ['word'] } }
    } : {};
    const result = await request(`${API}/interactions`, {
      model: transcribeModel(),
      input: [{
        type: 'audio',
        uri: file.uri,
        mime_type: file.mimeType || mimeFor(audio.mimeType || audio.format, 'audio/wav')
      }],
      ...(Object.keys(generation_config).length ? { generation_config } : {})
    });
    const words = (result.steps || []).flatMap(step => step.content || []).flatMap(content => content.annotations || [])
      .filter(annotation => annotation.type === 'word_info')
      .map(({ text, speaker, start_offset, end_offset }) => ({ text, speaker, start: start_offset, end: end_offset }));
    return { text: textFromInteraction(result), words };
  } finally {
    await deleteUploadedFile(file);
  }
}

async function synthesize(text) {
  const result = await request(`${API}/interactions`, {
    model: ttsModel(),
    input: [{ type: 'user_input', content: [{ type: 'text', text }] }],
    response_format: { type: 'audio' },
    generation_config: { speech_config: [{ voice: voiceName() }] }
  });
  const block = (result.steps || []).flatMap(step => step.content || []).find(item => item.type === 'audio' && item.data);
  if (!block?.data) throw new Error('Gemini did not return speech audio.');
  return block.data;
}

export async function runGemini(input) {
  const { tool, text = '', direction = 'kn-to-en', audio, image, modality = 'printed' } = input;
  if (!geminiSupports(tool)) throw new Error('This task requires its dedicated local model runtime, which is not installed.');

  if (tool === 'transliteration') {
    const prompt = direction === 'kn-to-en'
      ? `Transliterate Kannada script into Latin letters, preserving pronunciation and punctuation. Return only the transliteration.\n\n${text}`
      : `Convert romanized Kannada into Kannada script (ಕನ್ನಡ ಲಿಪಿ). Preserve punctuation. Return only the Kannada text.\n\n${text}`;
    return { text: textFromGenerate(await generatePayload(textModel(), [{ text: prompt }])) };
  }
  if (tool === 'translation') {
    const [source, target] = pair(direction);
    return { text: textFromGenerate(await generatePayload(textModel(), [{ text: `Translate the following ${source} text into natural ${target}. Return only the translation.\n\n${text}` }])) };
  }
  if (tool === 'textLanguage') {
    const raw = textFromGenerate(await generatePayload(textModel(), [{ text: `Identify the language and writing script in this text. Return JSON only as {"language":"...","script":"...","confidence":"high|medium|low"}.\n\n${text}` }], { json: true }));
    return { data: jsonFromText(raw) };
  }
  if (tool === 'ner') {
    const raw = textFromGenerate(await generatePayload(textModel(), [{ text: `Extract only named people, places and organizations in the text. Return JSON as {"entities":[{"text":"exact span","type":"PERSON|LOCATION|ORGANIZATION"}]}. If none, use an empty array.\n\n${text}` }], { json: true }));
    return { data: jsonFromText(raw) };
  }
  if (tool === 'asr') return { transcript: (await transcribe(audio)).text };
  if (tool === 'speakerDiarization') {
    const output = await transcribe(audio, { diarize: true });
    return { data: { transcript: output.text, words: output.words } };
  }
  if (tool === 'audioLanguage') {
    const raw = textFromGenerate(await generatePayload(textModel(), [
      { inlineData: { mimeType: mimeFor(audio.mimeType || audio.format, 'audio/wav'), data: audio.content } },
      { text: 'Identify every language spoken in this audio and give approximate segments only if distinguishable. Return JSON: {"languages":[{"language":"...","evidence":"brief"}]}.' }
    ], { json: true }));
    return { data: jsonFromText(raw) };
  }
  if (tool === 'languageDiarization') {
    const raw = textFromGenerate(await generatePayload(textModel(), [
      { inlineData: { mimeType: mimeFor(audio.mimeType || audio.format, 'audio/wav'), data: audio.content } },
      { text: 'Describe changes of spoken language in this audio. Return JSON with a segments array. Each item has language, start, end, and transcript. Give approximate timestamps; use null when you cannot determine a time. Do not invent language changes.' }
    ], { json: true }));
    return { data: jsonFromText(raw) };
  }
  if (tool === 'kws') {
    const transcript = (await transcribe(audio)).text;
    const keyword = String(text || '').trim();
    return { data: { keyword, found: transcript.toLocaleLowerCase().includes(keyword.toLocaleLowerCase()), transcript } };
  }
  if (tool === 'ocr') {
    const raw = textFromGenerate(await generatePayload(textModel(), [
      { inlineData: { mimeType: mimeFor(image.mimeType || image.format, 'image/png'), data: image.content } },
      { text: `Read the visible ${modality} text in this image, preserving line breaks. Return only the recognized text; do not translate or infer obscured words.` }
    ]));
    return { text: raw };
  }
  if (tool === 'tts') return { audioContent: await synthesize(text) };
  if (tool === 'speechTranslation') {
    const [source, target] = direction === 'en-to-kn' ? ['English', 'Kannada'] : ['Kannada', 'English'];
    const transcript = (await transcribe(audio)).text;
    const translated = textFromGenerate(await generatePayload(textModel(), [{ text: `Translate this ${source} speech transcript into natural ${target}. Return only the translation.\n\n${transcript}` }]));
    return { transcript, translated, audioContent: translated ? await synthesize(translated) : null };
  }
  throw new Error('Unsupported capability');
}
