# Kannada AI Lab

Kannada AI Lab is a Kannada-first demonstration app for 16 language tasks across text, speech, images, video and voice. It uses a Gemini API route for tasks that model can perform, and documents open-weight local alternatives for tasks that need a specialized runtime.

## Run the app

- Node.js 20.12 or newer
- A Gemini API key for the hosted fallback tasks
- No npm packages to install

1. Copy `.env.example` to `.env` (`Copy-Item .env.example .env` in PowerShell).
2. Create a key in [Google AI Studio](https://aistudio.google.com/apikey) and set `GEMINI_API_KEY` in `.env`.
3. Run `npm start` and open [http://localhost:3000](http://localhost:3000).

Keep `.env` private and server-side. Do not put a key in `public/` or commit it.

### Free-tier setup

Google lists selected Gemini API models as free of charge within free-tier rate limits. The free tier is limited, account and region eligibility can vary, and it is not an unlimited service guarantee. Do not enable billing for this college demo. If AI Studio requires billing or rejects the account, stop there and use a public AI4Bharat demo or prepare local models; do not assume another hosted service will be free without checking its current terms.

Google's free-tier pricing page says submitted content may be used to improve its products. Avoid personal or sensitive recordings, and get consent before using someone's face or voice. See [Gemini API pricing](https://ai.google.dev/gemini-api/docs/pricing), [key setup](https://ai.google.dev/gemini-api/docs/get-started), and [terms](https://ai.google.dev/gemini-api/terms).

## Model routing

The interface shows the 12 tasks that use the Gemini API route below when `GEMINI_API_KEY` is configured. Four specialized tasks (lip-sync, speaker enrollment, speaker verification and sample-voice cloning) are hidden until their local model runtimes are installed and connected. There is no single dependable, unlimited, no-card cloud endpoint that covers all 16 tasks.

| Tasks | Model / route | Current behavior |
| --- | --- | --- |
| Transliteration, translation, text language detection, NER, OCR, audio language, language timeline | `gemini-3.5-flash-lite` | General text and multimodal inference. Language timeline is approximate audio analysis, not a dedicated language-diarization model. |
| Speech-to-text, speaker diarization | `gemini-3.5-transcribe` | Kannada is listed as supported. Speaker diarization can return speaker and word timing annotations; 3+ speaker attribution is experimental per model docs. |
| Keyword search in audio | `gemini-3.5-transcribe` | Finds the requested word in the transcript. This is transcript search, not acoustic keyword spotting. |
| Text-to-speech | `gemini-3.8-flash-lite-tts` | Kannada is listed as supported. Uses the selected prebuilt voice (`Kore` by default), not a user's sample voice. |
| Speech translation | Transcribe → `gemini-3.5-flash-lite` → TTS | Three API calls; a quota or availability issue in any step interrupts the flow. |
| Speaker enrollment, speaker verification | Local speaker recognition (not yet installed) | Recommended starting point: SpeechBrain ECAPA speaker embeddings. Treat results as a demo similarity score, not identity proof. |
| Voice cloning | Local Kannada-capable TTS (not yet installed) | AI4Bharat IndicF5 supports Kannada voice-conditioned synthesis; model access/licensing and hardware setup must be completed first. Use only a consenting speaker's sample. |
| Lip-sync video generation | Local GPU model (not yet installed) | MuseTalk is an open implementation; it needs a GPU and several separately licensed model dependencies. Check each license before use. |

The Gemini model names and language coverage above follow Google's [transcription model card](https://ai.google.dev/gemini-api/docs/models/gemini-3.5-transcribe), [transcription guide](https://ai.google.dev/gemini-api/docs/transcribe), [TTS language table](https://ai.google.dev/gemini-api/docs/speech-generation#supported-languages), and [pricing page](https://ai.google.dev/gemini-api/docs/pricing). Gemini is a hosted closed-weight service, not an open-source model.

## Free local alternatives

These models avoid hosted inference fees after downloading, but require installation, disk space, compute and sometimes separate gated access. The local runtimes are not wired into this Node app yet.

| Field | Project to evaluate | Notes |
| --- | --- | --- |
| Roman Kannada ↔ Kannada script | [AI4Bharat IndicXlit](https://github.com/AI4Bharat/IndicXlit) | Supports Kannada both ways; repository says code and models are MIT licensed. |
| Kannada translation | [AI4Bharat IndicTrans2](https://github.com/AI4Bharat/IndicTrans2) | Supports Kannada and other scheduled languages; model checkpoints publish an MIT license. |
| Text language identification | [AI4Bharat IndicLID](https://github.com/AI4Bharat/IndicLID) | Includes Kannada native and romanized text; code and models publish an MIT license. |
| Kannada NER | [AI4Bharat IndicNER](https://huggingface.co/ai4bharat/IndicNER) | Kannada is supported; model files are gated behind accepting the current Hugging Face terms and signing in. |
| Kannada ASR | [AI4Bharat IndicConformerASR](https://github.com/AI4Bharat/IndicConformerASR) | Supports all 22 scheduled Indian languages; its repository lists an MIT license and a NeMo-based setup. |
| Kannada TTS | [AI4Bharat Indic-TTS](https://github.com/AI4Bharat/Indic-TTS) | Has Kannada voices. Requires the project's Python/PyTorch setup and downloaded checkpoints. |
| Kannada voice cloning | [AI4Bharat IndicF5](https://github.com/AI4Bharat/IndicF5) | Kannada is supported; its model repository may require accepting the model terms and authenticating to download. Review the current model card and voice-consent rules. |
| Printed Kannada OCR | [OpenKannada Kannada OCR](https://github.com/openkannada/kannada-ocr) | Open model for printed Kannada. It is not a substitute for tested handwriting and scene-text recognition. |
| Speaker recognition | [SpeechBrain speaker recognition](https://github.com/speechbrain/speechbrain) | ECAPA embeddings can compare voice samples. Verify the exact checkpoint's license and do not use as sole biometric authentication. |
| Lip-sync | [MuseTalk](https://github.com/TMElyralab/MuseTalk) | Code/model are open under its stated terms, but dependencies have separate licenses and practical GPU requirements. |

For a no-install tryout, use the current [AI4Bharat models playground](https://models.ai4bharat.org/) where a public demo exists for the task. Public demos can change, have their own limits, and do not provide this app with an API key.

## Features and honest limits

| Feature | Input | Gemini route / current limit |
| --- | --- | --- |
| Transliteration | Text, direction | Converts between romanized Kannada and Kannada script. |
| Translation | Text, language pair | General model translation; review before relying on it. |
| Text language detection | Text | Model prediction of language and script. |
| Names and places (NER) | Text | Model-extracted person, location and organization names. |
| Speech to text (ASR) | Audio | Dedicated transcription model; supported file formats depend on model docs. |
| Text to speech (TTS) | Text | Kannada-capable prebuilt voice. |
| Speech translation | Audio, direction | Transcription, text translation and generated speech. |
| Audio language detection | Audio | General model classification; validate ambiguous or mixed speech. |
| Who spoke when | Audio | Dedicated transcription model's speaker annotations; limitations apply. |
| Language timeline | Audio | Approximate model-generated segments, not a specialist diarization result. |
| Find a spoken keyword | Audio and keyword | Searches the recognized transcript, so missed words can cause false negatives. |
| Read text in an image (OCR) | Image, text type | General vision-language recognition; handwritten and scene text may be less reliable. |
| Match speech to a face (lip-sync) | Video and audio | Hidden from the interface until local MuseTalk integration is configured. |
| Save a voice profile | Audio | Hidden until local speaker-recognition integration is configured. |
| Verify a voice | Audio and profile ID | Hidden until local speaker-recognition integration is configured. |
| Speak in a sample voice | Voice sample and text | Hidden until local IndicF5 integration is configured. |

The status badge means a route is configured, not that free quota remains or output is correct. A model can make mistakes; ask a Kannada speaker to review important translations, transcripts and OCR. Voice and face tools require permission from the people represented.

## Environment variables

| Variable | Purpose | Default |
| --- | --- | --- |
| `GEMINI_API_KEY` | Server-side API authentication | Required for hosted fallback |
| `GEMINI_MODEL` | Text and general multimodal tasks | `gemini-3.5-flash-lite` |
| `GEMINI_TRANSCRIBE_MODEL` | ASR and speaker diarization | `models/gemini-3.5-transcribe` |
| `GEMINI_TTS_MODEL` | Speech generation | `gemini-3.8-flash-lite-tts` |
| `GEMINI_VOICE` | Prebuilt speech voice | `Kore` |
| `PORT` | Local server port | `3000` |
| `GEMINI_TIMEOUT_MS` | Provider request timeout | `45000` ms |
| `MAX_UPLOAD_BYTES` | Per-file audio/image/video cap | `8000000` bytes |

## Student and community contributions

AI4Bharat releases models, datasets, code and evaluation work so researchers, students and builders can inspect and extend Indian-language technology. “Open source” does not mean every model has the same license or that hosting and inference cost nothing. Check the license and terms for each repository and checkpoint.

Begin with a Kannada bug report, documentation fix, translation, reproducible evaluation example, or consented data-quality review. Then choose a repository from [AI4Bharat on GitHub](https://github.com/AI4Bharat), read its README, license and contribution guide, and open a focused issue or pull request. Do not upload personal voice or face data without consent.

## Manual setup checklist

- [ ] Create a Gemini API key in Google AI Studio and confirm free-tier access. Do not enable billing.
- [ ] Copy `.env.example` to `.env`, paste the key into `GEMINI_API_KEY`, and restart the Node server.
- [ ] Try one short example each for translation, ASR, TTS and OCR; check the AI Studio rate limits if calls fail.
- [ ] Confirm which models are enabled in `/api/status`; the UI keeps unsupported local-model tools disabled.
- [ ] If implementing local features, install one runtime at a time, review model/dependency licenses, and test with consented Kannada samples.
- [ ] Keep the API key private and avoid sending sensitive content on a free hosted tier.
