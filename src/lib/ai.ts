import type {
  AiProviderId,
  AiSettings,
  AppState,
  ChatMessage,
  ExtractedImportItem,
  Sector,
  WorkStatus,
} from "../types";
import { SECTORS } from "../types";
import { computeOverviewMetrics } from "./analytics";
import type { ParsedImportFile } from "./fileParser";

export interface AiProviderMeta {
  id: AiProviderId;
  label: string;
  defaultBaseUrl: string;
  requiresApiKey: boolean;
  needsBaseUrl: boolean;
  models: string[];
}

export const AI_PROVIDERS: AiProviderMeta[] = [
  {
    id: "openai",
    label: "OpenAI",
    defaultBaseUrl: "https://api.openai.com/v1",
    requiresApiKey: true,
    needsBaseUrl: false,
    models: ["gpt-4o-mini", "gpt-4o", "gpt-4.1-mini", "gpt-4.1", "o4-mini"],
  },
  {
    id: "anthropic",
    label: "Anthropic",
    defaultBaseUrl: "https://api.anthropic.com/v1",
    requiresApiKey: true,
    needsBaseUrl: false,
    models: ["claude-sonnet-4-20250514", "claude-3-5-sonnet-20241022", "claude-3-5-haiku-20241022"],
  },
  {
    id: "gemini",
    label: "Google Gemini",
    defaultBaseUrl: "https://generativelanguage.googleapis.com/v1beta",
    requiresApiKey: true,
    needsBaseUrl: false,
    models: ["gemini-2.5-flash", "gemini-2.5-pro", "gemini-2.0-flash"],
  },
  {
    id: "openrouter",
    label: "OpenRouter",
    defaultBaseUrl: "https://openrouter.ai/api/v1",
    requiresApiKey: true,
    needsBaseUrl: false,
    models: ["openai/gpt-4o-mini", "anthropic/claude-3.5-sonnet", "google/gemini-2.5-flash"],
  },
  {
    id: "ollama",
    label: "Ollama",
    defaultBaseUrl: "http://localhost:11434/v1",
    requiresApiKey: false,
    needsBaseUrl: true,
    models: ["llama3.2", "qwen2.5:7b", "mistral", "gemma3"],
  },
  {
    id: "custom",
    label: "Custom",
    defaultBaseUrl: "",
    requiresApiKey: false,
    needsBaseUrl: true,
    models: [],
  },
];

export function getProviderMeta(id: AiProviderId): AiProviderMeta {
  return AI_PROVIDERS.find((p) => p.id === id) ?? AI_PROVIDERS[0];
}

export function getEffectiveModel(ai: AiSettings): string {
  if (ai.useCustomModel || ai.provider === "custom") {
    return ai.customModel.trim();
  }
  return ai.model.trim() || getProviderMeta(ai.provider).models[0] || "";
}

export function isAiConfigured(ai: AiSettings): boolean {
  const meta = getProviderMeta(ai.provider);
  const model = getEffectiveModel(ai);
  if (!model) return false;
  if (meta.requiresApiKey && !ai.apiKey.trim()) return false;
  if (ai.provider === "custom" && !ai.baseUrl.trim()) return false;
  return true;
}

function resolveBaseUrl(ai: AiSettings): string {
  const raw = ai.baseUrl.trim() || getProviderMeta(ai.provider).defaultBaseUrl;
  return raw.replace(/\/+$/, "");
}

interface PdfAttachment {
  fileName: string;
  base64: string;
  fallbackText: string;
}

interface RequestOptions {
  system: string;
  messages: Array<{ role: "user" | "assistant"; content: string }>;
  pdf?: PdfAttachment;
  temperature?: number;
}

async function readErrorMessage(res: Response): Promise<string> {
  try {
    const data = await res.json();
    const msg =
      data?.error?.message ??
      data?.error ??
      data?.message;
    if (typeof msg === "string" && msg.trim()) return msg.trim();
  } catch {
    // ignore json parse failure
  }
  return `AI request failed (${res.status})`;
}

