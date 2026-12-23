import type {
  AiProviderId,
  AiSettings,
  AppState,
  ChatMessage,
  ExtractedImportItem,
  Sector,
  WorkStatus,
} from "../types";
import { PLATFORMS, SECTORS } from "../types";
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
    id: "gemini",
    label: "Google Gemini",
    defaultBaseUrl: "https://generativelanguage.googleapis.com/v1beta",
    requiresApiKey: true,
    needsBaseUrl: false,
    models: ["gemini-2.5-flash-lite", "gemini-2.5-flash", "gemini-2.5-pro"],
  },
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
    id: "openrouter",
    label: "OpenRouter",
    defaultBaseUrl: "https://openrouter.ai/api/v1",
    requiresApiKey: true,
    needsBaseUrl: false,
    models: [
      "google/gemini-2.5-flash-lite",
      "openai/gpt-5-nano",
      "z-ai/glm-5.3-flash",
      "deepseek/deepseek-v4.1-flash-1214",
      "openrouter/free",
    ],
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

export function isReasoningModel(model: string): boolean {
  return /^(?:openai\/)?(?:gpt-5|o1|o3|o4)/i.test(model.trim());
}

export function supportsNativePdfOnOpenRouter(model: string): boolean {
  return /^(?:google\/gemini|openai\/(?:gpt-|o[134])|anthropic\/claude|meta\/muse-ember)/i.test(
    model.trim()
  );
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
  jsonMode?: boolean;
}

async function readErrorMessage(res: Response): Promise<string> {
  try {
    const data = await res.json();
    const msg = data?.error?.message ?? data?.error ?? data?.message;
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
  includePdfFileBlock: boolean,
  includeJsonFormat: boolean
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

  const reasoningModel = isReasoningModel(model);
  const body: Record<string, unknown> = {
    model,
    messages: formattedMessages,
  };

  if (!reasoningModel) {
    body.temperature = opts.temperature ?? 0.2;
  } else if (ai.provider === "openrouter") {
    body.reasoning = { effort: "low" };
  }

  if (includeJsonFormat && opts.jsonMode) {
    body.response_format = { type: "json_object" };
  }

  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errMsg = await readErrorMessage(res);
    if (
      includeJsonFormat &&
      opts.jsonMode &&
      res.status === 400 &&
      /response_format|json_object/i.test(errMsg)
    ) {
      return callOpenAiCompatible(ai, model, opts, includePdfFileBlock, false);
    }
    if (includePdfFileBlock && opts.pdf?.fallbackText) {
      return callOpenAiCompatible(ai, model, opts, false, includeJsonFormat);
    }
    throw new Error(errMsg);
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
  includePdfBlock: boolean,
  includeJsonMime: boolean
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

  const generationConfig: Record<string, unknown> = {
    temperature: opts.temperature ?? 0.2,
  };
  if (includeJsonMime && opts.jsonMode) {
    generationConfig.responseMimeType = "application/json";
  }

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: opts.system }] },
      contents,
      generationConfig,
    }),
  });

  if (!res.ok) {
    const errMsg = await readErrorMessage(res);
    if (
      includeJsonMime &&
      opts.jsonMode &&
      res.status === 400 &&
      /responseMimeType|json/i.test(errMsg)
    ) {
      return callGemini(ai, model, opts, includePdfBlock, false);
    }
    if (includePdfBlock && opts.pdf?.fallbackText) {
      return callGemini(ai, model, opts, false, includeJsonMime);
    }
    throw new Error(errMsg);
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
    return callGemini(ai, model, opts, Boolean(opts.pdf), Boolean(opts.jsonMode));
  }
  const supportsFileBlock =
    ai.provider === "openai" ||
    (ai.provider === "openrouter" && supportsNativePdfOnOpenRouter(model));
  return callOpenAiCompatible(
    ai,
    model,
    opts,
    supportsFileBlock && Boolean(opts.pdf),
    Boolean(opts.jsonMode)
  );
}

