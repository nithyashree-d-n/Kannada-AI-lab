# Copy-ready prompt: AI for Society demonstration

Create a clear, audience-friendly presentation for a live demonstration at an **“AI for Society”** event. The project is **Kannada AI Lab**, a Kannada-first interface that lets visitors explore existing language AI tasks. Explain AI4Bharat's Kannada-relevant open models and show the app's current Gemini API route plus local-model alternatives. It is a guided tour of tools, not a chatbot, a hardcoded FAQ, or a claim that this project created the models.

## Audience and outcome

- Audience: students, teachers, community members, and people who are curious about AI but may not code.
- Length: 10–12 minutes, 10–12 slides, with short speaker notes and a 2–3 minute live walkthrough.
- Main takeaway: people can use language tools to work in Kannada across text, speech, images, and video; students can inspect and contribute to open projects.
- Use plain language, Kannada examples, and explain acronyms (ASR, TTS, OCR, NER) the first time they appear.

## Story and slide plan

1. **Title — AI for Society: Kannada AI in everyday work**
   - Kannada AI Lab, presenter/event details as editable placeholders.
   - Start with the question: “What if digital tools could listen, read, and respond in the language we use every day?”

2. **The access gap**
   - Many services and digital resources are easier to use in dominant languages; language, script, literacy, and disability can become barriers.
   - Frame Kannada language AI as an accessibility and participation layer, not as a replacement for people or language experts.

3. **AI4Bharat: short history and mission**
   - 2019: AI4Bharat launched as an IIT Madras initiative focused on AI for India's needs.
   - 2022: the Nilekani Centre at AI4Bharat was launched at IIT Madras to advance Indian-language technology.
   - 2023: IndicTrans2 expanded open translation across the 22 scheduled Indian languages; mention its multilingual translation and public resources.
   - 2024: Chitralekha demonstrated an end-to-end video localization workflow using transcription, translation, subtitles, and voice-over.
   - 2026: AI4Bharat/Bodhan introduced recent Indic-Transcribe speech recognition and IndicOCR work. Label new/early access accurately; do not imply every capability is a stable public Kannada demo.
   - Keep dates brief. Verify dates and wording against linked primary sources before finalizing.

4. **What is open and why it matters**
   - Open datasets, code, models, demos, and evaluation materials let researchers and builders inspect, adapt, learn, and build on shared work.
   - This helps include local languages and communities that may be underrepresented in commercial products.
   - State that “open” does not automatically mean every hosted API is free, every model has the same license, or inference has no compute cost. Check each license and provider terms.

5. **The Kannada AI Lab tour: current task families**
   - Show the actual project UI, not a fictional app screen. It has Kannada/English UI language and light/dark theme toggles.
   - Text: transliteration, translation, text-language detection, named-entity recognition (names/places/organizations).
   - Speech/audio: speech-to-text, text-to-speech, speech translation, audio-language detection, “who spoke when” (speaker diarization), language timeline, keyword spotting.
   - Image/video: OCR for printed/handwritten/scene text (where supported), video/audio lip-sync alignment.
   - Voice identity: voice enrollment, verification, and sample-voice synthesis where the configured service supports them.
   - Explain that the app enables only tasks with a configured route. The current Gemini API route covers 12 tasks; speaker enrollment, speaker verification, voice cloning and lip-sync need separate local model integrations and remain disabled for now.

6. **Live walkthrough: start with text**
   - Demonstrate a Romanized Kannada phrase → Kannada script (transliteration), then a short Kannada ↔ English translation.
   - Make the distinction explicit: transliteration changes script; translation changes language and meaning.
   - Invite the audience to suggest a harmless, short example.

7. **Live walkthrough: speech and accessibility**
   - If the Gemini free-tier key is configured and the models are available, speak one short Kannada sentence and show speech-to-text, then type Kannada and play text-to-speech.
   - Describe speech translation as a pipeline: speech recognition → translation → speech generation.
   - Mention that audio quality, accents, noise, and the selected model affect results; ask a Kannada speaker to review important output.

8. **More capabilities: images, audio, and video**
   - Show OCR on a prepared Kannada image only if the current service and language coverage were confirmed.
   - Briefly introduce audio-language/speaker analysis and Chitralekha's subtitle/voice-over localization workflow.
   - Label estimated or experimental capabilities clearly. Speaker identity, voice cloning and lip-sync are not wired into the current app; name their local model alternatives only as future work. OCR results depend on image quality and should be checked.

