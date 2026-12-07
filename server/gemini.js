const BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/models';

export function geminiReady() {
  return Boolean(process.env.GEMINI_API_KEY?.trim());
}

function textModel() {
  return process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite';
}

function ttsModel() {
  return process.env.GEMINI_TTS_MODEL?.trim() || 'gemini-2.5-flash-preview-tts';
}

function imageModel() {
  return process.env.GEMINI_IMAGE_MODEL?.trim() || 'gemini-2.5-flash-image';
}

function voiceName() {
  return process.env.GEMINI_VOICE?.trim() || 'Kore';
}

function mimeForAudio(format) {
  const f = String(format || 'wav').toLowerCase();
  if (f === 'mp3' || f === 'mpeg') return 'audio/mp3';
  if (f === 'flac') return 'audio/flac';
  if (f === 'ogg') return 'audio/ogg';
  if (f === 'webm') return 'audio/webm';
  return 'audio/wav';
}

async function requestGemini(model, payload) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) throw new Error('Gemini API key is not configured.');
  const timeoutMs = Number(process.env.GEMINI_TIMEOUT_MS || 45000);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`${BASE_URL}/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey
      },
      body: JSON.stringify(payload),
      signal: controller.signal
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      const msg = body.error?.message || body.message || `Gemini returned ${response.status}`;
      const err = new Error(msg);
      err.status = response.status;
      throw err;
    }
    return body;
  } catch (error) {
    if (error.name === 'AbortError') throw new Error('Gemini request timed out');
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

function partsOf(response) {
  return response?.candidates?.[0]?.content?.parts || [];
}

function extractText(response) {
  return partsOf(response)
    .map(p => p.text)
    .filter(Boolean)
    .join('\n')
    .trim();
}

function extractInline(response, prefix) {
  return partsOf(response).find(p => p.inlineData?.mimeType?.startsWith(prefix))?.inlineData || null;
}

function pcmToWavBase64(pcmBase64, sampleRate = 24000) {
  const pcm = Buffer.from(pcmBase64, 'base64');
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16); // PCM chunk size
  header.writeUInt16LE(1, 20);  // PCM format
  header.writeUInt16LE(1, 22);  // Mono
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]).toString('base64');
}

function parseSampleRate(mimeType) {
  const match = String(mimeType || '').match(/rate=(\d+)/i);
  return match ? Number(match[1]) : 24000;
}

function parseJsonSafe(raw) {
  const cleaned = String(raw || '').replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
  return JSON.parse(cleaned);
}

const LANG_NAMES = { kn: 'Kannada', en: 'English', hi: 'Hindi' };

function translationPair(direction) {
  const [src, tgt] = String(direction || 'kn-to-en').split('-to-');
  return [LANG_NAMES[src] || 'Kannada', LANG_NAMES[tgt] || 'English'];
}

export const geminiAdapters = {
  transliteration: async ({ text, direction }) => {
    const model = textModel();
    const prompt = direction === 'kn-to-en'
      ? `Transliterate the following Kannada script text into Roman (Latin) letters. Preserve pronunciation and punctuation. Return ONLY the transliterated text without quotes or explanations.\n\nText:\n${text}`
      : `Transliterate the following Romanized Kannada text into Kannada script (ಕನ್ನಡ ಲಿಪಿ). Preserve meaning and punctuation. Return ONLY the Kannada script text without quotes or explanations.\n\nText:\n${text}`;
    const res = await requestGemini(model, {
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.1 }
    });
    return { source: text, text: extractText(res) };
  },

  translation: async ({ text, image, direction }) => {
    const model = textModel();
    const [sourceLang, targetLang] = translationPair(direction);
    if (image?.content) {
      const res = await requestGemini(model, {
        contents: [{
          parts: [
            { inlineData: { mimeType: image.mimeType || 'image/png', data: image.content } },
            { text: `Read all text visible in this image (primarily in ${sourceLang}, or any visible text if mixed) and translate it into natural, accurate ${targetLang}. Return JSON with keys "source" (the extracted original text from the image) and "text" (the ${targetLang} translation).` }
          ]
        }],
        generationConfig: { temperature: 0.1, responseMimeType: 'application/json' }
      });
      const parsed = parseJsonSafe(extractText(res));
      return { source: parsed.source || '', text: parsed.text || '' };
    }
    const prompt = `Translate the following ${sourceLang} text into natural, accurate ${targetLang}. Return ONLY the ${targetLang} translation without quotes or explanations.\n\nText:\n${text}`;
    const res = await requestGemini(model, {
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.2 }
    });
    return { source: text, text: extractText(res) };
  },

  asr: async ({ audio }) => {
    const model = textModel();
    const res = await requestGemini(model, {
      contents: [{
        parts: [
          { inlineData: { mimeType: mimeForAudio(audio.format), data: audio.content } },
          { text: 'Transcribe the spoken audio accurately in its original language (Kannada or English). Return ONLY the transcript without extra commentary.' }
        ]
      }],
      generationConfig: { temperature: 0.1 }
    });
    return { transcript: extractText(res) };
  },

  tts: async ({ text }) => {
    const model = ttsModel();
    const res = await requestGemini(model, {
      contents: [{ parts: [{ text }] }],
      generationConfig: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: voiceName() }
          }
        }
      }
    });
    const inline = extractInline(res, 'audio/');
    if (!inline?.data) throw new Error('Gemini did not return audio output.');
    const audioContent = inline.mimeType.includes('wav')
      ? inline.data
      : pcmToWavBase64(inline.data, parseSampleRate(inline.mimeType));
    return { audioContent };
  },

  speechTranslation: async ({ audio, direction }) => {
    const model = textModel();
    const [sourceLang, targetLang] = direction === 'en-to-kn' ? ['English', 'Kannada'] : ['Kannada', 'English'];
    const res = await requestGemini(model, {
      contents: [{
        parts: [
          { inlineData: { mimeType: mimeForAudio(audio.format), data: audio.content } },
          { text: `Transcribe this ${sourceLang} audio and translate it into natural ${targetLang}. Return JSON with keys "transcript" and "translated".` }
        ]
      }],
      generationConfig: {
        temperature: 0.1,
        responseMimeType: 'application/json'
      }
    });
    const parsed = parseJsonSafe(extractText(res));
    const transcript = parsed.transcript || '';
    const translated = parsed.translated || '';
    let audioContent = null;
    if (translated) {
      const ttsRes = await geminiAdapters.tts({ text: translated });
      audioContent = ttsRes.audioContent;
    }
    return { transcript, translated, audioContent };
  },

  ner: async ({ text }) => {
    const model = textModel();
    const res = await requestGemini(model, {
      contents: [{
        parts: [{
          text: `Extract named entities (people, places/locations, organizations) from the following Kannada or English text. Return JSON: {"entities":[{"text":"exact substring","type":"PER|LOC|ORG"}]}.\n\nText:\n${text}`
        }]
      }],
      generationConfig: {
        temperature: 0,
        responseMimeType: 'application/json'
      }
    });
    const parsed = parseJsonSafe(extractText(res));
    const allowed = new Set(['PER', 'PERSON', 'LOC', 'LOCATION', 'GPE', 'ORG', 'ORGANIZATION']);
    const entities = Array.isArray(parsed.entities)
      ? parsed.entities.filter(e => e?.text && allowed.has(String(e.type || '').toUpperCase()))
      : [];
    return { text, entities };
  },

  imageGen: async ({ text }) => {
    const candidates = [...new Set([imageModel(), 'gemini-3.1-flash-lite-image', 'gemini-3.1-flash-image'])];
    const payload = {
      contents: [{ parts: [{ text: `Generate an image based on this prompt (may be in Kannada or English): ${text}` }] }],
      generationConfig: { responseModalities: ['TEXT', 'IMAGE'] }
    };
    let lastErr;
    for (const candidate of candidates) {
      try {
        const res = await requestGemini(candidate, payload);
        const img = extractInline(res, 'image/');
        if (img?.data) {
          return {
            prompt: text,
            imageContent: img.data,
            mimeType: img.mimeType || 'image/png',
            caption: extractText(res),
            modelUsed: candidate
          };
        }
      } catch (err) {
        lastErr = err;
        if (err.status !== 404 && err.status !== 429) throw err;
      }
    }

    // Fallback when raster image models have 0 free-tier quota: generate clean vector SVG via Gemini text model.
    const svgRes = await requestGemini(textModel(), {
      contents: [{
        parts: [{
          text: `Create a clean, detailed, colorful vector SVG illustration (viewBox="0 0 800 500", width="800", height="500") representing this prompt: "${text}". Use rich gradients, layered shapes, and balanced composition. Do not use external URLs or <script> tags. Return ONLY valid <svg>...</svg> markup.`
        }]
      }],
      generationConfig: { temperature: 0.7 }
    });
    const rawSvg = extractText(svgRes).replace(/^```(?:svg|xml)?\s*/i, '').replace(/```$/i, '').trim();
    const match = rawSvg.match(/<svg[\s\S]*<\/svg>/i);
    if (!match) throw lastErr || new Error('Gemini did not return an image.');
    const safeSvg = match[0].replace(/<script[\s\S]*?<\/script>/gi, '');
    return {
      prompt: text,
      imageContent: Buffer.from(safeSvg, 'utf8').toString('base64'),
      mimeType: 'image/svg+xml',
      caption: '',
      modelUsed: textModel()
    };
  },

  assistant: async ({ text, audio, speakResponse }) => {
    const model = textModel();
    const parts = [];
    if (audio?.content) {
      parts.push({ inlineData: { mimeType: mimeForAudio(audio.format), data: audio.content } });
    }
    if (text?.trim()) {
      parts.push({ text });
    } else if (audio?.content) {
      parts.push({ text: 'Listen to the audio and respond helpfully in the same language (Kannada or English).' });
    }
    const res = await requestGemini(model, {
      systemInstruction: {
        parts: [{
          text: 'You are Kannada AI Lab Assistant, fluent in both Kannada (ಕನ್ನಡ) and English. You can perform any task the user requests in Kannada, English, or mixed language — writing, translating, summarizing, explaining, converting, brainstorming, coding, or answering questions. Respond clearly in the language the user asks for or uses.'
        }]
      },
      contents: [{ parts }],
      generationConfig: { temperature: 0.7 }
    });
    const reply = extractText(res);
    let audioContent = null;
    if (speakResponse && reply) {
      const ttsRes = await geminiAdapters.tts({ text: reply.slice(0, 1500) });
      audioContent = ttsRes.audioContent;
    }
    return { prompt: text, text: reply, audioContent };
  }
};

export function geminiMetadata(tool, result) {
  let model = textModel();
  if (tool === 'tts') model = ttsModel();
  else if (tool === 'speechTranslation') model = `${textModel()} + ${ttsModel()}`;
  else if (tool === 'imageGen') model = result?.modelUsed || imageModel();
  else if (tool === 'assistant' && result?.audioContent) model = `${textModel()} + ${ttsModel()}`;
  return { provider: 'Google Gemini', model };
}
