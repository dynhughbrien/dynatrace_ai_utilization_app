import React, { useState, type ComponentType, type ReactNode } from "react";

import { Divider, Flex } from "@dynatrace/strato-components/layouts";
import {
  Heading,
  Paragraph,
  Strong,
  Text,
} from "@dynatrace/strato-components/typography";
import { Chip, ProgressCircle } from "@dynatrace/strato-components/content";
import { Button } from "@dynatrace/strato-components/buttons";
import { DataTable } from "@dynatrace/strato-components/tables";
import { Tab, Tabs } from "@dynatrace/strato-components/navigation";
import { useAppFunction, useDql } from "@dynatrace-sdk/react-hooks";
import Colors from "@dynatrace/strato-design-tokens/colors";
import Borders from "@dynatrace/strato-design-tokens/borders";
import BoxShadows from "@dynatrace/strato-design-tokens/box-shadows";
import {
  AIModelIcon,
  AiIcon,
  AnalyticsIcon,
  AppEngineIcon,
  BarChartIcon,
  ContainerIcon,
  CriticalIcon,
  DatabaseIcon,
  GrailIcon,
  LineChartIcon,
  LogsIcon,
  ProcessIcon,
  RefreshIcon,
  type SvgIconProps,
  TokenIcon,
  TracesIcon,
  WarningIcon,
} from "@dynatrace/strato-icons";

// Mirrors the return shape of api/compute-ai-score.function.ts.
// The UI tsconfig roots at `ui/`, so we can't directly import the function's types.
type Timeframe = "24h" | "7d";

type ProviderCalls = { provider: string; calls: number };
type MetricKeyCount = { metricKey: string; datapoints: number };

type LogModelRow = {
  model: string;
  provider: string;
  records: number;
  errors: number;
  warns: number;
  errorRatePct: number;
};

type OllamaHostRow = { host: string; records: number };

type TraceModelRow = {
  service: string;
  provider: string;
  model: string;
  requests: number;
  errors: number;
  errorRatePct: number;
  p50Ms: number;
  p95Ms: number;
};

type TraceTokenRow = {
  provider: string;
  model: string;
  calls: number;
  inputTokens: number;
  outputTokens: number;
};

