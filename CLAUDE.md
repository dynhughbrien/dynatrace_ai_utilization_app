# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project intent

A **Dynatrace AppEngine** app that surfaces **AI utilization** on a tenant: presence and volume of AI signals across **Metrics, Logs, and Traces**, rolled up into an overall score (1–100) weighted by signal type. 

Secondary scores under consideration: token-utilization (cost proxy), unique-user count, and a guardrail-driven risk score.

Add a feature that supports Cost Utilization for a typical enviornment based upon the Cost of Management by Dynatrace. 
The cost of ingest and query of Dynatrace Data.

The retail rate card is : https://www.dynatrace.com/pricing/rate-card/
See the rate cards : [Rate Card CSV](./dynatrace_rate_card.csv)
See the rate cards : [Rate Card MD](./dynatrace_rate_card.md)

Create DQL that will track Ingest and Query rates to compute cost. 

## Dynatrace AppEngine Application Initialization
The repo was bootstrapped with the `dt-app` toolkit; the React/TS UI under `ui/` is the deliverable. The `queries/` directory holds reference DQL — these are the source of truth for what counts as an AI signal and should be ported into the UI via `useDql` rather than treated as a separate Python pipeline.


## Commands

| Task             | Command            | Notes                                                         |
| ---------------- | ------------------ | ------------------------------------------------------------- |
| Dev server       | `npm run start`    | `dt-app dev` — hot reload, auto-opens browser                 |
| Build            | `npm run build`    | outputs to `dist/`                                            |
| Deploy           | `npm run deploy`   | targets `environmentUrl` in `app.config.json`                 |
| Uninstall        | `npm run uninstall`| removes the app from the configured environment               |
| Lint             | `npm run lint`     | `eslint .` — no separate typecheck script, lint+tsc via build |
| New function     | `npm run create:function` | scaffolds a serverless app function under `api/`       |
| App-toolkit info | `npm run info`     | prints CLI / environment info                                 |

No test runner is wired up. If adding tests, propose the framework before scaffolding.

https://developer.dynatrace.com/design/about-strato-design-system/


## Architecture

**Two-layer Dynatrace App** (see `AGENTS.md` for the comprehensive Strato + SDK reference — read it before touching UI code or adding components):

- **UI** (`ui/`) — React 18 + TypeScript. Entry `ui/main.tsx` → `ui/app/App.tsx`. Routing via `react-router-dom`; routes are added in `App.tsx` and a matching nav item in `ui/app/components/Header.tsx`.
- **Backend functions** (`api/`) — not yet present. Serverless TS functions are added with `npm run create:function` and called from the UI via `useAppFunction`. Use these only when you need to call external URLs (third-party APIs) or perform work that shouldn't run in the browser.

**Data access** is via Grail + DQL. In UI code, prefer the `useDql` hook from `@dynatrace-sdk/react-hooks` (already imported in `ui/app/pages/Data.tsx`); fall back to `queryClient` from `@dynatrace-sdk/client-query` only when the hook doesn't fit (e.g. inside a backend function).

**App config** lives in `app.config.json`:
- `environmentUrl` points at the Dynatrace tenant to deploy/dev against.
- `scopes` declares the Grail permissions the app needs. Current scopes are only `storage:logs:read` and `storage:buckets:read` — adding queries against metrics or spans likely requires `storage:metrics:read` / `storage:spans:read` scopes here too.

**Strato design system** is mandatory for UI consistency. Always import from category subpaths (`@dynatrace/strato-components/layouts`, `.../typography`, `@dynatrace/strato-components-preview/charts`, etc.) — never from the package root. See `AGENTS.md` for the full component inventory and the `.d.ts` lookup pattern under `node_modules/@dynatrace/strato-components[-preview]/`.

## AI signal identifiers (domain knowledge)

These define what the app counts as "AI utilization." They drive every query in `queries/` and any new UI that builds the score:

| Source           | Signal  | Identifier                                                                          |
| ---------------- | ------- | ----------------------------------------------------------------------------------- |
| AWS Bedrock      | Metrics | `aws.bedrock.invocations`, `aws.bedrock.input_tokens`, `aws.bedrock.guardrails.*`   |
| Azure OpenAI     | Metrics | `azure.cognitive.openai.*`, content-filter blocks                                   |
| Google Vertex AI | Metrics | `cloud.googleapis.com/aiplatform.*`                                                 |
| Ollama (on-prem) | Logs    | `genai_*` log attrs; container/process name `ollama` as fallback                    |
| Any AI provider  | Traces  | span attrs starting with `genai_` (per OTel GenAI semconv)                          |

**Span filtering nuance:** a span carrying a `genai_*` attribute isn't automatically a real LLM call — custom instrumentation can leak the attribute onto unrelated spans. Cross-check with destination URL/host patterns of known AI providers before counting a span as an AI call.

Reference: <https://opentelemetry.io/docs/specs/semconv/gen-ai/>

## DQL reference queries
These were previously generated Queries that that was the base knowledge of the application

`queries/*.dql` are reference snippets, not an executable pipeline. Each file uses `// N) Title` section banners and covers one signal source:

```
queries/
  01_metrics_ingest.dql           Bedrock / Azure OpenAI / Vertex AI metric keys + per-model rollups
  02_logs_ingest.dql              genai_* log attrs + Ollama fallback
  03_traces_ingest.dql            spans with genai_* attrs, URL/host fallback
  04_query_usage.dql              dt.system.query_executions (NOT dt.audit.events — invalid on these tenants)
  05_ai_environment_overview.dql  consolidated view across signals
  06_summary_7d.dql               7-day rollup
```

When wiring a query into the UI, port the DQL text into a `useDql({ query: ... })` call rather than introducing a separate runner.

## Conventions

- Don't add Python runners, `tenants.json`, or `results/` plumbing — those belonged to a prior CLI-based version of this project and are not part of the AppEngine app. If you find references to them, treat them as stale.
- Don't commit specific customer tenant IDs into source. `app.config.json`'s `environmentUrl` is the one allowed place for an environment URL, since it's a dev-time deploy target.
- Before generating new DQL, load the `dynatrace:dt-dql-essentials` skill (it's listed in the skills inventory) to avoid syntax pitfalls.




## Other Areas of Interest 

https://github.com/dynatrace-oss/CustomerSuccess
