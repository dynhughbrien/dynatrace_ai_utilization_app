# Dynatrace AI Utilization

A Dynatrace AppEngine app that measures **how much AI is running on a tenant** by detecting and quantifying AI signals across **Metrics, Logs, and Traces** in Grail. Results are rolled up into a single utilization score (1–100) plus per-signal breakdowns, token usage, and guardrail risk.

## What it shows

The app produces an AI Utilization Report covering:

- **Overall score (1–100)** — weighted blend of signal presence and volume.
- **Score breakdown** — separate contributions from metrics, logs, traces, and provider diversity.
- **Metric signals** — top AI-related metric keys and their datapoint volume.
- **Log signals** — `llm.log` records and on-prem `ollama` activity, broken down by model and host.
- **Trace signals** — spans carrying OTel GenAI attributes, broken down by service, provider, and model, with p50/p95 latency.
- **Token usage** — aggregate input/output token counts per provider and model.
- **Guardrails** — Bedrock interventions and Azure OpenAI content-filter blocks, surfaced as a risk score.
- **Recent activity** — last 200 GenAI spans and last 200 `llm.log` records over 7 days.

## What counts as "AI"

| Source                  | Signal  | Identifier                                                                          |
| ----------------------- | ------- | ----------------------------------------------------------------------------------- |
| AWS Bedrock             | Metrics | `aws.bedrock.invocations`, `aws.bedrock.input_tokens`, `aws.bedrock.guardrails.*`   |
| Azure OpenAI            | Metrics | `azure.cognitive.openai.*`, content-filter blocks                                   |
| Google Vertex AI        | Metrics | `cloud.googleapis.com/aiplatform.*`                                                 |
| OTel GenAI semconv      | Metrics | `gen_ai.*`, `genai.*`                                                               |
| Ollama (on-prem) / LLMs | Logs    | `log_type == "llm.log"`, or container/process named `ollama` as fallback           |
| Any AI provider         | Traces  | Spans with `genai_*` / `gen_ai.*` attributes (OTel GenAI semantic conventions)      |

Span filter caveat: a span carrying a `genai_*` attribute isn't automatically a real LLM call — custom instrumentation can leak the attribute. The app cross-checks with destination URL / host patterns of known AI providers (`bedrock`, `openai.azure.com`, `openai.com`, `aiplatform.googleapis.com`, `anthropic`, `ollama`) before counting a span as an AI call.

## Scoring formula

The score (out of 100) is the sum of four weighted contributions:

| Component  | Source                                        | Max points | Saturation point                  |
| ---------- | --------------------------------------------- | ---------- | --------------------------------- |
| Metrics    | AI-namespace metric datapoints (1h discovery) | 30         | 30,000 datapoints                 |
| Logs       | `genai_*` log records + Ollama records (24h)  | 25         | 12,500 records                    |
| Traces     | GenAI spans (24h)                             | 35         | 7,000 spans                       |
| Diversity  | Distinct AI providers detected                | 10         | 5+ providers                      |

Weights favor traces (the most direct AI signal) and reward multi-stack environments via diversity.

## Architecture

Two-layer Dynatrace App built on the `dt-app` toolkit:

- **UI** (`ui/`) — React 18 + TypeScript. Entry `ui/main.tsx` → `ui/app/App.tsx`. Strato design system; routing via `react-router-dom`.
- **Backend function** (`api/compute-ai-score.function.ts`) — single serverless function that fans out ~14 DQL queries in parallel (each capped at 30s) and returns a typed `AiUtilizationReport`. Called from the UI via `useAppFunction`.
- **Reference DQL** (`queries/`) — annotated snippets that document what counts as an AI signal. The function is the source of truth; the snippets are kept for review and exploration.

Data access uses Grail via `@dynatrace-sdk/client-query`. App scopes are declared in `app.config.json`:

- `storage:logs:read` — log queries
- `storage:metrics:read` — metric queries
- `storage:spans:read` — span / trace queries
- `storage:buckets:read` — bucket enumeration

## Running locally

| Task             | Command                       | Notes                                                  |
| ---------------- | ----------------------------- | ------------------------------------------------------ |
| Dev server       | `npm run start`               | `dt-app dev` — hot reload, auto-opens browser          |
| Build            | `npm run build`               | outputs to `dist/`                                     |
| Deploy           | `npm run deploy`              | targets `environmentUrl` in `app.config.json`          |
| Lint             | `npm run lint`                | `eslint .`                                             |
| New function     | `npm run create:function`     | scaffolds a serverless TS function under `api/`        |
| Uninstall        | `npm run uninstall`           | removes the app from the configured environment        |

Requires Node 22+ (or use `nvm use v24` — `dt-app` 1.9 + Vite 7 needs `require(esm)` support, which is unavailable on Node 20).

## Learn more

- [Dynatrace Developer Portal](https://dt-url.net/developers)
- [Strato design system](https://developer.dynatrace.com/design/about-strato-design-system/)
- [OpenTelemetry GenAI semantic conventions](https://opentelemetry.io/docs/specs/semconv/gen-ai/)