async function callOpenAiCompatible(
  ai: AiSettings,
  model: string,
  opts: RequestOptions,
  includePdfFileBlock: boolean
): Promise<string> {
  const baseUrl = resolveBaseUrl(ai);
  if (!baseUrl) throw new Error("Base URL is required for custom AI provider.");

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (ai.apiKey.trim()) {
    headers.Authorization = `Bearer ${ai.apiKey.trim()}`;
  }

  const formattedMessages = [
    { role: "system", content: opts.system },
    ...opts.messages.map((m, idx) => {
      const isLastUser = idx === opts.messages.length - 1 && m.role === "user";
      if (isLastUser && opts.pdf) {
        if (includePdfFileBlock) {
          return {
            role: "user",
            content: [
              { type: "text", text: m.content },
              {
                type: "file",
                file: {
                  filename: opts.pdf.fileName,
                  file_data: `data:application/pdf;base64,${opts.pdf.base64}`,
                },
              },
            ],
          };
        }
        return {
          role: "user",
          content: `${m.content}\n\nExtracted PDF text:\n${opts.pdf.fallbackText || "(no readable text extracted)"}`,
        };
      }
      return { role: m.role, content: m.content };
    }),
  ];

  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      model,
      messages: formattedMessages,
      temperature: opts.temperature ?? 0.2,
    }),
  });

  if (!res.ok) {
    if (includePdfFileBlock && opts.pdf?.fallbackText) {
      return callOpenAiCompatible(ai, model, opts, false);
    }
    throw new Error(await readErrorMessage(res));
  }

  const data = await res.json();
  const content = data?.choices?.[0]?.message?.content;
  if (typeof content === "string") return content.trim();
  if (Array.isArray(content)) {
    return content
      .map((part) => (typeof part?.text === "string" ? part.text : ""))
      .join("")
      .trim();
  }
  return "";
}

async function callAnthropic(
  ai: AiSettings,
  model: string,
  opts: RequestOptions,
  includePdfBlock: boolean
): Promise<string> {
  const baseUrl = resolveBaseUrl(ai);
  const res = await fetch(`${baseUrl}/messages`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": ai.apiKey.trim(),
      "anthropic-version": "2023-06-01",
      "anthropic-dangerous-direct-browser-access": "true",
    },
    body: JSON.stringify({
      model,
      max_tokens: 2048,
      system: opts.system,
      temperature: opts.temperature ?? 0.2,
      messages: opts.messages.map((m, idx) => {
        const isLastUser = idx === opts.messages.length - 1 && m.role === "user";
        if (isLastUser && opts.pdf) {
          if (includePdfBlock) {
            return {
              role: "user",
              content: [
                {
                  type: "document",
                  source: {
                    type: "base64",
                    media_type: "application/pdf",
                    data: opts.pdf.base64,
                  },
                },
                { type: "text", text: m.content },
              ],
            };
          }
          return {
            role: "user",
            content: `${m.content}\n\nExtracted PDF text:\n${opts.pdf.fallbackText || "(no readable text extracted)"}`,
          };
        }
        return { role: m.role, content: m.content };
      }),
    }),
  });

  if (!res.ok) {
    if (includePdfBlock && opts.pdf?.fallbackText) {
      return callAnthropic(ai, model, opts, false);
    }
    throw new Error(await readErrorMessage(res));
  }

  const data = await res.json();
  const blocks: Array<{ type?: string; text?: string }> = data?.content ?? [];
  return blocks
    .filter((b) => b.type === "text" && typeof b.text === "string")
    .map((b) => b.text ?? "")
    .join("\n")
    .trim();
}

async function callGemini(
  ai: AiSettings,
  model: string,
  opts: RequestOptions,
  includePdfBlock: boolean
): Promise<string> {
  const baseUrl = resolveBaseUrl(ai);
  const url = `${baseUrl}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(
    ai.apiKey.trim()
  )}`;

  const contents = opts.messages.map((m, idx) => {
    const isLastUser = idx === opts.messages.length - 1 && m.role === "user";
    const role = m.role === "assistant" ? "model" : "user";
    if (isLastUser && opts.pdf) {
      if (includePdfBlock) {
        return {
          role,
          parts: [
            { inlineData: { mimeType: "application/pdf", data: opts.pdf.base64 } },
            { text: m.content },
          ],
        };
      }
      return {
        role,
        parts: [
          {
            text: `${m.content}\n\nExtracted PDF text:\n${opts.pdf.fallbackText || "(no readable text extracted)"}`,
          },
        ],
      };
    }
    return { role, parts: [{ text: m.content }] };
  });

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: opts.system }] },
      contents,
      generationConfig: { temperature: opts.temperature ?? 0.2 },
    }),
  });

  if (!res.ok) {
    if (includePdfBlock && opts.pdf?.fallbackText) {
      return callGemini(ai, model, opts, false);
    }
    throw new Error(await readErrorMessage(res));
  }

  const data = await res.json();
  const parts: Array<{ text?: string }> = data?.candidates?.[0]?.content?.parts ?? [];
  return parts
    .map((p) => p.text ?? "")
    .join("")
    .trim();
}