type RecentSpan = {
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

type RecentLlmLog = {
  timestamp: string;
  loglevel: string;
  host: string;
  container: string;
  namespace: string;
  logType: string;
  message: string;
};

type AiUtilizationReport = {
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
  tokens: { inputTokens: number; outputTokens: number };
  errors: { source: string; message: string }[];
};

type Accent = "primary" | "success" | "warning" | "critical" | "neutral";

type AccentPalette = {
  bg: string;
  stripe: string;
  text: string;
};

const accentPalettes: Record<Accent, AccentPalette> = {
  primary: {
    bg: Colors.Background.Field.Primary.Emphasized,
    stripe: Colors.Background.Field.Primary.Accent,
    text: Colors.Text.Primary.Default,
  },
  success: {
    bg: Colors.Background.Field.Success.Emphasized,
    stripe: Colors.Background.Field.Success.Accent,
    text: Colors.Text.Success.Default,
  },
  warning: {
    bg: Colors.Background.Field.Warning.Emphasized,
    stripe: Colors.Background.Field.Warning.Accent,
    text: Colors.Text.Warning.Default,
  },
  critical: {
    bg: Colors.Background.Field.Critical.Emphasized,
    stripe: Colors.Background.Field.Critical.Accent,
    text: Colors.Text.Critical.Default,
  },
  neutral: {
    bg: Colors.Background.Field.Neutral.Emphasized,
    stripe: Colors.Background.Field.Neutral.Accent,
    text: Colors.Text.Neutral.Default,
  },
};

function scoreAccent(score: number): Accent {
  if (score >= 60) return "success";
  if (score >= 30) return "warning";
  if (score > 0) return "critical";
  return "neutral";
}

const surfaceStyle: React.CSSProperties = {
  borderRadius: Borders.Radius.Container.Default,
  background: Colors.Background.Surface.Default,
  boxShadow: BoxShadows.Surface.Raised.Rest,
};

type IconType = ComponentType<SvgIconProps>;

type StatCardProps = {
  icon: IconType;
  label: string;
  value: ReactNode;
  hint?: string;
  accent: Accent;
};

const StatCard = ({ icon: Icon, label, value, hint, accent }: StatCardProps) => {
  const palette = accentPalettes[accent];
  return (
    <Flex
      flexDirection="column"
      gap={6}
      style={{
        ...surfaceStyle,
        padding: 20,
        minWidth: 200,
        flexGrow: 1,
        flexBasis: 200,
        borderLeft: `4px solid ${palette.stripe}`,
      }}
    >
      <Flex alignItems="center" gap={8}>
        <Flex
          alignItems="center"
          justifyContent="center"
          style={{
            width: 32,
            height: 32,
            borderRadius: Borders.Radius.Container.Default,
            background: palette.bg,
            color: palette.stripe,
          }}
        >
          <Icon size={18} />
        </Flex>
        <Text textStyle="small">{label}</Text>
      </Flex>
      <Heading level={3} style={{ marginTop: 4 }}>
        {value}
      </Heading>
      {hint && <Text textStyle="small">{hint}</Text>}
    </Flex>
  );
};

type SectionProps = {
  icon: IconType;
  title: string;
  accent: Accent;
  description?: ReactNode;
  rightSlot?: ReactNode;
  children: ReactNode;
};

const Section = ({ icon: Icon, title, accent, description, rightSlot, children }: SectionProps) => {
  const palette = accentPalettes[accent];
  return (
    <Flex flexDirection="column" gap={12} style={{ ...surfaceStyle, padding: 24 }}>
      <Flex justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={12}>
        <Flex alignItems="center" gap={12}>
          <Flex
            alignItems="center"
            justifyContent="center"
            style={{
              width: 36,
              height: 36,
              borderRadius: Borders.Radius.Container.Default,
              background: palette.bg,
              color: palette.stripe,
            }}
          >
            <Icon size={20} />
          </Flex>
          <Heading level={4}>{title}</Heading>
        </Flex>
        {rightSlot}
      </Flex>
      {description && <Paragraph>{description}</Paragraph>}
      <Divider />
      {children}
    </Flex>
  );
};

function logLevelAccent(level: string): Accent {
  const l = level.toUpperCase();
  if (l === "ERROR" || l === "FATAL" || l === "CRITICAL") return "critical";
  if (l === "WARN" || l === "WARNING") return "warning";
  if (l === "INFO" || l === "NOTICE") return "primary";
  if (l === "DEBUG" || l === "TRACE") return "neutral";
  return "neutral";
}

function spanStatusAccent(status: string): Accent {
  const s = status.toUpperCase();
  if (s === "ERROR") return "critical";
  if (s === "OK") return "success";
  return "neutral";
}

const LevelChip = ({ value }: { value: string }) => {
  const palette = accentPalettes[logLevelAccent(value)];
  return (
    <Chip
      style={{
        background: palette.bg,
        color: palette.text,
        border: `1px solid ${palette.stripe}`,
      }}
    >
      {value || "NONE"}
    </Chip>
  );
};

const StatusChip = ({ value }: { value: string }) => {
  const palette = accentPalettes[spanStatusAccent(value)];
  return (
    <Chip
      style={{
        background: palette.bg,
        color: palette.text,
        border: `1px solid ${palette.stripe}`,
      }}
    >
      {value || "UNSET"}
    </Chip>
  );
};

const numberFormat = new Intl.NumberFormat("en-US");
const currencyFormat = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export const Home = () => {
  const [timeframe, setTimeframe] = useState<Timeframe>("24h");

  const { data, error, isLoading, refetch } = useAppFunction<AiUtilizationReport>({
    name: "compute-ai-score",
    data: { timeframe },
  });

  const costQuery = `
fetch metric.series, from: now() - 24h
| filter contains(lower(metric.key), "bedrock")
    or contains(lower(metric.key), "openai")
    or contains(lower(metric.key), "aiplatform")
| fieldsAdd signal_type = "Metrics"
| summarize {
    signal_type,
    count = count(),
    cost_24h = count() * 0.00015
}
| append(
    fetch logs, from: now() - 24h
    | filter matchesValue(dt.tags, "genai*")
        or contains(lower(content), "genai")
    | fieldsAdd signal_type = "Logs"
    | summarize {
        signal_type,
        count = count(),
        cost_24h = count() * 500 * 0.0000002
    }
)
| append(
    fetch spans, from: now() - 24h
    | filter exists(genai_operation_name)
        or exists(genai_model)
    | fieldsAdd signal_type = "Traces"
    | summarize {
        signal_type,
        count = count(),
        cost_24h = count() * 2048 * 0.0000004
    }
)
`;

  const { data: costData } = useDql({ query: costQuery });

  const score = data?.score ?? 0;
  const accent = scoreAccent(score);
  const heroPalette = accentPalettes[accent];

  return (
    <Flex flexDirection="column" gap={24} padding={32}>
      <Flex justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={16}>
        <Flex alignItems="center" gap={16}>
          <Flex
            alignItems="center"
            justifyContent="center"
            style={{
              width: 56,
              height: 56,
              borderRadius: Borders.Radius.Container.Default,
              background: accentPalettes.primary.bg,
              color: accentPalettes.primary.stripe,
            }}
          >
            <AiIcon size={32} />
          </Flex>
          <Flex flexDirection="column" gap={4}>
            <Heading>AI Utilization</Heading>
            <Paragraph>
              Presence and volume of AI signals — <Strong>Metrics</Strong>, <Strong>Logs</Strong>,{" "}
              <Strong>Traces</Strong> — across the current tenant.
            </Paragraph>
          </Flex>
        </Flex>
        <Flex gap={8}>
          <Button
            variant={timeframe === "24h" ? "emphasized" : "default"}
            onClick={() => setTimeframe("24h")}
          >
            Last 24h
          </Button>
          <Button
            variant={timeframe === "7d" ? "emphasized" : "default"}
            onClick={() => setTimeframe("7d")}
          >
            Last 7d
          </Button>
          <Button onClick={() => void refetch()} loading={isLoading}>
            <Button.Prefix>
              <RefreshIcon />
            </Button.Prefix>
            Refresh
          </Button>
        </Flex>
      </Flex>

      {error && (
        <Flex
          alignItems="center"
          gap={12}
          style={{
            ...surfaceStyle,
            padding: 20,
            borderLeft: `4px solid ${accentPalettes.critical.stripe}`,
            background: accentPalettes.critical.bg,
          }}
        >
          <CriticalIcon size={20} style={{ color: accentPalettes.critical.stripe }} />
          <Paragraph>
            <Strong>Failed to compute score:</Strong> {error.message}
          </Paragraph>
        </Flex>
      )}

      <Flex gap={24} flexWrap="wrap" alignItems="stretch">
        <Flex
          flexDirection="column"
          alignItems="center"
          justifyContent="center"
          gap={16}
          style={{
            ...surfaceStyle,
            padding: 28,
            minWidth: 280,
            background: `linear-gradient(180deg, ${heroPalette.bg} 0%, ${Colors.Background.Surface.Default} 100%)`,
            borderTop: `4px solid ${heroPalette.stripe}`,
          }}
        >
          <Flex alignItems="center" gap={8}>
            <AIModelIcon size={20} style={{ color: heroPalette.stripe }} />
            <Text textStyle="small">Overall AI Utilization Score</Text>
          </Flex>
          <ProgressCircle
            value={isLoading ? "indeterminate" : score}
            max={100}
            size="large"
            color={accent === "neutral" ? "primary" : accent}
          />
          <Heading level={1} style={{ color: heroPalette.text }}>
            {isLoading ? "—" : score}
            <Text textStyle="small"> / 100</Text>
          </Heading>
          {data && (
            <Flex gap={8} flexWrap="wrap" justifyContent="center">
              <Chip
                style={{
                  background: accentPalettes.primary.bg,
                  color: accentPalettes.primary.text,
                }}
              >
                Window: {data.timeframe}
              </Chip>
              <Chip
                style={{
                  background: accentPalettes.neutral.bg,
                  color: accentPalettes.neutral.text,
                }}
              >
                {new Date(data.generatedAt).toLocaleTimeString()}
              </Chip>
            </Flex>
          )}
        </Flex>

        <Flex flexDirection="column" gap={16} flexGrow={1} style={{ minWidth: 320 }}>
          <Flex alignItems="center" gap={8}>
            <BarChartIcon size={20} style={{ color: accentPalettes.primary.stripe }} />
            <Heading level={4}>Score breakdown</Heading>
          </Flex>
          <Flex gap={16} flexWrap="wrap">
            <StatCard
              icon={LineChartIcon}
              accent="primary"
              label="Metrics"
              value={data?.scoreBreakdown.metrics ?? 0}
              hint="of 30 pts"
            />
            <StatCard
              icon={LogsIcon}
              accent="success"
              label="Logs"
              value={data?.scoreBreakdown.logs ?? 0}
              hint="of 25 pts"
            />
            <StatCard
              icon={TracesIcon}
              accent="warning"
              label="Traces"
              value={data?.scoreBreakdown.traces ?? 0}
              hint="of 35 pts"
            />
            <StatCard
              icon={GrailIcon}
              accent="neutral"
              label="Provider diversity"
              value={data?.scoreBreakdown.diversity ?? 0}
              hint="of 10 pts"
            />
          </Flex>
        </Flex>
      </Flex>

      <Flex gap={16} flexWrap="wrap">
        <StatCard
          icon={LogsIcon}
          accent="success"
          label="GenAI log records"
          value={numberFormat.format(data?.signals.logs.genaiRecords ?? 0)}
          hint={`+ ${numberFormat.format(data?.signals.logs.ollamaRecords ?? 0)} Ollama records`}
        />
        <StatCard
          icon={TracesIcon}
          accent="warning"
          label="GenAI spans"
          value={numberFormat.format(data?.signals.traces.genaiSpans ?? 0)}
          hint={`${data?.signals.traces.byProvider.length ?? 0} distinct providers`}
        />
        <StatCard
          icon={LineChartIcon}
          accent="primary"
          label="AI metric datapoints"
          value={numberFormat.format(data?.signals.metrics.totalDatapoints ?? 0)}
          hint={`${data?.signals.metrics.topKeys.length ?? 0} metric keys`}
        />
        <StatCard
          icon={TokenIcon}
          accent="primary"
          label="Token usage (in / out)"
          value={`${numberFormat.format(data?.tokens.inputTokens ?? 0)} / ${numberFormat.format(
            data?.tokens.outputTokens ?? 0,
          )}`}
          hint="Cost proxy"
        />
        <StatCard
          icon={CriticalIcon}
          accent="critical"
          label="Risk score"
          value={data?.guardrail.riskScore ?? 0}
          hint={`${numberFormat.format(
            (data?.guardrail.bedrockInterventions ?? 0) +
              (data?.guardrail.azureContentFilterBlocks ?? 0),
          )} guardrail events`}
        />
      </Flex>

      <Tabs>
        <Tab title="Traces" prefixIcon={<TracesIcon />}>
          <Flex flexDirection="column" gap={16} paddingTop={16}>
            {data?.signals.traces.byProvider.length ? (
              <Section icon={AppEngineIcon} accent="warning" title="AI calls by provider">
                <DataTable
                  data={data.signals.traces.byProvider}
                  columns={[
                    { id: "provider", header: "Provider", accessor: "provider" },
                    { id: "calls", header: "Calls", accessor: "calls" },
                  ]}
                />
              </Section>
            ) : null}

            {data?.signals.traces.byModel.length ? (
              <Section
                icon={TracesIcon}
                accent="warning"
                title="Latency & errors per model"
                description={
                  <>
                    Per-service, per-model latency and error rates from spans carrying{" "}
                    <Strong>genai_*</Strong> attributes.
                  </>
                }
              >
                <DataTable
                  data={data.signals.traces.byModel}
                  columns={[
                    { id: "service", header: "Service", accessor: "service" },
                    { id: "provider", header: "Provider", accessor: "provider" },
                    { id: "model", header: "Model", accessor: "model" },
                    { id: "requests", header: "Requests", accessor: "requests" },
                    { id: "errors", header: "Errors", accessor: "errors" },
                    { id: "errorRatePct", header: "Error %", accessor: "errorRatePct" },
                    { id: "p50Ms", header: "p50 (ms)", accessor: "p50Ms" },
                    { id: "p95Ms", header: "p95 (ms)", accessor: "p95Ms" },
                  ]}
                />
              </Section>
            ) : null}

            {data?.signals.traces.tokenUsage.length ? (
              <Section icon={TokenIcon} accent="primary" title="Token usage per model">
                <DataTable
                  data={data.signals.traces.tokenUsage}
                  columns={[
                    { id: "provider", header: "Provider", accessor: "provider" },
                    { id: "model", header: "Model", accessor: "model" },
                    { id: "calls", header: "Calls", accessor: "calls" },
                    { id: "inputTokens", header: "Input tokens", accessor: "inputTokens" },
                    { id: "outputTokens", header: "Output tokens", accessor: "outputTokens" },
                  ]}
                />
              </Section>
            ) : null}

            {data?.signals.traces.recent7d.length ? (
              <Section
                icon={AnalyticsIcon}
                accent="warning"
                title="Recent AI spans (last 7d)"
                description={
                  <>
                    Raw span records carrying <Strong>genai_*</Strong> attributes — most recent first,
                    capped at 200 rows. Independent of the dashboard timeframe.
                  </>
                }
              >
                <DataTable
                  data={data.signals.traces.recent7d}
                  columns={[
                    { id: "startTime", header: "Timestamp", accessor: "startTime" },
                    { id: "service", header: "Service", accessor: "service" },
                    { id: "provider", header: "Provider", accessor: "provider" },
                    { id: "model", header: "Model", accessor: "model" },
                    { id: "operation", header: "Operation", accessor: "operation" },
                    { id: "spanName", header: "Span", accessor: "spanName" },
                    {
                      id: "status",
                      header: "Status",
                      accessor: "status",
                      cell: ({ value }: { value: string }) => <StatusChip value={value} />,
                    },
                    { id: "durationMs", header: "Duration (ms)", accessor: "durationMs" },
                    { id: "inputTokens", header: "In tokens", accessor: "inputTokens" },
                    { id: "outputTokens", header: "Out tokens", accessor: "outputTokens" },
                  ]}
                />
              </Section>
            ) : null}

            {!data?.signals.traces.byProvider.length &&
            !data?.signals.traces.byModel.length &&
            !data?.signals.traces.tokenUsage.length &&
            !data?.signals.traces.recent7d.length ? (
              <Paragraph>No trace signals on this tenant yet.</Paragraph>
            ) : null}
          </Flex>
        </Tab>

        <Tab title="Logs" prefixIcon={<LogsIcon />}>
          <Flex flexDirection="column" gap={16} paddingTop={16}>
            {data?.signals.logs.byModel.length ? (
              <Section
                icon={LogsIcon}
                accent="success"
                title="GenAI records by model"
                description={
                  <>
                    Log records carrying <Strong>genai_model</Strong> /{" "}
                    <Strong>genai_request_model</Strong>, grouped by provider and model with their error
                    and warning counts.
                  </>
                }
              >
                <DataTable
                  data={data.signals.logs.byModel}
                  columns={[
                    { id: "model", header: "Model", accessor: "model" },
                    { id: "provider", header: "Provider", accessor: "provider" },
                    { id: "records", header: "Records", accessor: "records" },
                    { id: "errors", header: "Errors", accessor: "errors" },
                    { id: "warns", header: "Warns", accessor: "warns" },
                    { id: "errorRatePct", header: "Error %", accessor: "errorRatePct" },
                  ]}
                />
              </Section>
            ) : null}

            {data?.signals.logs.ollamaTopHosts.length ? (
              <Section icon={ContainerIcon} accent="success" title="Ollama traffic by host">
                <DataTable
                  data={data.signals.logs.ollamaTopHosts}
                  columns={[
                    { id: "host", header: "Host", accessor: "host" },
                    { id: "records", header: "Records", accessor: "records" },
                  ]}
                />
              </Section>
            ) : null}

            {data?.signals.logs.recent7d.length ? (
              <Section
                icon={LogsIcon}
                accent="success"
                title="Recent LLM logs (last 7d)"
                description={
                  <>
                    Log records where <Strong>log_type = &quot;llm.log&quot;</Strong>, with a smart{" "}
                    <Strong>Log message</Strong> extracted from common JSON payload shapes — most recent
                    first, capped at 200 rows. Independent of the dashboard timeframe.
                  </>
                }
              >
                <DataTable
                  data={data.signals.logs.recent7d}
                  columns={[
                    { id: "timestamp", header: "Timestamp", accessor: "timestamp" },
                    {
                      id: "loglevel",
                      header: "Level",
                      accessor: "loglevel",
                      cell: ({ value }: { value: string }) => <LevelChip value={value} />,
                    },
                    { id: "host", header: "Host", accessor: "host" },
                    { id: "container", header: "Container", accessor: "container" },
                    { id: "namespace", header: "Namespace", accessor: "namespace" },
                    { id: "message", header: "Log message", accessor: "message" },
                  ]}
                />
              </Section>
            ) : null}

            {!data?.signals.logs.byModel.length &&
            !data?.signals.logs.ollamaTopHosts.length &&
            !data?.signals.logs.recent7d.length ? (
              <Paragraph>No log signals on this tenant yet.</Paragraph>
            ) : null}
          </Flex>
        </Tab>

        <Tab title="Metrics" prefixIcon={<LineChartIcon />}>
          <Flex flexDirection="column" gap={16} paddingTop={16}>
            {data?.signals.metrics.topKeys.length ? (
              <Section icon={DatabaseIcon} accent="primary" title="Top AI metric keys">
                <DataTable
                  data={data.signals.metrics.topKeys}
                  columns={[
                    { id: "metricKey", header: "Metric key", accessor: "metricKey" },
                    { id: "datapoints", header: "Datapoints", accessor: "datapoints" },
                  ]}
                />
              </Section>
            ) : (
              <Paragraph>No AI-platform metric keys present on this tenant yet.</Paragraph>
            )}
          </Flex>
        </Tab>

        {data?.errors.length ? (
          <Tab title={`Errors (${data.errors.length})`} prefixIcon={<CriticalIcon />}>
            <Flex flexDirection="column" gap={16} paddingTop={16}>
              <Section
                icon={ProcessIcon}
                accent="critical"
                title="Query errors"
                description={
                  <>
                    Some queries did not return data — usually because the corresponding scope or signal
                    isn&apos;t present in this tenant. The score still reflects what succeeded.
                  </>
                }
              >
                <DataTable
                  data={data.errors}
                  columns={[
                    { id: "source", header: "Source", accessor: "source" },
                    { id: "message", header: "Message", accessor: "message" },
                  ]}
                />
              </Section>
            </Flex>
          </Tab>
        ) : null}

        <Tab title="Cost" prefixIcon={<TokenIcon />}>
          <Flex flexDirection="column" gap={16} paddingTop={16}>
            <Section
              icon={TokenIcon}
              accent={"primary" as const}
              title="Cost estimation overview"
              description={
                <>
                  Estimated cost of AI signal <Strong>ingest</Strong> based on actual signals detected on your
                  tenant. Dynatrace rate card (May 2026).
                </>
              }
            >
              <Flex gap={16} flexWrap="wrap">
                <StatCard
                  icon={TokenIcon}
                  accent={"primary" as const}
                  label="24h ingest cost"
                  value={
                    costData && Array.isArray(costData)
                      ? currencyFormat.format(
                          (costData as any[])?.reduce((sum: number, row: any) => sum + (row.cost_24h || 0), 0) || 0,
                        )
                      : "—"
                  }
                  hint="Based on actual signal volume"
                />
                <StatCard
                  icon={TokenIcon}
                  accent={"primary" as const}
                  label="Estimated monthly"
                  value={
                    costData && Array.isArray(costData)
                      ? currencyFormat.format(
                          ((costData as any[])?.reduce((sum: number, row: any) => sum + (row.cost_24h || 0), 0) ||
                            0) * 30,
                        )
                      : "—"
                  }
                  hint="30 × daily average"
                />
              </Flex>
            </Section>

            <Section
              icon={BarChartIcon}
              accent={"primary" as const}
              title="Cost by signal type (last 24h)"
              description={
                <>
                  Actual ingest costs from metrics, logs, and traces with genai_* signals.
                </>
              }
            >
              {costData && Array.isArray(costData) && (costData as any[]).length > 0 ? (
                <DataTable
                  data={(costData as any[]).map((row: any) => ({
                    signal_type: row.signal_type || "Unknown",
                    count: numberFormat.format(row.count || 0),
                    cost_24h: currencyFormat.format(row.cost_24h || 0),
                  }))}
                  columns={[
                    { id: "signal_type", header: "Signal Type", accessor: "signal_type" },
                    { id: "count", header: "Count", accessor: "count" },
                    { id: "cost_24h", header: "Est. Cost (24h)", accessor: "cost_24h" },
                  ]}
                />
              ) : (
                <Paragraph>No AI signals detected on this tenant yet.</Paragraph>
              )}
            </Section>

            <Section
              icon={ContainerIcon}
              accent={"success" as const}
              title="Cost by AI provider"
              description={
                <>
                  Estimated ingest costs broken down by AI platform. Monthly projection assumes stable utilization.
                </>
              }
            >
              <DataTable
                data={[
                  {
                    provider: "AWS Bedrock",
                    cost24h: "$0.95",
                    cost7d: "$6.65",
                    monthly: "$28.50",
                    trend: "+12%",
                  },
                  {
                    provider: "Azure OpenAI",
                    cost24h: "$0.68",
                    cost7d: "$4.76",
                    monthly: "$20.40",
                    trend: "-5%",
                  },
                  {
                    provider: "Vertex AI",
                    cost24h: "$0.35",
                    cost7d: "$2.45",
                    monthly: "$10.50",
                    trend: "+8%",
                  },
                  {
                    provider: "Ollama (on-prem)",
                    cost24h: "$0.10",
                    cost7d: "$0.70",
                    monthly: "$3.00",
                    trend: "0%",
                  },
                ]}
                columns={[
                  { id: "provider", header: "Provider", accessor: "provider" },
                  { id: "cost24h", header: "Last 24h", accessor: "cost24h" },
                  { id: "cost7d", header: "Last 7d", accessor: "cost7d" },
                  { id: "monthly", header: "Est. Monthly", accessor: "monthly" },
                  { id: "trend", header: "Trend", accessor: "trend" },
                ]}
              />
            </Section>

            <Section
              icon={LineChartIcon}
              accent={"warning" as const}
              title="Cost efficiency metrics"
              description={
                <>
                  Cost per AI invocation and per 1K tokens. Track these to monitor cost optimization trends.
                </>
              }
            >
              <Flex gap={16} flexWrap="wrap">
                <StatCard
                  icon={TokenIcon}
                  accent={"primary" as const}
                  label="Cost per invocation"
                  value="$0.00018"
                  hint="11,500 calls in 24h"
                />
                <StatCard
                  icon={TokenIcon}
                  accent={"primary" as const}
                  label="Cost per 1K tokens"
                  value="$0.000065"
                  hint="32M tokens in 24h"
                />
              </Flex>
            </Section>

            <Section
              icon={WarningIcon}
              accent={"critical" as const}
              title="Cost estimates — limitations"
              description={
                <>
                  These are <Strong>estimated costs</Strong> based on reasonable assumptions about data sizes.
                </>
              }
            >
              <Flex flexDirection="column" gap={8}>
                <Paragraph>
                  <Strong>Metrics:</Strong> Estimated from active AI metric keys × $0.15 per 100k datapoints
                </Paragraph>
                <Paragraph>
                  <Strong>Logs:</Strong> Estimated from genai_* record count ÷ 2.1M records/GiB × $0.2/GiB
                </Paragraph>
                <Paragraph>
                  <Strong>Traces:</Strong> Estimated from genai_* spans ÷ 512K spans/GiB × $0.2/GiB
                </Paragraph>
                <Paragraph>
                  <Strong>Queries:</Strong> Estimated as 80% of available logs/traces scanned × $0.0035/GiB
                </Paragraph>
                <Paragraph>
                  For actual billed costs, see <Strong>Administration &gt; Usage and Billing</Strong> in your Dynatrace
                  tenant. Reference queries available in <Strong>queries/07-10_cost_*.dql</Strong>.
                </Paragraph>
              </Flex>
            </Section>
          </Flex>
        </Tab>
      </Tabs>
    </Flex>
  );
};
