const API = 'https://meity-auth.ulcacontrib.org/ulca/apis/v0/model/getModelsPipeline';
const FALLBACK_COMPUTE = 'https://dhruva-api.bhashini.gov.in/services/inference/pipeline';

export function credentialsReady() {
  return Boolean(process.env.BHASHINI_USER_ID && process.env.BHASHINI_ULCA_API_KEY && process.env.BHASHINI_PIPELINE_IDS);
}

export function pipelineIds() {
  return (process.env.BHASHINI_PIPELINE_IDS || '').split(',').map(x => x.trim()).filter(Boolean);
}

async function requestJson(url, options) {
  const timeoutMs = Number(process.env.BHASHINI_TIMEOUT_MS || 25000);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.message || body.error || `BHASHINI returned ${response.status}`);
    return body;
  } catch (error) {
    if (error.name === 'AbortError') throw new Error('BHASHINI request timed out');
    throw error;
  } finally { clearTimeout(timer); }
}

export async function configFor(pipelineId, tasks) {
  const body = await requestJson(API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', userID: process.env.BHASHINI_USER_ID, ulcaApiKey: process.env.BHASHINI_ULCA_API_KEY },
    body: JSON.stringify({ pipelineTasks: tasks, pipelineRequestConfig: { pipelineId } })
  });
  return body;
}

function responseTasks(config) { return config?.pipelineResponseConfig || config?.pipelineResponse || []; }
function taskType(entry) { return String(entry.taskType || '').toLowerCase(); }
function configEntries(config) { return responseTasks(config).flatMap(row => Array.isArray(row.config) ? row.config : [row]); }
function getLanguage(entry) { return entry.language || entry.config?.language || {}; }

export function supports(config, requested) {
  const entries = configEntries(config);
  return requested.every(want => entries.some(entry => {
    if (taskType(entry) !== want.taskType) return false;
    const language = getLanguage(entry);
    if (want.sourceLanguage && language.sourceLanguage !== want.sourceLanguage) return false;
    if (want.targetLanguage && language.targetLanguage !== want.targetLanguage && !(entry.targetLanguageList || []).includes(want.targetLanguage)) return false;
    return Boolean(entry.serviceId || entry.modelId);
  }));
}

export function services(config, requested) {
  const entries = configEntries(config);
  return requested.map(want => {
    const entry = entries.find(candidate => taskType(candidate) === want.taskType &&
      (!want.sourceLanguage || getLanguage(candidate).sourceLanguage === want.sourceLanguage) &&
      (!want.targetLanguage || getLanguage(candidate).targetLanguage === want.targetLanguage || (candidate.targetLanguageList || []).includes(want.targetLanguage)));
    return { taskType: want.taskType, serviceId: entry?.serviceId, modelId: entry?.modelId, provider: entry?.provider || entry?.serviceProvider || config?.pipelineInferenceAPIEndPoint?.provider };
  });
}

export async function discover(requested) {
  if (!credentialsReady()) return null;
  for (const id of pipelineIds()) {
    try {
      // Search for this task/language against each configured candidate, then fetch its task config.
      const query = requested.map(({ taskType, sourceLanguage, targetLanguage }) => ({ taskType, config: { language: { ...(sourceLanguage ? { sourceLanguage } : {}), ...(targetLanguage ? { targetLanguage } : {}) } } }));
      const search = await configFor(id, query);
      if (!supports(search, requested)) continue;
      const config = await configFor(id, query);
      if (!supports(config, requested)) continue;
      if (!process.env.BHASHINI_INFERENCE_API_KEY && !config.pipelineInferenceAPIEndPoint?.inferenceApiKey?.value) continue;
      return { pipelineId: id, config, services: services(config, requested) };
    } catch { /* Continue through operator-supplied pipeline candidates. */ }
  }
  return null;
}

export async function compute(discovered, tasks, inputData) {
  const endpoint = discovered.config?.pipelineInferenceAPIEndPoint || {};
  const url = endpoint.callbackUrl || FALLBACK_COMPUTE;
  const auth = endpoint.inferenceApiKey || {};
  const key = process.env.BHASHINI_INFERENCE_API_KEY || auth.value;
  if (!key) throw new Error('BHASHINI inference credentials are not configured');
  return requestJson(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', [auth.name || 'Authorization']: key },
    body: JSON.stringify({ pipelineTasks: tasks, inputData })
  });
}

export function metadata(discovered) {
  return { provider: discovered.services.map(s => s.provider).filter(Boolean).join(', ') || 'BHASHINI pipeline', model: discovered.services.map(s => s.modelId || s.serviceId).filter(Boolean).join(', ') || 'Selected model' };
}
