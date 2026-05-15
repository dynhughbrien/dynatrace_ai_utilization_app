import { queryExecutionClient } from "@dynatrace-sdk/client-query";

export type Timeframe = "24h" | "7d";

export type ProviderCalls = { provider: string; calls: number };
export type MetricKeyCount = { metricKey: string; datapoints: number };

export type LogModelRow = {
  model: string;
  provider: string;
  records: number;
  errors: number;
  warns: number;
  errorRatePct: number;
};

export type OllamaHostRow = { host: string; records: number };

export type TraceModelRow = {
  service: string;
  provider: string;
  model: string;
  requests: number;
  errors: number;
  errorRatePct: number;
  p50Ms: number;
  p95Ms: number;
};

export type TraceTokenRow = {
  provider: string;
  model: string;
  calls: number;
  inputTokens: number;
  outputTokens: number;
};

export type RecentSpan = {
  startTime: string;
  service: string;
  spanName: string;
  status: string;
  provider: string;
  model: string;
  operation: string;
  durationMs: number;
  inputTokens: number;
  outputTokens: number;
};

export type RecentLlmLog = {
  timestamp: string;
  loglevel: string;
  host: string;
  container: string;
  namespace: string;
  logType: string;
  message: string;
};

export type AiUtilizationReport = {
  generatedAt: string;
  timeframe: Timeframe;
  score: number;
  scoreBreakdown: {
    metrics: number;
    logs: number;
    traces: number;
    diversity: number;
  };
  signals: {
    metrics: { totalDatapoints: number; topKeys: MetricKeyCount[] };
    logs: {
      genaiRecords: number;
      ollamaRecords: number;
      byModel: LogModelRow[];
      ollamaTopHosts: OllamaHostRow[];
      recent7d: RecentLlmLog[];
    };
    traces: {
      genaiSpans: number;
      byProvider: ProviderCalls[];
      byModel: TraceModelRow[];
      tokenUsage: TraceTokenRow[];
      recent7d: RecentSpan[];
    };
  };
  guardrail: {
    bedrockInterventions: number;
    azureContentFilterBlocks: number;
    riskScore: number;
  };
  tokens: {
    inputTokens: number;
    outputTokens: number;
  };
  errors: { source: string; message: string }[];
};

const TIMEFRAME_FROM: Record<Timeframe, string> = {
  "24h": "now() - 24h",
  "7d": "now() - 7d",
};

// DQL has no generic "any field starting with prefix" predicate, so we enumerate every
// known genai_* attribute (OTel GenAI semconv + common non-standard variants). A span is
// counted if ANY of these are non-null.
const GENAI_SPAN_ATTRS = [
  "genai_system",
  "genai_provider",
  "genai_operation_name",
  "genai_model",
  "genai_request_id",
  "genai_request_model",
  "genai_request_max_tokens",
  "genai_request_temperature",
  "genai_request_top_p",
  "genai_request_top_k",
  "genai_request_frequency_penalty",
  "genai_request_presence_penalty",
  "genai_request_stop_sequences",
  "genai_request_seed",
  "genai_response_id",
  "genai_response_model",
  "genai_response_finish_reasons",
  "genai_usage_input_tokens",
  "genai_usage_output_tokens",
  "genai_usage_total_tokens",
  "genai_usage_prompt_tokens",
  "genai_usage_completion_tokens",
  "genai_prompt",
  "genai_completion",
  "genai_token_type",
  "genai_openai_request_service_tier",
  "genai_openai_response_service_tier",
  "genai_openai_response_system_fingerprint",
  "genai_tool_name",
  "genai_tool_call_id",
  "genai_tool_type",
  "genai_agent_name",
  "genai_agent_id",
  "genai_agent_description",
  "genai_conversation_id",
  "genai_duration_ms",
];