9. **How this helps people in society**
   - Examples: a student listens to Kannada learning material; a teacher localizes an explainer video; a small business drafts multilingual customer information; a community group digitizes or searches printed Kannada material; a person types Kannada using Roman letters or uses voice input/output.
   - Present these as possible uses that require human checking, consent for voice data, and attention to privacy. Do not claim proven outcomes or provide generated public-service advice as fact.

10. **How anyone can try it as a free or low-cost tool**
   - Simplest no-code path: use public AI4Bharat demos/playground for available tasks; choose Kannada, enter a short phrase/audio sample, inspect the result, and compare it with a human-reviewed reference.
   - For the current app: create a Gemini API key in Google AI Studio, configure it in `.env` on the server, and use the listed free-tier models only while their quota is available. Do not enable billing. Explain that free quotas, model access and terms can change, and free-tier content may be used to improve the provider's products.
   - For no hosted API: evaluate open-weight AI4Bharat IndicTrans2 (translation), IndicConformer (ASR), Indic-TTS or IndicF5 (speech), and other task-specific models. Check exact model/dependency licenses, local compute needs and setup instructions; distinguish this future local setup from what is already wired into the app.
   - Show an easy checklist: Open demo → select task → choose Kannada direction → enter text/audio/image → run → review output → save/share only with permission.

11. **Students: how to contribute (small additional slide)**
   - Beginner path: try a demo; report a reproducible bug; improve docs/translations; test Kannada edge cases; help with consented, well-described data or evaluation; choose one AI4Bharat GitHub repository; read README/license/contribution guide; open an issue or focused pull request.
   - Add links: https://github.com/AI4Bharat and https://ai4bharat.iitm.ac.in/ .
   - Say that contribution rules and licenses differ by repository. Do not imply every student can upload training data directly.

12. **Close: language technology is shared work**
   - Invite the audience to test, review, and improve tools with Kannada speakers and domain experts.
   - End with one sentence: “AI becomes useful for society when people can access it, understand its limits, and help shape it.”

## Visual and factual requirements

- Use a warm, modern, accessible design with Kannada script displayed using a Kannada-capable font. Keep slide text short and readable from a distance.
- Use a small number of diagrams: model workflow (text/audio/image → task → result) and speech translation chain (ASR → translation → TTS). Use authentic screenshots only if supplied; otherwise use labeled placeholders and never fabricate output screenshots.
- Include speaker notes with what to say, what to click during the live demo, and one fallback if a live service fails.
- Keep the contribution slide brief and secondary to the public demonstration.
- Cite factual claims on the slide or in notes with direct links to primary sources. Prefer AI4Bharat/IIT Madras, official GitHub repositories, Google AI documentation and official model pages. Check current demo access, language coverage, release status, free quotas and licenses on the day the deck is made.
- Useful starting sources:
  - AI4Bharat overview: https://ai4bharat.iitm.ac.in/
  - AI4Bharat models playground: https://models.ai4bharat.org/
  - IndicTrans2: https://github.com/AI4Bharat/IndicTrans2
  - IndicXlit: https://github.com/AI4Bharat/IndicXlit
  - Chitralekha: https://ai4bharat.iitm.ac.in/blog/chitralekha/
  - Recent IndicOCR: https://ai4bharat.iitm.ac.in/blog/bodhan-ocr/
  - Recent Indic-Transcribe: https://ai4bharat.iitm.ac.in/blog/bodhan-asr/
  - Gemini API pricing and free tier: https://ai.google.dev/gemini-api/docs/pricing
  - Gemini API key setup: https://ai.google.dev/gemini-api/docs/get-started
  - Gemini 3.5 Transcribe: https://ai.google.dev/gemini-api/docs/models/gemini-3.5-transcribe
  - Gemini TTS language support: https://ai.google.dev/gemini-api/docs/speech-generation#supported-languages
- Do not invent statistics, licenses, prices, performance claims, or Kannada support. If a fact cannot be verified, omit it or label it as something to confirm before presenting.

Deliver an editable presentation with concise slide content, a sources slide or source footnotes, and speaker notes for the live walkthrough.
