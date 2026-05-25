import React, { useState, type ComponentType, type ReactNode } from "react";

import { Divider, Flex } from "@dynatrace/strato-components/layouts";
import {
  Heading,
  Paragraph,
  Strong,
  Text,
} from "@dynatrace/strato-components/typography";
import { Chip } from "@dynatrace/strato-components/content";
import { Button } from "@dynatrace/strato-components/buttons";
import { DataTable } from "@dynatrace/strato-components/tables";
import Colors from "@dynatrace/strato-design-tokens/colors";
import Borders from "@dynatrace/strato-design-tokens/borders";
import BoxShadows from "@dynatrace/strato-design-tokens/box-shadows";
import {
  DollarIcon,
  LineChartIcon,
  RefreshIcon,
  TrendUpIcon,
  WarningIcon,
  type SvgIconProps,
  BarsChartIcon,
  ContainerIcon,
  LogsIcon,
  TracesIcon,
} from "@dynatrace/strato-icons";

type CostTimeframe = "24h" | "7d";

type CostBreakdownRow = {
  signalType: string;
  estimatedCost: number;
  volume: string;
  unit: string;
  rate: number;
};

type ProviderCostRow = {
  provider: string;
  cost24h: number;
  cost7d: number;
  estimatedMonthly: number;
  trend: number;
};

type CostTrendPoint = {
  date: string;
  cost: number;
};