// OTel GenAI canonical attribute names (dot-separated namespace). In DQL these need
// backtick quoting because the dots would otherwise be parsed as field access.
const GEN_AI_DOTTED_ATTRS = [
  "gen_ai.system",
  "gen_ai.provider",
  "gen_ai.operation.name",
  "gen_ai.request.model",
  "gen_ai.request.max_tokens",
  "gen_ai.request.temperature",
  "gen_ai.request.top_p",
  "gen_ai.request.top_k",
  "gen_ai.request.frequency_penalty",
  "gen_ai.request.presence_penalty",
  "gen_ai.request.stop_sequences",
  "gen_ai.request.seed",
  "gen_ai.response.id",
  "gen_ai.response.model",
  "gen_ai.response.finish_reasons",
  "gen_ai.usage.input_tokens",
  "gen_ai.usage.output_tokens",
  "gen_ai.usage.total_tokens",
  "gen_ai.prompt",
  "gen_ai.completion",
  "gen_ai.token.type",
  "gen_ai.openai.request.service_tier",
  "gen_ai.openai.response.service_tier",
  "gen_ai.openai.response.system_fingerprint",
  "gen_ai.tool.name",
  "gen_ai.tool.call.id",
  "gen_ai.tool.type",
  "gen_ai.agent.name",
  "gen_ai.agent.id",
  "gen_ai.agent.description",
  "gen_ai.conversation.id",
];

const GENAI_FILTER = [
  ...GENAI_SPAN_ATTRS.map((a) => `isNotNull(${a})`),
  ...GEN_AI_DOTTED_ATTRS.map((a) => `isNotNull(\`${a}\`)`),
].join(" or ");

// Authoritative Ollama / on-prem LLM log marker (user convention). OR'd with
// container/process-name fallback so other tenants without log_type still match.
const LLM_LOG_FILTER = `matchesValue(log_type, "llm.log")`;
const OLLAMA_LOG_FILTER = `${LLM_LOG_FILTER}
    or contains(lower(coalesce(k8s.container.name, container.name, process.name, "")), "ollama")`;

const KNOWN_PROVIDER_HOSTS = [
  { match: "bedrock", label: "AWS Bedrock" },
  { match: "openai.azure.com", label: "Azure OpenAI" },
  { match: "openai.com", label: "OpenAI" },
  { match: "aiplatform.googleapis.com", label: "Vertex AI" },
  { match: "anthropic", label: "Anthropic" },
  { match: "ollama", label: "Ollama (on-prem)" },
];

// Per-query budget. The platform caps total function execution at 120s, so each
// of the ~14 parallel queries must fail fast rather than hang in the polling loop.
const QUERY_BUDGET_MS = 30_000;

async function runQuery(query: string): Promise<Record<string, unknown>[]> {
  const deadline = Date.now() + QUERY_BUDGET_MS;
  const remaining = () => Math.max(1_000, deadline - Date.now());

  const start = await queryExecutionClient.queryExecute({
    body: { query, requestTimeoutMilliseconds: remaining() },
  });

  let state = start.state;
  let records = start.result?.records ?? [];
  const token = start.requestToken;

  while (state === "RUNNING" || state === "NOT_STARTED") {
    if (!token) break;
    if (Date.now() >= deadline) {
      throw new Error(`Query exceeded ${QUERY_BUDGET_MS}ms budget (state=${state})`);
    }
    const poll = await queryExecutionClient.queryPoll({
      requestToken: token,
      requestTimeoutMilliseconds: remaining(),
    });
    state = poll.state;
    records = poll.result?.records ?? records;
  }

  if (state !== "SUCCEEDED") {
    throw new Error(`Query did not succeed (state=${state})`);
  }
  return records as Record<string, unknown>[];
}