async function runAiRequest(ai: AiSettings, opts: RequestOptions): Promise<string> {
  if (!isAiConfigured(ai)) {
    throw new Error("Configure your AI provider and model in Settings first.");
  }
  const model = getEffectiveModel(ai);
  if (ai.provider === "anthropic") {
    return callAnthropic(ai, model, opts, Boolean(opts.pdf));
  }
  if (ai.provider === "gemini") {
    return callGemini(ai, model, opts, Boolean(opts.pdf));
  }
  const supportsFileBlock = ai.provider === "openai";
  return callOpenAiCompatible(ai, model, opts, supportsFileBlock && Boolean(opts.pdf));
}

function buildWorkspaceSummary(state: AppState): string {
  const month = computeOverviewMetrics(state.entries, state.platforms, "month", state.settings.monthlyGoal);
  const week = computeOverviewMetrics(state.entries, state.platforms, "week", state.settings.monthlyGoal);
  const all = computeOverviewMetrics(state.entries, state.platforms, "all", state.settings.monthlyGoal);
  const platformMap = new Map(state.platforms.map((p) => [p.id, p]));

  const pendingTotal = state.entries
    .filter((e) => e.status === "pending_payout" || e.status === "review")
    .reduce((s, e) => s + e.netAmount, 0);
  const paidTotal = state.entries
    .filter((e) => e.status === "paid")
    .reduce((s, e) => s + e.netAmount, 0);

  const recentEntries = state.entries
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 60)
    .map((e) => ({
      date: e.date,
      platform: platformMap.get(e.platformId)?.name ?? "Unknown",
      title: e.title,
      hours: e.hours,
      rate: e.rate,
      net: e.netAmount,
      status: e.status,
    }));

  const summary = {
    today: new Date().toISOString().slice(0, 10),
    currency: state.settings.currency,
    goals: {
      monthlyGoal: state.settings.monthlyGoal,
      weeklyHoursGoal: state.settings.weeklyHoursGoal,
    },
    metrics: {
      thisWeek: {
        earnings: Number(week.totalEarnings.toFixed(2)),
        hours: Number(week.totalHours.toFixed(2)),
        effectiveRate: Number(week.effectiveRate.toFixed(2)),
      },
      thisMonth: {
        earnings: Number(month.totalEarnings.toFixed(2)),
        hours: Number(month.totalHours.toFixed(2)),
        effectiveRate: Number(month.effectiveRate.toFixed(2)),
        consistencyPct: month.consistencyPct,
      },
      allTime: {
        earnings: Number(all.totalEarnings.toFixed(2)),
        hours: Number(all.totalHours.toFixed(2)),
        effectiveRate: Number(all.effectiveRate.toFixed(2)),
        paidTotal: Number(paidTotal.toFixed(2)),
        pendingTotal: Number(pendingTotal.toFixed(2)),
      },
    },
    platforms: state.platforms.map((p) => ({
      name: p.name,
      sector: p.sector,
      billingType: p.billingType,
      defaultRate: p.defaultRate,
      feePercent: p.feePercent,
      payoutCycle: p.payoutCycle,
      status: p.status,
    })),
    entryCount: state.entries.length,
    recentEntries,
  };

  return JSON.stringify(summary);
}

export async function sendAiChat(
  ai: AiSettings,
  history: ChatMessage[],
  userMessage: string,
  state: AppState
): Promise<string> {
  const system = [
    "You are the embedded assistant inside remot, a local-first remote-work earnings tracker.",
    "Answer concisely and accurately using only the workspace JSON below.",
    "Reply in the same language as the user's message.",
    `WORKSPACE_JSON: ${buildWorkspaceSummary(state)}`,
  ].join("\n");

  const recent = history.slice(-10).map((m) => ({ role: m.role, content: m.content }));
  const reply = await runAiRequest(ai, {
    system,
    messages: [...recent, { role: "user", content: userMessage }],
    temperature: 0.3,
  });

  return reply || "No response returned.";
}

function stripJsonFence(raw: string): string {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) return fenced[1].trim();
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start !== -1 && end > start) {
    return raw.slice(start, end + 1);
  }
  return raw.trim();
}

function normalizeDate(value: unknown): string {
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
    const parsed = new Date(trimmed);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toISOString().slice(0, 10);
    }
  }
  return new Date().toISOString().slice(0, 10);
}

function normalizeStatus(value: unknown): WorkStatus {
  const s = String(value ?? "").toLowerCase().trim();
  if (s === "active") return "active";
  if (s === "review") return "review";
  if (s === "pending_payout" || s === "pending") return "pending_payout";
  return "paid";
}