type CostData = {
  timeframe: CostTimeframe;
  summary: {
    cost24h: number;
    cost7d: number;
    estimatedMonthly: number;
    updateTime: string;
  };
  breakdown: CostBreakdownRow[];
  providers: ProviderCostRow[];
  trend: CostTrendPoint[];
  efficiency: {
    costPerInvocation: number;
    costPerThousandTokens: number;
    totalInvocations24h: number;
    totalTokens24h: number;
  };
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

const surfaceStyle: React.CSSProperties = {
  borderRadius: Borders.Radius.Container.Default,
  background: Colors.Background.Surface.Default,
  boxShadow: BoxShadows.Surface.Raised.Rest,
};

type IconType = ComponentType<SvgIconProps>;

type CostCardProps = {
  icon: IconType;
  label: string;
  value: ReactNode;
  hint?: string;
  accent: Accent;
};

const CostCard = ({ icon: Icon, label, value, hint, accent }: CostCardProps) => {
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
  children: ReactNode;
};

const Section = ({ icon: Icon, title, accent, description, children }: SectionProps) => {
  const palette = accentPalettes[accent];
  return (
    <Flex flexDirection="column" gap={12} style={{ ...surfaceStyle, padding: 24 }}>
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
      {description && <Paragraph>{description}</Paragraph>}
      <Divider />
      {children}
    </Flex>
  );
};

const currencyFormat = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const numberFormat = new Intl.NumberFormat("en-US");

// Mock data for demonstration — replace with useDql queries
const mockCostData: CostData = {
  timeframe: "24h",
  summary: {
    cost24h: 2.08,
    cost7d: 14.56,
    estimatedMonthly: 62.4,
    updateTime: new Date().toISOString(),
  },
  breakdown: [
    {
      signalType: "Metrics ingest",
      estimatedCost: 0.75,
      volume: "500k",
      unit: "datapoints",
      rate: 0.00015,
    },
    {
      signalType: "Logs ingest",
      estimatedCost: 1.0,
      volume: "5",
      unit: "GiB",
      rate: 0.2,
    },
    {
      signalType: "Traces ingest",
      estimatedCost: 0.6,
      volume: "3",
      unit: "GiB",
      rate: 0.2,
    },
    {
      signalType: "Query operations",
      estimatedCost: 0.022,
      volume: "6.4",
      unit: "GiB-scanned",
      rate: 0.0035,
    },
  ],
  providers: [
    {
      provider: "AWS Bedrock",
      cost24h: 0.95,
      cost7d: 6.65,
      estimatedMonthly: 28.5,
      trend: 12,
    },
    {
      provider: "Azure OpenAI",
      cost24h: 0.68,
      cost7d: 4.76,
      estimatedMonthly: 20.4,
      trend: -5,
    },
    {
      provider: "Vertex AI",
      cost24h: 0.35,
      cost7d: 2.45,
      estimatedMonthly: 10.5,
      trend: 8,
    },
    {
      provider: "Ollama (on-prem)",
      cost24h: 0.1,
      cost7d: 0.7,
      estimatedMonthly: 3.0,
      trend: 0,
    },
  ],
  trend: [
    { date: "Mon", cost: 2.0 },
    { date: "Tue", cost: 2.15 },
    { date: "Wed", cost: 2.08 },
    { date: "Thu", cost: 2.3 },
    { date: "Fri", cost: 2.1 },
    { date: "Sat", cost: 1.95 },
    { date: "Sun", cost: 2.08 },
  ],
  efficiency: {
    costPerInvocation: 0.00018,
    costPerThousandTokens: 0.000065,
    totalInvocations24h: 11500,
    totalTokens24h: 32000000,
  },
};

export const Cost = () => {
  const [timeframe, setTimeframe] = useState<CostTimeframe>("24h");
  const data = mockCostData;

  const costValue =
    timeframe === "24h" ? data.summary.cost24h : timeframe === "7d" ? data.summary.cost7d : 0;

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
            <DollarIcon size={32} />
          </Flex>
          <Flex flexDirection="column" gap={4}>
            <Heading>Cost Utilization</Heading>
            <Paragraph>
              Estimated cost of AI signal <Strong>ingest</Strong> and <Strong>query</Strong>{" "}
              operations across your environment.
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
          <Button>
            <Button.Prefix>
              <RefreshIcon />
            </Button.Prefix>
            Refresh
          </Button>
        </Flex>
      </Flex>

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
            background: `linear-gradient(180deg, ${accentPalettes.primary.bg} 0%, ${Colors.Background.Surface.Default} 100%)`,
            borderTop: `4px solid ${accentPalettes.primary.stripe}`,
          }}
        >
          <Flex alignItems="center" gap={8}>
            <DollarIcon size={20} style={{ color: accentPalettes.primary.stripe }} />
            <Text textStyle="small">Estimated {timeframe} Cost</Text>
          </Flex>
          <Heading level={1} style={{ color: accentPalettes.primary.text }}>
            {currencyFormat.format(costValue)}
          </Heading>
          <Flex gap={8} flexWrap="wrap" justifyContent="center">
            <Chip
              style={{
                background: accentPalettes.neutral.bg,
                color: accentPalettes.neutral.text,
              }}
            >
              Monthly projection: {currencyFormat.format(data.summary.estimatedMonthly)}
            </Chip>
            <Chip
              style={{
                background: accentPalettes.neutral.bg,
                color: accentPalettes.neutral.text,
              }}
            >
              Updated: {new Date(data.summary.updateTime).toLocaleTimeString()}
            </Chip>
          </Flex>
        </Flex>

        <Flex flexDirection="column" gap={16} flexGrow={1} style={{ minWidth: 320 }}>
          <Flex alignItems="center" gap={8}>
            <BarsChartIcon size={20} style={{ color: accentPalettes.primary.stripe }} />
            <Heading level={4}>Cost breakdown</Heading>
          </Flex>
          <Flex gap={16} flexWrap="wrap">
            <CostCard
              icon={LineChartIcon}
              accent="primary"
              label="Metrics ingest"
              value={currencyFormat.format(0.75)}
              hint="500k datapoints"
            />
            <CostCard
              icon={LogsIcon}
              accent="success"
              label="Logs ingest"
              value={currencyFormat.format(1.0)}
              hint="5 GiB"
            />
            <CostCard
              icon={TracesIcon}
              accent="warning"
              label="Traces ingest"
              value={currencyFormat.format(0.6)}
              hint="3 GiB"
            />
            <CostCard
              icon={BarsChartIcon}
              accent="neutral"
              label="Query operations"
              value={currencyFormat.format(0.022)}
              hint="6.4 GiB-scanned"
            />
          </Flex>
        </Flex>
      </Flex>

      <Section
        icon={ContainerIcon}
        accent="primary"
        title="Cost by AI provider"
        description={
          <>
            Estimated ingest costs broken down by AI platform. Monthly projection assumes{" "}
            <Strong>stable utilization</Strong> based on current {timeframe} average.
          </>
        }
      >
        <DataTable
          data={data.providers}
          columns={[
            { id: "provider", header: "Provider", accessor: "provider" },
            {
              id: "cost24h",
              header: "Last 24h",
              accessor: "cost24h",
              cell: ({ value }: { value: unknown }) => currencyFormat.format(typeof value === 'number' ? value : 0),
            },
            {
              id: "cost7d",
              header: "Last 7d",
              accessor: "cost7d",
              cell: ({ value }: { value: unknown }) => currencyFormat.format(typeof value === 'number' ? value : 0),
            },
            {
              id: "estimatedMonthly",
              header: "Estimated Monthly",
              accessor: "estimatedMonthly",
              cell: ({ value }: { value: unknown }) => currencyFormat.format(typeof value === 'number' ? value : 0),
            },
            {
              id: "trend",
              header: "Trend (%)",
              accessor: "trend",
              cell: ({ value }: { value: unknown }) => {
                const numValue = typeof value === 'number' ? value : 0;
                return (
                  <Flex alignItems="center" gap={4}>
                    <TrendUpIcon
                      size={16}
                      style={{
                        color: numValue > 0 ? Colors.Text.Critical.Default : Colors.Text.Success.Default,
                        transform: numValue < 0 ? "rotate(180deg)" : undefined,
                      }}
                    />
                    <Text>{numValue > 0 ? "+" : ""}{numValue}%</Text>
                  </Flex>
                );
              },
            },
          ]}
        />
      </Section>

      <Section
        icon={LineChartIcon}
        accent="warning"
        title="Cost efficiency metrics"
        description={
          <>
            Cost per AI invocation and per 1K tokens. Use these to track cost optimization trends and
            compare efficiency across time periods.
          </>
        }
      >
        <Flex gap={16} flexWrap="wrap">
          <CostCard
            icon={DollarIcon}
            accent="primary"
            label="Cost per invocation"
            value={currencyFormat.format(data.efficiency.costPerInvocation)}
            hint={`${numberFormat.format(data.efficiency.totalInvocations24h)} calls in ${timeframe}`}
          />
          <CostCard
            icon={DollarIcon}
            accent="primary"
            label="Cost per 1K tokens"
            value={currencyFormat.format(data.efficiency.costPerThousandTokens)}
            hint={`${numberFormat.format(data.efficiency.totalTokens24h)} tokens in ${timeframe}`}
          />
        </Flex>
      </Section>

      <Section
        icon={WarningIcon}
        accent="critical"
        title="Cost estimates — key limitations"
        description={
          <>
            These are <Strong>estimated costs</Strong> based on Dynatrace rate card (May 2026) and
            reasonable assumptions about record and span sizes. Cross-validate with actual usage in
            your Dynatrace tenant.
          </>
        }
      >
        <Flex flexDirection="column" gap={8}>
          <Paragraph>
            <Strong>Metrics:</Strong> Estimated from active AI metric keys × {data.breakdown[0].rate} per datapoint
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
            For actual billed costs, see <Strong>Administration &gt; Usage and Billing</Strong> in your Dynatrace tenant.
          </Paragraph>
        </Flex>
      </Section>

      <Section
        icon={BarsChartIcon}
        accent="neutral"
        title="Cost details by signal type"
      >
        <DataTable
          data={data.breakdown}
          columns={[
            { id: "signalType", header: "Signal Type", accessor: "signalType" },
            {
              id: "volume",
              header: "Volume",
              accessor: "volume",
            },
            {
              id: "unit",
              header: "Unit",
              accessor: "unit",
            },
            {
              id: "rate",
              header: "Rate",
              accessor: "rate",
              cell: ({ value }: { value: unknown }) => currencyFormat.format(typeof value === 'number' ? value : 0),
            },
            {
              id: "estimatedCost",
              header: "Est. Cost (24h)",
              accessor: "estimatedCost",
              cell: ({ value }: { value: unknown }) => currencyFormat.format(typeof value === 'number' ? value : 0),
            },
          ]}
        />
      </Section>
    </Flex>
  );
};
