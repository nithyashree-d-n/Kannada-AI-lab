import { compute } from './bhashini.js';

const lang = (sourceLanguage, targetLanguage) => ({ language: { sourceLanguage, ...(targetLanguage ? { targetLanguage } : {}) } });
const serviceFor = (discovered, taskType) => discovered.services.find(s => s.taskType === taskType)?.serviceId;
function findText(value, keys) {
  if (!value || typeof value !== 'object') return null;
  for (const key of keys) if (typeof value[key] === 'string' && value[key]) return value[key];
  for (const child of Object.values(value)) { const found = findText(child, keys); if (found) return found; }
  return null;
}
function findAudio(value) {
  if (!value || typeof value !== 'object') return null;
  for (const key of ['audioContent', 'audio']) if (typeof value[key] === 'string' && value[key].length > 100) return value[key];
  for (const child of Object.values(value)) { const found = findAudio(child); if (found) return found; }
  return null;
}
const textOutput = value => findText(value, ['target', 'translatedText', 'transliteratedText', 'transcript', 'text']);

export const adapters = {
  transliteration: async ({ text, direction, discovered }) => {
    const sourceLanguage = direction === 'kn-to-en' ? 'kn' : 'en';
    const config = { ...lang(sourceLanguage), serviceId: serviceFor(discovered, 'transliteration'), isSentence: true, numSuggestions: 1 };
    const response = await compute(discovered, [{ taskType: 'transliteration', config }], { input: [{ source: text }] });
    return { source: text, text: textOutput(response) };
  },
  translation: async ({ text, direction, discovered }) => {
    const [sourceLanguage, targetLanguage] = direction === 'en-to-kn' ? ['en', 'kn'] : ['kn', 'en'];
    const response = await compute(discovered, [{ taskType: 'translation', config: { ...lang(sourceLanguage, targetLanguage), serviceId: serviceFor(discovered, 'translation') } }], { input: [{ source: text }] });
    return { source: text, text: textOutput(response) };
  },
  asr: async ({ audio, discovered }) => {
    const response = await compute(discovered, [{ taskType: 'asr', config: { ...lang('kn'), serviceId: serviceFor(discovered, 'asr'), audioFormat: audio.format, samplingRate: audio.samplingRate || 16000 } }], { input: [{ source: null }], audio: [{ audioContent: audio.content }] });
    return { transcript: findText(response, ['source', 'transcript', 'text']) };
  },
  tts: async ({ text, discovered }) => {
    const response = await compute(discovered, [{ taskType: 'tts', config: { ...lang('kn'), serviceId: serviceFor(discovered, 'tts') } }], { input: [{ source: text }] });
    return { audioContent: findAudio(response) };
  },
  speechTranslation: async ({ audio, direction, discovered }) => {
    const [sourceLanguage, targetLanguage] = direction === 'kn-to-en' ? ['kn', 'en'] : ['en', 'kn'];
    const response = await compute(discovered, [
      { taskType: 'asr', config: { ...lang(sourceLanguage), serviceId: serviceFor(discovered, 'asr'), audioFormat: audio.format, samplingRate: audio.samplingRate || 16000 } },
      { taskType: 'translation', config: { ...lang(sourceLanguage, targetLanguage), serviceId: serviceFor(discovered, 'translation') } },
      { taskType: 'tts', config: { ...lang(targetLanguage), serviceId: serviceFor(discovered, 'tts') } }
    ], { input: [{ source: null }], audio: [{ audioContent: audio.content }] });
    const outputs = response.pipelineResponse || [];
    return { transcript: findText(outputs[0], ['source', 'transcript', 'text']), translated: textOutput(outputs[1]), audioContent: findAudio(outputs[2] || response) };
  },
  ner: async ({ text, discovered }) => {
    const response = await compute(discovered, [{ taskType: 'ner', config: { ...lang('kn'), serviceId: serviceFor(discovered, 'ner') } }], { input: [{ source: text }] });
    const output = response.pipelineResponse?.[0]?.output;
    const predictions = output?.[0]?.nerPrediction || output?.nerPrediction || [];
    const allowed = new Set(['PER', 'PERSON', 'LOC', 'LOCATION', 'GPE', 'ORG', 'ORGANIZATION']);
    return { text, entities: Array.isArray(predictions) ? predictions.map(item => ({ text: item.token || item.entity || item.text, type: item.tag || item.type || item.entityType })).filter(entity => entity.text && allowed.has(String(entity.type || '').toUpperCase())) : [] };
  }
};
