# Kannada AI Lab

A Kannada-first, event-friendly showcase for existing Kannada language AI tools. The interface includes transliteration, Kannada–English translation, speech-to-text, text-to-speech, speech translation, and named-entity recognition. It does not generate open-ended answers.

## Requirements

- Node.js 20.12 or newer
- BHASHINI / ULCA account credentials and pipeline IDs for live model calls

No npm packages need to be installed.

## Run locally

1. Open a terminal in the project folder.
2. Copy the example environment file:

   ```powershell
   Copy-Item .env.example .env
   ```

   On macOS or Linux, use `cp .env.example .env`.

3. Edit `.env` and add the BHASHINI values described below.
4. Start the server:

   ```sh
   npm start
   ```

5. Open [http://localhost:3000](http://localhost:3000).

The port can be changed with `PORT` in `.env`.

## BHASHINI configuration

### Get your credentials and pipeline IDs

1. [Register for a BHASHINI account](https://dashboard.bhashini.co.in/user/register) as an organization or individual integrator.
2. Verify your email and wait for DIBD account approval.
3. After approval, open the [BHASHINI profile](https://meity-origin.ulcacontrib.org/profile) to copy your **User ID**, **ULCA API Key**, and **Inference API Key**.
4. Find pipeline IDs in the [BHASHINI model catalog](https://bhashini-developer-portal.bhashini.co.in/docs/get-started/models) or your dashboard. Choose IDs available to your account, then the app checks each one for the required task and language pair.

Set these values in the server-side `.env` file:

| Variable | Required | Description |
| --- | --- | --- |
| `BHASHINI_USER_ID` | Yes | Your BHASHINI / ULCA user ID. |
| `BHASHINI_ULCA_API_KEY` | Yes | ULCA key used for pipeline discovery and configuration. |
| `BHASHINI_PIPELINE_IDS` | Yes for live calls | Comma-separated pipeline IDs to check. Use IDs available to your account from the BHASHINI catalog or dashboard; the app does not assume a pipeline ID. |
| `BHASHINI_INFERENCE_API_KEY` | Optional if supplied by pipeline configuration | Inference key for compute calls. The server can use the key returned by BHASHINI pipeline configuration when this value is blank. |

Optional settings:

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `3000` | Local HTTP server port. |
| `BHASHINI_TIMEOUT_MS` | `25000` | Timeout for each BHASHINI request, in milliseconds. |
| `BHASHINI_MAX_AUDIO_BYTES` | `8000000` | Maximum accepted audio upload size in bytes. |

The server checks each candidate pipeline against the task and Kannada/English language direction before enabling that capability. Bidirectional tools are enabled only when both directions are supported. The NER demo is enabled only when a compatible Kannada NER service is available.

If credentials or a compatible pipeline are unavailable, the app remains usable in preview mode and does not show fabricated model results.

## Keep credentials private

Keep real values in `.env`. That file is ignored by Git. Do not put credentials in `public/` files or commit them. BHASHINI requests are made by the Node server, not directly by the browser.

## BHASHINI request flow

For enabled tools, the server discovers/checks candidate pipelines, requests the pipeline configuration, then sends inference to the callback URL and authorization key returned by BHASHINI. Task adapters normalize provider responses before the browser displays them.

- [Pipeline Search Call](https://bhashini-developer-portal.bhashini.co.in/docs/api/pipeline-search-call)
- [Pipeline Config Call](https://bhashini-developer-portal.bhashini.co.in/docs/api/pipeline-config-call)
- [Pipeline Compute Call](https://bhashini-developer-portal.bhashini.co.in/docs/api/pipeline-compute-call)
