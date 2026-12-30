import type {
  AiSettings,
  AppState,
  BillingType,
  PayoutCycle,
  Project,
  ProjectColor,
  Sector,
  WorkEntry,
  WorkStatus,
} from "../types";

export const DEFAULT_AI_SETTINGS: AiSettings = {
  provider: "gemini",
  model: "gemini-2.5-flash-lite",
  customModel: "",
  useCustomModel: false,
  apiKey: "",
  baseUrl: "",
};

export interface ProjectPreset {
  name: string;
  platform: string;
  sector: Sector;
  billingType: BillingType;
  defaultRate: number;
  feePercent: number;
  payoutCycle: PayoutCycle;
  color: ProjectColor;
  portalUrl: string;
}

export const PROJECT_PRESETS: ProjectPreset[] = [
  {
    name: "Outlier",
    platform: "Outlier",
    sector: "AI Training",
    billingType: "hourly",
    defaultRate: 30,
    feePercent: 0,
    payoutCycle: "weekly",
    color: "lavender",
    portalUrl: "https://app.outlier.ai",
  },
  {
    name: "DataAnnotation",
    platform: "DataAnnotation",
    sector: "AI Training",
    billingType: "hourly",
    defaultRate: 25,
    feePercent: 0,
    payoutCycle: "weekly",
    color: "indigo",
    portalUrl: "https://app.dataannotation.tech",
  },
  {
    name: "AppenExperts",
    platform: "AppenExperts",
    sector: "Data Annotation",
    billingType: "hourly",
    defaultRate: 18,
    feePercent: 0,
    payoutCycle: "monthly",
    color: "lime",
    portalUrl: "https://experts.appen.com",
  },
  {
    name: "Scale AI",
    platform: "Scale AI",
    sector: "AI Training",
    billingType: "task",
    defaultRate: 14,
    feePercent: 0,
    payoutCycle: "weekly",
    color: "slate",
    portalUrl: "https://scale.com",
  },
  {
    name: "Remotasks",
    platform: "Remotasks",
    sector: "Data Annotation",
    billingType: "task",
    defaultRate: 12,
    feePercent: 0,
    payoutCycle: "weekly",
    color: "charcoal",
    portalUrl: "https://www.remotasks.com",
  },
  {
    name: "Alignerr",
    platform: "Alignerr",
    sector: "AI Training",
    billingType: "hourly",
    defaultRate: 35,
    feePercent: 0,
    payoutCycle: "weekly",
    color: "emerald",
    portalUrl: "https://www.alignerr.com",
  },
  {
    name: "Stellar AI",
    platform: "Stellar AI",
    sector: "AI Training",
    billingType: "hourly",
    defaultRate: 25,
    feePercent: 0,
    payoutCycle: "weekly",
    color: "lavender",
    portalUrl: "https://joinstellar.ai",
  },
  {
    name: "Mercor",
    platform: "Mercor",
    sector: "AI Training",
    billingType: "hourly",
    defaultRate: 50,
    feePercent: 0,
    payoutCycle: "weekly",
    color: "indigo",
    portalUrl: "https://mercor.com",
  },
  {
    name: "TELUS Digital",
    platform: "TELUS Digital",
    sector: "Data Annotation",
    billingType: "hourly",
    defaultRate: 16,
    feePercent: 0,
    payoutCycle: "monthly",
    color: "slate",
    portalUrl: "https://www.telusdigital.com",
  },
  {
    name: "OneForma",
    platform: "OneForma",
    sector: "Data Annotation",
    billingType: "task",
    defaultRate: 10,
    feePercent: 0,
    payoutCycle: "monthly",
    color: "charcoal",
    portalUrl: "https://my.oneforma.com",
  },
  {
    name: "Welocalize",
    platform: "Welocalize",
    sector: "Data Annotation",
    billingType: "hourly",
    defaultRate: 15,
    feePercent: 0,
    payoutCycle: "biweekly",
    color: "emerald",
    portalUrl: "https://www.welocalize.com",
  },
  {
    name: "Upwork",
    platform: "Upwork",
    sector: "Freelance",
    billingType: "hourly",
    defaultRate: 45,
    feePercent: 10,
    payoutCycle: "weekly",
    color: "charcoal",
    portalUrl: "https://www.upwork.com",
  },
  {
    name: "Fiverr",
    platform: "Fiverr",
    sector: "Freelance",
    billingType: "project",
    defaultRate: 150,
    feePercent: 20,
    payoutCycle: "manual",
    color: "emerald",
    portalUrl: "https://www.fiverr.com",
  },
  {
    name: "Toptal",
    platform: "Toptal",
    sector: "Development",
    billingType: "hourly",
    defaultRate: 75,
    feePercent: 0,
    payoutCycle: "biweekly",
    color: "charcoal",
    portalUrl: "https://www.toptal.com",
  },
  {
    name: "Freelancer",
    platform: "Freelancer",
    sector: "Freelance",
    billingType: "project",
    defaultRate: 120,
    feePercent: 10,
    payoutCycle: "manual",
    color: "slate",
    portalUrl: "https://www.freelancer.com",
  },
  {
    name: "Prolific",
    platform: "Prolific",
    sector: "Testing",
    billingType: "task",
    defaultRate: 8,
    feePercent: 0,
    payoutCycle: "manual",
    color: "lavender",
    portalUrl: "https://app.prolific.com",
  },
  {
    name: "UserTesting",
    platform: "UserTesting",
    sector: "Testing",
    billingType: "task",
    defaultRate: 10,
    feePercent: 0,
    payoutCycle: "weekly",
    color: "indigo",
    portalUrl: "https://www.usertesting.com",
  },
  {
    name: "uTest",
    platform: "uTest",
    sector: "Testing",
    billingType: "task",
    defaultRate: 12,
    feePercent: 0,
    payoutCycle: "biweekly",
    color: "slate",
    portalUrl: "https://www.utest.com",
  },
  {
    name: "Clickworker",
    platform: "Clickworker",
    sector: "Data Annotation",
    billingType: "task",
    defaultRate: 6,
    feePercent: 0,
    payoutCycle: "weekly",
    color: "lime",
    portalUrl: "https://www.clickworker.com",
  },
  {
    name: "Direct Client",
    platform: "Direct Client",
    sector: "Consulting",
    billingType: "project",
    defaultRate: 400,
    feePercent: 0,
    payoutCycle: "monthly",
    color: "lime",
    portalUrl: "",
  },
];

function daysAgoIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
}

function monthsAgoIso(months: number, day: number): string {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - months);
  const maxDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, maxDay));
  return d.toISOString().slice(0, 10);
}

function makeEntry(
  id: string,
  project: Project,
  title: string,
  date: string,
  hours: number,
  quantity: number,
  rate: number,
  status: WorkStatus
): WorkEntry {
  const gross =
    project.billingType === "hourly"
      ? Number((hours * rate).toFixed(2))
      : Number((quantity * rate).toFixed(2));
  const fee = Number(((gross * project.feePercent) / 100).toFixed(2));
  const net = Number((gross - fee).toFixed(2));
  return {
    id,
    projectId: project.id,
    title,
    date,
    hours,
    quantity,
    rate,
    grossAmount: gross,
    feeAmount: fee,
    netAmount: net,
    status,
    paidAt: status === "paid" ? date : undefined,
    createdAt: `${date}T12:00:00.000Z`,
  };
}

export function createEmptyState(): AppState {
  return {
    projects: [],
    entries: [],
    todos: [],
    notes: [],
    chatSessions: [],
    recurringRules: [],
    expenses: [],
    timer: null,
    timerUpdatedAt: null,
    settings: {
      name: "Remote Worker",
      email: "me@remot.app",
      currency: "USD",
      monthlyGoal: 3500,
      weeklyHoursGoal: 32,
      taxRatePercent: 0,
      theme: "obsidian",
      ai: { ...DEFAULT_AI_SETTINGS },
      customPlatforms: [],
    },
    setupCompleted: false,
  };
}

