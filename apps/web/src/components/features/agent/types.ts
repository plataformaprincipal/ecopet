export type AgentStepView = {
  id: string;
  index: number;
  kind: "TOOL" | "APPROVAL" | "DELIVERABLE" | "ANSWER" | "ERROR";
  status: "RUNNING" | "DONE" | "FAILED" | "AWAITING_APPROVAL" | "APPROVED" | "REJECTED";
  toolName: string | null;
  title: string;
  input: unknown;
  output: unknown;
  sensitive: boolean;
  latencyMs: number;
  createdAt: string;
};

export type AgentRunView = {
  id: string;
  scope: "USER" | "CORPORATE";
  department: string | null;
  title: string;
  goal: string;
  status: "RUNNING" | "AWAITING_APPROVAL" | "COMPLETED" | "FAILED" | "CANCELLED";
  inputMode: string;
  answer: string | null;
  error: string | null;
  creditsReserved: number;
  creditsCharged: number;
  costUsd?: number;
  createdAt: string;
  finishedAt: string | null;
  steps: AgentStepView[];
  deliverables: Array<{ id: string; title: string; kind: string; createdAt: string; href: string }>;
};

export type AgentOffer = {
  sku: string;
  family: string;
  name: string;
  priceLabel: string;
  priceCents: number | null;
  cycle: string;
  credits: number | null;
  sellable: boolean;
  lifecycle: string | null;
};

export type AgentOverview = {
  scope: "USER" | "CORPORATE";
  enabled: boolean;
  voiceEnabled: boolean;
  departments: string[];
  pricing: {
    creditsPerRun: number;
    creditsPerTool: number;
    creditsPerDeliverable: number;
    maxRunCredits: number;
    freeMonthlyCredits: number;
    planMonthlyCredits: number;
  };
  balance: number | null;
  offers: AgentOffer[];
  runs: Array<{ id: string; title: string; status: AgentRunView["status"]; department: string | null; inputMode: string; creditsCharged: number; createdAt: string }>;
};