function normalizeSector(value: unknown): Sector {
  const str = String(value ?? "").trim().toLowerCase();
  const found = SECTORS.find((sec) => sec.toLowerCase() === str);
  return found ?? "Other";
}

interface RawExtractedEntry {
  platformName?: unknown;
  title?: unknown;
  date?: unknown;
  hours?: unknown;
  quantity?: unknown;
  rate?: unknown;
  amount?: unknown;
  status?: unknown;
  sector?: unknown;
}

export async function extractEarningsWithAi(
  ai: AiSettings,
  file: ParsedImportFile,
  state: AppState
): Promise<ExtractedImportItem[]> {
  const existingNames = state.platforms.map((p) => p.name);
  const system = [
    "You extract earnings/work entries from uploaded CSV, XLSX, XML, JSON, or PDF statements.",
    "Return ONLY valid JSON matching this exact schema with no extra commentary:",
    '{"entries":[{"platformName":"string","title":"string","date":"YYYY-MM-DD","hours":0,"quantity":1,"rate":0,"amount":0,"status":"paid|pending_payout|review|active","sector":"AI Training|Data Annotation|Freelance|Development|Consulting|Testing|Design|Content|Other"}]}',
    `Existing user platforms (prefer matching these exact names): ${JSON.stringify(existingNames)}.`,
    "If a row lists total amount without hours or rate, keep hours=0, quantity=1, and set amount to the numeric total.",
    "If a row lists hours and amount without rate, compute rate=amount/hours.",
    `Default today's date only when missing: ${new Date().toISOString().slice(0, 10)}.`,
    "Ignore header rows, totals/summary footer rows, and empty lines.",
  ].join("\n");

  const prompt =
    file.kind === "pdf"
      ? `Extract all work/earnings entries from the attached PDF file "${file.fileName}".`
      : `Extract all work/earnings entries from "${file.fileName}" (${file.kind.toUpperCase()}):\n\n${file.text}`;

  const rawReply = await runAiRequest(ai, {
    system,
    messages: [{ role: "user", content: prompt }],
    pdf:
      file.kind === "pdf" && file.base64
        ? { fileName: file.fileName, base64: file.base64, fallbackText: file.text }
        : undefined,
    temperature: 0,
  });

  const jsonText = stripJsonFence(rawReply);
  let parsed: { entries?: RawExtractedEntry[] } | RawExtractedEntry[];
  try {
    parsed = JSON.parse(jsonText) as { entries?: RawExtractedEntry[] } | RawExtractedEntry[];
  } catch {
    throw new Error("AI returned invalid JSON. Try another model or file.");
  }

  const rawEntries = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.entries) ? parsed.entries : [];
  if (rawEntries.length === 0) {
    throw new Error("No earnings entries found in this file.");
  }

  const byLowerName = new Map(state.platforms.map((p) => [p.name.trim().toLowerCase(), p]));

  return rawEntries.map((row, idx) => {
    const platformName = String(row.platformName ?? "").trim() || "Imported";
    const matched = byLowerName.get(platformName.toLowerCase());
    const billingType = matched?.billingType ?? "hourly";

    let hours = Math.max(0, Number(row.hours) || 0);
    let quantity = Math.max(0, Number(row.quantity) || 1);
    let rate = Math.max(0, Number(row.rate) || 0);
    const amount = Math.max(0, Number(row.amount) || 0);

    if (billingType === "hourly") {
      if (hours === 0 && amount > 0) {
        hours = 1;
        rate = Number(amount.toFixed(2));
      } else if (hours > 0 && rate === 0 && amount > 0) {
        rate = Number((amount / hours).toFixed(2));
      } else if (rate === 0 && matched?.defaultRate) {
        rate = matched.defaultRate;
      }
    } else if (rate === 0 && amount > 0) {
      rate = Number((amount / Math.max(1, quantity)).toFixed(2));
    }

    return {
      id: `imp-${Date.now().toString(36)}-${idx}`,
      selected: true,
      platformName: matched?.name ?? platformName,
      platformId: matched?.id ?? "",
      sector: matched?.sector ?? normalizeSector(row.sector),
      title: String(row.title ?? "").trim() || `${platformName} Earnings`,
      date: normalizeDate(row.date),
      hours: Number(hours.toFixed(2)),
      quantity: Math.max(1, Math.round(quantity)),
      rate: Number(rate.toFixed(2)),
      status: normalizeStatus(row.status),
    };
  });
}