export function createSeedState(): AppState {
  const now = new Date().toISOString();
  const projects: Project[] = [
    {
      id: "prj-outlier",
      name: "Outlier",
      platform: "Outlier",
      sector: "AI Training",
      billingType: "hourly",
      defaultRate: 32,
      feePercent: 0,
      payoutCycle: "weekly",
      color: "lavender",
      portalUrl: "https://app.outlier.ai",
      status: "active",
      createdAt: now,
    },
    {
      id: "prj-upwork",
      name: "Upwork",
      platform: "Upwork",
      sector: "Freelance",
      billingType: "hourly",
      defaultRate: 48,
      feePercent: 10,
      payoutCycle: "weekly",
      color: "charcoal",
      portalUrl: "https://www.upwork.com",
      status: "active",
      createdAt: now,
    },
    {
      id: "prj-appen",
      name: "AppenExperts",
      platform: "AppenExperts",
      sector: "Data Annotation",
      billingType: "hourly",
      defaultRate: 19,
      feePercent: 0,
      payoutCycle: "monthly",
      color: "lime",
      portalUrl: "https://experts.appen.com",
      status: "active",
      createdAt: now,
    },
    {
      id: "prj-dataann",
      name: "DataAnnotation",
      platform: "DataAnnotation",
      sector: "AI Training",
      billingType: "hourly",
      defaultRate: 25,
      feePercent: 0,
      payoutCycle: "weekly",
      color: "indigo",
      portalUrl: "https://app.dataannotation.tech",
      status: "active",
      createdAt: now,
    },
    {
      id: "prj-direct",
      name: "Direct Client",
      platform: "Direct Client",
      sector: "Consulting",
      billingType: "project",
      defaultRate: 450,
      feePercent: 0,
      payoutCycle: "monthly",
      color: "slate",
      portalUrl: "",
      status: "active",
      createdAt: now,
    },
  ];

  const [outlier, upwork, appen, dataann, direct] = projects;

  const entries: WorkEntry[] = [
    // Current month entries
    makeEntry("ent-1", outlier, "RLHF Math Evaluation Batch", daysAgoIso(0), 3.5, 1, 32, "active"),
    makeEntry("ent-2", upwork, "Dashboard API Integration", daysAgoIso(1), 4.0, 1, 48, "review"),
    makeEntry("ent-3", appen, "Search Relevance Grading", daysAgoIso(2), 5.0, 1, 19, "pending_payout"),
    makeEntry("ent-4", outlier, "Code Reasoning Review", daysAgoIso(3), 6.0, 1, 35, "pending_payout"),
    makeEntry("ent-5", upwork, "Landing Page Optimization", daysAgoIso(4), 6.5, 1, 48, "paid"),
    makeEntry("ent-6", outlier, "Prompt Red-Teaming Sprint", daysAgoIso(6), 8.0, 1, 32, "paid"),
    makeEntry("ent-7", dataann, "Safety Classifier Audits", daysAgoIso(8), 4.5, 1, 25, "paid"),
    makeEntry("ent-8", appen, "Audio Transcription QA", daysAgoIso(10), 6.0, 1, 19, "paid"),
    makeEntry("ent-9", direct, "UI Architecture Review", daysAgoIso(12), 4.0, 1, 450, "paid"),
    makeEntry("ent-10", outlier, "Multimodal Caption Ranking", daysAgoIso(14), 7.5, 1, 32, "paid"),

    // Month -1
    makeEntry("ent-11", outlier, "Python Agent Benchmarks", monthsAgoIso(1, 5), 14, 1, 32, "paid"),
    makeEntry("ent-12", upwork, "SaaS Billing Module", monthsAgoIso(1, 11), 16, 1, 48, "paid"),
    makeEntry("ent-13", appen, "Multilingual Intent Labels", monthsAgoIso(1, 18), 18, 1, 19, "paid"),
    makeEntry("ent-14", outlier, "SFT Rewrite Queue", monthsAgoIso(1, 23), 12, 1, 32, "paid"),

    // Month -2
    makeEntry("ent-15", outlier, "Reasoning Trace Grading", monthsAgoIso(2, 6), 18, 1, 32, "paid"),
    makeEntry("ent-16", upwork, "Admin Analytics Frontend", monthsAgoIso(2, 14), 20, 1, 45, "paid"),
    makeEntry("ent-17", appen, "Entity Extraction QA", monthsAgoIso(2, 20), 14, 1, 19, "paid"),
    makeEntry("ent-18", direct, "Performance Audit", monthsAgoIso(2, 25), 5, 1, 520, "paid"),

    // Month -3
    makeEntry("ent-19", outlier, "STEM Prompt Writing", monthsAgoIso(3, 4), 26, 1, 34, "paid"),
    makeEntry("ent-20", upwork, "Tauri Desktop Prototype", monthsAgoIso(3, 12), 28, 1, 50, "paid"),
    makeEntry("ent-21", appen, "Image Safety Annotation", monthsAgoIso(3, 19), 20, 1, 19, "paid"),
    makeEntry("ent-22", dataann, "Code Eval Set C", monthsAgoIso(3, 24), 16, 1, 25, "paid"),

    // Month -4
    makeEntry("ent-23", outlier, "LLM Factuality Checks", monthsAgoIso(4, 7), 16, 1, 30, "paid"),
    makeEntry("ent-24", upwork, "Webhook Retry Worker", monthsAgoIso(4, 15), 14, 1, 45, "paid"),
    makeEntry("ent-25", appen, "Query Classification", monthsAgoIso(4, 21), 15, 1, 18, "paid"),

    // Month -5
    makeEntry("ent-26", outlier, "Function Calling Audits", monthsAgoIso(5, 8), 22, 1, 30, "paid"),
    makeEntry("ent-27", upwork, "Design System Tokens", monthsAgoIso(5, 16), 18, 1, 45, "paid"),
    makeEntry("ent-28", appen, "Search Snippets Batch", monthsAgoIso(5, 22), 16, 1, 18, "paid"),

    // Month -6
    makeEntry("ent-29", outlier, "SQL Generation Eval", monthsAgoIso(6, 5), 15, 1, 30, "paid"),
    makeEntry("ent-30", upwork, "Data Table Component", monthsAgoIso(6, 14), 12, 1, 42, "paid"),
    makeEntry("ent-31", appen, "Voice Command Labeling", monthsAgoIso(6, 20), 10, 1, 18, "paid"),
  ];

  return {
    projects,
    entries,
    todos: [],
    notes: [],
    chatSessions: [],
    recurringRules: [],
    expenses: [],
    timer: null,
    timerUpdatedAt: null,
    settings: {
      name: "Ahmet Can",
      email: "can.isik.business@gmail.com",
      currency: "USD",
      monthlyGoal: 3500,
      weeklyHoursGoal: 32,
      taxRatePercent: 0,
      theme: "obsidian",
      ai: { ...DEFAULT_AI_SETTINGS },
      customPlatforms: [],
    },
    setupCompleted: true,
  };
}