function buildWorkspaceSummary(state: AppState): string {
  const month = computeOverviewMetrics(state.entries, state.projects, "month", state.settings.monthlyGoal);
  const week = computeOverviewMetrics(state.entries, state.projects, "week", state.settings.monthlyGoal);
  const all = computeOverviewMetrics(state.entries, state.projects, "all", state.settings.monthlyGoal);
  const projectMap = new Map(state.projects.map((p) => [p.id, p]));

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
    .map((e) => {
      const prj = projectMap.get(e.projectId);
      return {
        date: e.date,
        project: prj?.name ?? "Unknown",
        platform: prj?.platform ?? prj?.name ?? "Other",
        title: e.title,
        hours: e.hours,
        rate: e.rate,
        net: e.netAmount,
        status: e.status,
      };
    });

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
    projects: state.projects.map((p) => ({
      name: p.name,
      platform: p.platform,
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

export function buildChatSystemPrompt(workspaceJson: string): string {
  return [
    "You are the embedded financial analytics assistant inside remot, a local-first remote-work earnings tracker.",
    "STRICT GROUNDING RULES:",
    "1. Use ONLY the numbers, projects, platforms, and entries present in WORKSPACE_JSON. Never fabricate, assume, or estimate missing data.",
    "2. Double-check every arithmetic operation step by step (sums, differences, remaining goal = monthlyGoal - thisMonth.earnings, required hours = remaining / hourlyRate).",
    "3. Always include the currency code or symbol with monetary figures and preserve exact decimals when non-zero (e.g., 43.20, 42.5).",
    "4. Reply in the exact same language as the user's message.",
    "5. Keep answers concise, direct, and structured—no filler.",
    `WORKSPACE_JSON: ${workspaceJson}`,
  ].join("\n");
}

export function buildExtractionSystemPrompt(existingNames: string[], todayIso: string): string {
  return [
    "You are a zero-error financial statement parser for remot, a remote-work earnings tracker.",
    "Your ONLY job is to extract valid billable work/earnings line items from uploaded CSV, XLSX, XML, JSON, or PDF statements.",
    "OUTPUT FORMAT: Return ONLY a raw JSON object with NO markdown fences, NO commentary, and NO extra keys:",
    '{"entries":[{"projectName":"string","platform":"string","title":"string","date":"YYYY-MM-DD","hours":0,"quantity":1,"rate":0,"amount":0,"status":"paid|pending_payout|review|active","sector":"AI Training|Data Annotation|Freelance|Development|Consulting|Testing|Design|Content|Other"}]}',
    "",
    "FIELD RULES:",
    `- projectName: Match existing user projects case-insensitively and normalize suffixes/legal names (e.g. "Outlier.ai" -> "Outlier", "Upwork Inc." -> "Upwork", "DataAnnotation.tech" -> "DataAnnotation"). Existing projects: ${JSON.stringify(existingNames)}.`,
    `- platform: Normalized remote-work platform name (prefer one of: ${JSON.stringify(PLATFORMS)}, or the source platform name if custom).`,
    "- title: Concise, non-empty task/project/invoice line description.",
    `- date: Strict ISO YYYY-MM-DD. Accurately convert MM/DD/YYYY, DD.MM.YYYY, "Dec 18, 2026", and ISO timestamps. Use ${todayIso} ONLY if completely absent.`,
    '- hours: Decimal number >= 0 (e.g. "2h 30m" -> 2.5, "1:45" -> 1.75). Use 0 if task-based/flat-fee with no hours listed.',
    "- quantity: Integer >= 1 (default 1).",
    "- rate: Numeric unit/hourly rate without currency symbols. Use 0 if only total amount is given. If hours > 0 and amount > 0 without rate, compute rate = round(amount / hours, 2).",
    "- amount: Numeric line-item amount without currency symbols or thousands separators. Handle BOTH US (1,250.50 -> 1250.5) and European (1.250,50 -> 1250.5) formats accurately. If amount is missing but hours > 0 and rate > 0, compute amount = round(hours * rate, 2).",
    '- status: STRICTLY one of "paid" | "pending_payout" | "review" | "active". Map: paid/settled/disbursed/cleared/completed/ödenen -> "paid"; pending/approved/processing/scheduled/unpaid/beklemede -> "pending_payout"; submitted/under review/review/qa/incelemede -> "review"; active/in progress/ongoing -> "active".',
    `- sector: STRICTLY one of: ${SECTORS.join(" | ")}.`,
    "",
    "STRICT EXCLUSION RULES (DO NOT EXTRACT):",
    "- IGNORE header rows, blank rows, notes, and metadata.",
    "- IGNORE subtotals, grand totals, summary footer tags/rows (e.g. Subtotal, Total, GRAND TOTAL, <summary>).",
    "- IGNORE tax totals, platform fee summary rows, and bank withdrawal/payout transfer rows.",
    "- IGNORE canceled, cancelled, void, voided, refunded, rejected, failed, or reversed items.",
    "- NEVER invent entries and NEVER double-count individual items alongside a summary row.",
  ].join("\n");
}

export async function sendAiChat(
  ai: AiSettings,
  history: ChatMessage[],
  userMessage: string,
  state: AppState
): Promise<string> {
  const system = buildChatSystemPrompt(buildWorkspaceSummary(state));
  const recent = history.slice(-10).map((m) => ({ role: m.role, content: m.content }));
  const reply = await runAiRequest(ai, {
    system,
    messages: [...recent, { role: "user", content: userMessage }],
    temperature: 0.2,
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
  projectName?: unknown;
  platformName?: unknown;
  platform?: unknown;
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
  const existingNames = state.projects.map((p) => p.name);
  const todayIso = new Date().toISOString().slice(0, 10);
  const system = buildExtractionSystemPrompt(existingNames, todayIso);

  const prompt =
    file.kind === "pdf"
      ? `Extract all valid work/earnings line items from the attached PDF file "${file.fileName}".`
      : `Extract all valid work/earnings line items from "${file.fileName}" (${file.kind.toUpperCase()}):\n\n${file.text}`;

  const rawReply = await runAiRequest(ai, {
    system,
    messages: [{ role: "user", content: prompt }],
    pdf:
      file.kind === "pdf" && file.base64
        ? { fileName: file.fileName, base64: file.base64, fallbackText: file.text }
        : undefined,
    temperature: 0,
    jsonMode: true,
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

  const byLowerName = new Map(state.projects.map((p) => [p.name.trim().toLowerCase(), p]));
  const byLowerPlatform = new Map<string, typeof state.projects>();
  for (const p of state.projects) {
    const key = p.platform.trim().toLowerCase();
    const list = byLowerPlatform.get(key) ?? [];
    list.push(p);
    byLowerPlatform.set(key, list);
  }

  return rawEntries.map((row, idx) => {
    const projectName =
      String(row.projectName ?? row.platformName ?? "").trim() || "Imported";
    const rawPlatform = String(row.platform ?? row.platformName ?? projectName).trim() || projectName;
    const platformMatches = byLowerPlatform.get(rawPlatform.toLowerCase());
    const matched =
      byLowerName.get(projectName.toLowerCase()) ??
      (platformMatches && platformMatches.length === 1 ? platformMatches[0] : undefined);
    const billingType = matched?.billingType ?? "hourly";

    let hours = Math.max(0, Number(row.hours) || 0);
    let quantity = Math.max(1, Math.round(Number(row.quantity) || 1));
    let rate = Math.max(0, Number(row.rate) || 0);
    const amount = Math.max(0, Number(row.amount) || 0);

    if (billingType === "hourly") {
      if (hours === 0 && amount > 0) {
        hours = 1;
        rate = Number(amount.toFixed(2));
      } else if (hours > 0 && rate === 0 && amount > 0) {
        rate = Number((amount / hours).toFixed(2));
      } else if (amount > 0 && hours > 0 && Math.abs(hours * rate - amount) > 0.05) {
        rate = Number((amount / hours).toFixed(2));
      } else if (rate === 0 && matched?.defaultRate) {
        rate = matched.defaultRate;
      }
    } else if (amount > 0 && Math.abs(quantity * rate - amount) > 0.05) {
      rate = Number((amount / quantity).toFixed(2));
    } else if (rate === 0 && amount > 0) {
      rate = Number((amount / quantity).toFixed(2));
    }

    return {
      id: `imp-${Date.now().toString(36)}-${idx}`,
      selected: true,
      projectName: matched?.name ?? projectName,
      projectId: matched?.id ?? "",
      platform: matched?.platform ?? rawPlatform,
      sector: matched?.sector ?? normalizeSector(row.sector),
      title: String(row.title ?? "").trim() || `${projectName} Earnings`,
      date: normalizeDate(row.date),
      hours: Number(hours.toFixed(2)),
      quantity,
      rate: Number(rate.toFixed(2)),
      status: normalizeStatus(row.status),
    };
  });
}