function num(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

function str(value: unknown): string {
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return "";
}

function clamp(value: number, max: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.min(value, max);
}

function classifyProvider(target: string): string {
  const lower = target.toLowerCase();
  for (const { match, label } of KNOWN_PROVIDER_HOSTS) {
    if (lower.includes(match)) return label;
  }
  return "Other";
}

export default async function (payload: { timeframe?: Timeframe } = {}): Promise<AiUtilizationReport> {
  const timeframe: Timeframe = payload?.timeframe === "7d" ? "7d" : "24h";
  const from = TIMEFRAME_FROM[timeframe];
  const errors: AiUtilizationReport["errors"] = [];

  // Metrics discovery is the slowest query in the pipeline. To stay within the
  // 30s per-query budget we (a) use startsWith on stable AI namespace prefixes
  // so Grail can prune by metric-catalog index instead of full-scanning every
  // series, and (b) cap discovery at a 1h window — long enough to detect any
  // active AI emitter (Bedrock/Azure publish per-minute), but small enough to
  // stay fast even on busy tenants. The score saturates at 30k datapoints
  // which is easily reached in 1h on any active stack, so accuracy is preserved.
  const metricKeysQuery = `
    fetch metric.series, from: now() - 1h
    | filter startsWith(metric.key, "aws.bedrock.")
        or startsWith(metric.key, "azure.cognitive.openai.")
        or startsWith(metric.key, "cloud.googleapis.com/aiplatform.")
        or startsWith(metric.key, "gen_ai.")
        or startsWith(metric.key, "genai.")
        or startsWith(metric.key, "openai.")
    | summarize datapoints = count(), by: {metric.key}
    | sort datapoints desc
    | limit 25
  `;

  const logsQuery = `
    fetch logs, from: ${from}
    | filter ${LLM_LOG_FILTER}
        or isNotNull(genai_model)
        or isNotNull(genai_provider)
        or isNotNull(genai_system)
        or isNotNull(genai_request_model)
    | summarize records = count()
  `;

  const ollamaLogsQuery = `
    fetch logs, from: ${from}
    | filter ${OLLAMA_LOG_FILTER}
    | summarize records = count()
  `;

  const spansQuery = `
    fetch spans, from: ${from}
    | filter ${GENAI_FILTER}
    | summarize spans = count()
  `;

  const spansByProviderQuery = `
    fetch spans, from: ${from}
    | fieldsAdd target = lower(coalesce(http.url, server.address, db.system, span.name, ""))
    | filter contains(target, "bedrock")
        or contains(target, "openai.azure.com")
        or contains(target, "openai.com")
        or contains(target, "aiplatform.googleapis.com")
        or contains(target, "anthropic")
        or contains(target, "ollama")
    | summarize calls = count(), by: {target}
    | sort calls desc
    | limit 50
  `;

  const tokensQuery = `
    fetch spans, from: ${from}
    | filter isNotNull(genai_usage_input_tokens) or isNotNull(genai_usage_output_tokens)
        or isNotNull(\`gen_ai.usage.input_tokens\`) or isNotNull(\`gen_ai.usage.output_tokens\`)
    | fieldsAdd
        in_tokens  = toLong(coalesce(genai_usage_input_tokens, \`gen_ai.usage.input_tokens\`, 0)),
        out_tokens = toLong(coalesce(genai_usage_output_tokens, \`gen_ai.usage.output_tokens\`, 0))
    | summarize
        total_in_tokens  = sum(in_tokens),
        total_out_tokens = sum(out_tokens)
  `;

  const bedrockGuardrailQuery = `
    timeseries blocked = sum(aws.bedrock.guardrails.invocations_intervened),
      from: ${from}, interval: 1h
    | fieldsAdd total_blocked = arraySum(blocked)
    | summarize interventions = sum(total_blocked)
  `;

  const azureFilterQuery = `
    timeseries blocked = sum(azure.cognitive.openai.content_filtered_requests),
      from: ${from}, interval: 1h
    | fieldsAdd total_blocked = arraySum(blocked)
    | summarize blocks = sum(total_blocked)
  `;

  const logsByModelQuery = `
    fetch logs, from: ${from}
    | filter ${LLM_LOG_FILTER}
        or isNotNull(genai_model)
        or isNotNull(genai_request_model)
    | fieldsAdd
        model    = coalesce(genai_model, genai_request_model, "unknown"),
        provider = coalesce(genai_provider, genai_system, "unknown")
    | summarize
        records = count(),
        errors  = countIf(loglevel == "ERROR"),
        warns   = countIf(loglevel == "WARN"),
        by: {model, provider}
    | fieldsAdd error_rate_pct = if(records > 0, (errors * 100.0) / records, else: 0)
    | sort records desc
    | limit 25
  `;

  const ollamaHostsQuery = `
    fetch logs, from: ${from}
    | filter ${OLLAMA_LOG_FILTER}
    | summarize records = count(), by: {host = coalesce(host.name, k8s.node.name, "unknown")}
    | sort records desc
    | limit 20
  `;

  const spansByModelQuery = `
    fetch spans, from: ${from}
    | filter ${GENAI_FILTER}
    | fieldsAdd
        provider = coalesce(genai_system, genai_provider, \`gen_ai.system\`, \`gen_ai.provider\`, "unknown"),
        model    = coalesce(genai_request_model, genai_response_model, genai_model,
                            \`gen_ai.request.model\`, \`gen_ai.response.model\`, "unknown")
    | summarize
        requests = count(),
        errors   = countIf(span.status_code == "ERROR"),
        p50_ms   = percentile(duration / 1000000, 50),
        p95_ms   = percentile(duration / 1000000, 95),
        by: {service.name, provider, model}
    | fieldsAdd error_rate_pct = if(requests > 0, (errors * 100.0) / requests, else: 0)
    | sort requests desc
    | limit 25
  `;

  // Canonical "llm.log" capture — ports the user's smart Log-message extraction:
  // tries common JSON shapes (msg / message / @m / textPayload / protoPayload / ...),
  // and a 'msg=' / 'message=' key/value parse, before falling back to raw content.
  const recentLlmLogs7dQuery = `
    fetch logs, from: now() - 7d
    | filter matchesValue(log_type, "llm.log")
    | fieldsAdd __attributes_array = array(msg, message, event, description, details)
    | fieldsAdd __log_message_attr = arrayFirst(iCollectArray(if(__attributes_array[] != "", __attributes_array[])))
    | parse content, "JSON:'__parsed_json'",
        parsingPrerequisite: isNull(__log_message_attr) and startsWith(content, "{")
    | fieldsAdd __json_fields_array = array(
        __parsed_json[\`message\`], __parsed_json[\`@message\`], __parsed_json[\`msg\`],
        __parsed_json[\`@mt\`], __parsed_json[\`@m\`], __parsed_json[\`body\`],
        __parsed_json[\`eventName\`], __parsed_json[\`textPayload\`][\`message\`],
        __parsed_json[\`textPayload\`], __parsed_json[\`protoPayload\`][\`@type\`],
        __parsed_json[\`protoPayload\`][\`message\`], __parsed_json[\`jsonPayload\`][\`message\`],
        __parsed_json[\`messageObject\`][\`message\`], __parsed_json[\`properties\`][\`message\`],
        __parsed_json[\`properties\`][\`statusMessage\`],
        __parsed_json[\`properties\`][\`status\`][\`additionalDetails\`],
        __parsed_json[\`properties\`][\`log\`], __parsed_json[\`properties\`][\`Log\`],
        __parsed_json[\`properties\`][\`Result\`],
        __parsed_json[\`content\`][\`detail\`][\`event\`],
        __parsed_json[\`Body\`][\`Value\`])
    | fieldsAdd \`Log message\` = toString(coalesce(__log_message_attr,
        arrayFirst(iCollectArray(if(__json_fields_array[] != "", __json_fields_array[])))))
    | parse coalesce(\`Log message\`, content),
        "(DATA (' '|SPACE))? ('msg'|'message'|'Message') '=' DQS:'__log_message_kv'",
        parsingPrerequisite: matchesValue(coalesce(\`Log message\`, content),
          {"*msg=*", "*message=*", "*Message=*"}, caseSensitive: true)
    | fieldsAdd \`Log message\` = coalesce(__log_message_kv, \`Log message\`, content)
    | fieldsRemove __parsed_json, __log_message_attr, __log_message_kv,
                   __attributes_array, __json_fields_array
    | fields timestamp, loglevel, log_type,
             host.name, k8s.container.name, k8s.namespace.name, \`Log message\`
    | sort timestamp desc
    | limit 200
  `;

  const recentSpans7dQuery = `
    fetch spans, from: now() - 7d
    | filter ${GENAI_FILTER}
    | fieldsAdd
        provider     = coalesce(genai_system, genai_provider, \`gen_ai.system\`, \`gen_ai.provider\`, "unknown"),
        model        = coalesce(genai_request_model, genai_response_model, genai_model,
                                \`gen_ai.request.model\`, \`gen_ai.response.model\`, "unknown"),
        operation    = coalesce(genai_operation_name, \`gen_ai.operation.name\`, span.name, "unknown"),
        duration_ms  = duration / 1000000,
        in_tokens    = toLong(coalesce(genai_usage_input_tokens, \`gen_ai.usage.input_tokens\`, 0)),
        out_tokens   = toLong(coalesce(genai_usage_output_tokens, \`gen_ai.usage.output_tokens\`, 0))
    | fields start_time, service.name, span.name, span.status_code,
             provider, model, operation, duration_ms, in_tokens, out_tokens
    | sort start_time desc
    | limit 200
  `;

  const tokenUsageByModelQuery = `
    fetch spans, from: ${from}
    | filter isNotNull(genai_usage_input_tokens) or isNotNull(genai_usage_output_tokens)
        or isNotNull(\`gen_ai.usage.input_tokens\`) or isNotNull(\`gen_ai.usage.output_tokens\`)
    | fieldsAdd
        in_tokens  = toLong(coalesce(genai_usage_input_tokens, \`gen_ai.usage.input_tokens\`, 0)),
        out_tokens = toLong(coalesce(genai_usage_output_tokens, \`gen_ai.usage.output_tokens\`, 0)),
        provider   = coalesce(genai_system, genai_provider, \`gen_ai.system\`, \`gen_ai.provider\`, "unknown"),
        model      = coalesce(genai_request_model, genai_model, \`gen_ai.request.model\`, "unknown")
    | summarize
        calls = count(),
        total_in_tokens  = sum(in_tokens),
        total_out_tokens = sum(out_tokens),
        by: {provider, model}
    | sort total_out_tokens desc
    | limit 25
  `;

  async function safeRun<T>(source: string, fn: () => Promise<T>, fallback: T): Promise<T> {
    try {
      return await fn();
    } catch (err) {
      errors.push({ source, message: err instanceof Error ? err.message : String(err) });
      return fallback;
    }
  }

  const [
    metricKeys,
    genaiLogs,
    ollamaLogs,
    genaiSpans,
    spanProviderRows,
    tokens,
    bedrockInterventions,
    azureContentFilterBlocks,
    logsByModel,
    ollamaTopHosts,
    tracesByModel,
    traceTokenUsage,
    recentLlmLogs7d,
    recentSpans7d,
  ] = await Promise.all([
    safeRun(
      "metrics",
      async () => {
        const rows = await runQuery(metricKeysQuery);
        return rows.map((row) => ({
          metricKey: str(row["metric.key"]),
          datapoints: num(row.datapoints),
        }));
      },
      [] as MetricKeyCount[],
    ),
    safeRun("logs", async () => num((await runQuery(logsQuery))[0]?.records), 0),
    safeRun("logs.ollama", async () => num((await runQuery(ollamaLogsQuery))[0]?.records), 0),
    safeRun("traces", async () => num((await runQuery(spansQuery))[0]?.spans), 0),
    safeRun(
      "traces.providers",
      () => runQuery(spansByProviderQuery),
      [] as Record<string, unknown>[],
    ),
    safeRun(
      "traces.tokens",
      async () => {
        const row = (await runQuery(tokensQuery))[0] ?? {};
        return {
          inputTokens: num(row.total_in_tokens),
          outputTokens: num(row.total_out_tokens),
        };
      },
      { inputTokens: 0, outputTokens: 0 },
    ),
    safeRun(
      "guardrail.bedrock",
      async () => num((await runQuery(bedrockGuardrailQuery))[0]?.interventions),
      0,
    ),
    safeRun(
      "guardrail.azure",
      async () => num((await runQuery(azureFilterQuery))[0]?.blocks),
      0,
    ),
    safeRun(
      "logs.byModel",
      async () => {
        const rows = await runQuery(logsByModelQuery);
        return rows.map<LogModelRow>((row) => ({
          model: str(row.model) || "unknown",
          provider: str(row.provider) || "unknown",
          records: num(row.records),
          errors: num(row.errors),
          warns: num(row.warns),
          errorRatePct: num(row.error_rate_pct),
        }));
      },
      [] as LogModelRow[],
    ),
    safeRun(
      "logs.ollama.hosts",
      async () => {
        const rows = await runQuery(ollamaHostsQuery);
        return rows.map<OllamaHostRow>((row) => ({
          host: str(row.host) || "unknown",
          records: num(row.records),
        }));
      },
      [] as OllamaHostRow[],
    ),
    safeRun(
      "traces.byModel",
      async () => {
        const rows = await runQuery(spansByModelQuery);
        return rows.map<TraceModelRow>((row) => ({
          service: str(row["service.name"]) || "unknown",
          provider: str(row.provider) || "unknown",
          model: str(row.model) || "unknown",
          requests: num(row.requests),
          errors: num(row.errors),
          errorRatePct: num(row.error_rate_pct),
          p50Ms: num(row.p50_ms),
          p95Ms: num(row.p95_ms),
        }));
      },
      [] as TraceModelRow[],
    ),
    safeRun(
      "traces.tokensByModel",
      async () => {
        const rows = await runQuery(tokenUsageByModelQuery);
        return rows.map<TraceTokenRow>((row) => ({
          provider: str(row.provider) || "unknown",
          model: str(row.model) || "unknown",
          calls: num(row.calls),
          inputTokens: num(row.total_in_tokens),
          outputTokens: num(row.total_out_tokens),
        }));
      },
      [] as TraceTokenRow[],
    ),
    safeRun(
      "logs.recent7d",
      async () => {
        const rows = await runQuery(recentLlmLogs7dQuery);
        return rows.map<RecentLlmLog>((row) => ({
          timestamp: str(row.timestamp),
          loglevel: str(row.loglevel) || "INFO",
          host: str(row["host.name"]) || "unknown",
          container: str(row["k8s.container.name"]) || "",
          namespace: str(row["k8s.namespace.name"]) || "",
          logType: str(row.log_type) || "llm.log",
          message: str(row["Log message"]),
        }));
      },
      [] as RecentLlmLog[],
    ),
    safeRun(
      "traces.recent7d",
      async () => {
        const rows = await runQuery(recentSpans7dQuery);
        return rows.map<RecentSpan>((row) => ({
          startTime: str(row.start_time),
          service: str(row["service.name"]) || "unknown",
          spanName: str(row["span.name"]) || "unknown",
          status: str(row["span.status_code"]) || "UNSET",
          provider: str(row.provider) || "unknown",
          model: str(row.model) || "unknown",
          operation: str(row.operation) || "unknown",
          durationMs: num(row.duration_ms),
          inputTokens: num(row.in_tokens),
          outputTokens: num(row.out_tokens),
        }));
      },
      [] as RecentSpan[],
    ),
  ]);

  const providerTotals = new Map<string, number>();
  for (const row of spanProviderRows) {
    const provider = classifyProvider(str(row.target));
    providerTotals.set(provider, (providerTotals.get(provider) ?? 0) + num(row.calls));
  }
  const byProvider: ProviderCalls[] = [...providerTotals.entries()]
    .map(([provider, calls]) => ({ provider, calls }))
    .sort((a, b) => b.calls - a.calls);

  const totalMetricDatapoints = metricKeys.reduce((sum, k) => sum + k.datapoints, 0);

  // Score (1–100). Weights chosen so traces dominate (most direct AI signal),
  // metrics + logs are secondary, and provider diversity nudges multi-stack envs.
  const metricsPts = clamp(totalMetricDatapoints / 1000, 30);
  const logsPts = clamp((genaiLogs + ollamaLogs) / 500, 25);
  const tracesPts = clamp(genaiSpans / 200, 35);
  const distinctProviders = byProvider.filter((p) => p.calls > 0).length;
  const diversityPts = clamp(distinctProviders * 2, 10);
  const score = Math.round(metricsPts + logsPts + tracesPts + diversityPts);

  const riskScore = Math.round(clamp(bedrockInterventions + azureContentFilterBlocks, 100));

  return {
    generatedAt: new Date().toISOString(),
    timeframe,
    score,
    scoreBreakdown: {
      metrics: Math.round(metricsPts),
      logs: Math.round(logsPts),
      traces: Math.round(tracesPts),
      diversity: Math.round(diversityPts),
    },
    signals: {
      metrics: { totalDatapoints: totalMetricDatapoints, topKeys: metricKeys.slice(0, 10) },
      logs: {
        genaiRecords: genaiLogs,
        ollamaRecords: ollamaLogs,
        byModel: logsByModel,
        ollamaTopHosts,
        recent7d: recentLlmLogs7d,
      },
      traces: {
        genaiSpans,
        byProvider,
        byModel: tracesByModel,
        tokenUsage: traceTokenUsage,
        recent7d: recentSpans7d,
      },
    },
    guardrail: {
      bedrockInterventions,
      azureContentFilterBlocks,
      riskScore,
    },
    tokens,
    errors,
  };
}
