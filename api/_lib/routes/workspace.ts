import type { IncomingMessage, ServerResponse } from "node:http";
import { decryptText, encryptText } from "../crypto.js";
import { getDb } from "../db.js";
import {
  enforceActiveSession,
  readJsonBody,
  requireAuth,
  sendError,
  sendJson,
} from "../security.js";
import {
  VALID_AI_PROVIDERS,
  VALID_BILLING_TYPES,
  VALID_CURRENCIES,
  VALID_PAYOUT_CYCLES,
  VALID_PROJECT_COLORS,
  VALID_PROJECT_STATUS,
  VALID_THEMES,
  VALID_WORK_STATUS,
  toFiniteNumber,
  toSafeString,
} from "../validation.js";

const VALID_TODO_PRIORITIES = new Set(["low", "medium", "high"]);

let schemaMigrationsReady: Promise<void> | null = null;

function ensureWorkspaceColumns(sql: ReturnType<typeof getDb>): Promise<void> {
  if (!schemaMigrationsReady) {
    schemaMigrationsReady = Promise.all([
      sql`ALTER TABLE platforms ADD COLUMN IF NOT EXISTS platform TEXT NOT NULL DEFAULT ''`,
      sql`ALTER TABLE platforms ADD COLUMN IF NOT EXISTS currency TEXT`,
      sql`ALTER TABLE user_settings ADD COLUMN IF NOT EXISTS custom_platforms JSONB NOT NULL DEFAULT '[]'::jsonb`,
      sql`ALTER TABLE user_settings ADD COLUMN IF NOT EXISTS ai_api_key_enc TEXT NOT NULL DEFAULT ''`,
      sql`ALTER TABLE user_settings ADD COLUMN IF NOT EXISTS workspace_revision BIGINT NOT NULL DEFAULT 1`,
      sql`ALTER TABLE user_settings ADD COLUMN IF NOT EXISTS timer_updated_at TIMESTAMPTZ`,
      sql`ALTER TABLE user_settings ADD COLUMN IF NOT EXISTS tax_rate_percent DOUBLE PRECISION NOT NULL DEFAULT 0`,
      sql`
        CREATE TABLE IF NOT EXISTS todos (
          user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          id TEXT NOT NULL,
          title TEXT NOT NULL,
          completed BOOLEAN NOT NULL DEFAULT FALSE,
          priority TEXT NOT NULL DEFAULT 'medium',
          due_date TEXT,
          project_id TEXT,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          PRIMARY KEY (user_id, id)
        )
      `,
      sql`
        CREATE TABLE IF NOT EXISTS notes (
          user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          id TEXT NOT NULL,
          title TEXT NOT NULL DEFAULT '',
          content TEXT NOT NULL DEFAULT '',
          project_id TEXT,
          tags JSONB NOT NULL DEFAULT '[]'::jsonb,
          pinned BOOLEAN NOT NULL DEFAULT FALSE,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          PRIMARY KEY (user_id, id)
        )
      `,
      sql`
        CREATE TABLE IF NOT EXISTS chat_sessions (
          user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          id TEXT NOT NULL,
          title TEXT NOT NULL DEFAULT 'New Chat',
          messages JSONB NOT NULL DEFAULT '[]'::jsonb,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          PRIMARY KEY (user_id, id)
        )
      `,
      sql`
        CREATE TABLE IF NOT EXISTS recurring_rules (
          user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          id TEXT NOT NULL,
          kind TEXT NOT NULL,
          title TEXT NOT NULL,
          frequency TEXT NOT NULL,
          next_run_date TEXT NOT NULL,
          active BOOLEAN NOT NULL DEFAULT TRUE,
          project_id TEXT,
          hours DOUBLE PRECISION,
          quantity DOUBLE PRECISION,
          rate DOUBLE PRECISION,
          priority TEXT,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          PRIMARY KEY (user_id, id)
        )
      `,
      sql`
        CREATE TABLE IF NOT EXISTS expenses (
          user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          id TEXT NOT NULL,
          title TEXT NOT NULL,
          category TEXT NOT NULL DEFAULT 'Other',
          amount DOUBLE PRECISION NOT NULL DEFAULT 0,
          currency TEXT NOT NULL DEFAULT 'USD',
          expense_date TEXT NOT NULL,
          project_id TEXT,
          deductible BOOLEAN NOT NULL DEFAULT TRUE,
          notes TEXT,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          PRIMARY KEY (user_id, id)
        )
      `,
    ])
      .then(() => undefined)
      .catch((err) => {
        schemaMigrationsReady = null;
        throw err;
      });
  }
  return schemaMigrationsReady;
}

interface ProjectInput {
  id: string;
  name: string;
  platform: string;
  sector: string;
  billingType: string;
  defaultRate: number;
  feePercent: number;
  payoutCycle: string;
  color: string;
  currency?: string;
  portalUrl?: string;
  status: string;
  createdAt: string;
  updatedAt: string;
}

interface EntryInput {
  id: string;
  projectId: string;
  title: string;
  date: string;
  dueDate?: string;
  hours: number;
  quantity: number;
  rate: number;
  grossAmount: number;
  feeAmount: number;
  netAmount: number;
  status: string;
  paidAt?: string;
  createdAt: string;
  updatedAt: string;
}

interface TodoInput {
  id: string;
  title: string;
  completed: boolean;
  priority: string;
  dueDate?: string;
  projectId?: string;
  createdAt: string;
  updatedAt: string;
}

interface NoteInput {
  id: string;
  title: string;
  content: string;
  projectId?: string;
  tags: string[];
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
}

interface ChatSessionInput {
  id: string;
  title: string;
  messages: Array<{ id: string; role: "user" | "assistant"; content: string; createdAt: string }>;
  createdAt: string;
  updatedAt: string;
}

function safeIso(value: unknown, fallbackIso: string): string {
  if (typeof value !== "string" || !value.trim()) return fallbackIso;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? new Date(ms).toISOString() : fallbackIso;
}

const VALID_RECURRING_FREQS = new Set(["weekly", "biweekly", "monthly"]);

interface RecurringRuleInput {
  id: string;
  kind: "entry" | "todo";
  title: string;
  frequency: string;
  nextRunDate: string;
  active: boolean;
  projectId?: string;
  hours?: number;
  quantity?: number;
  rate?: number;
  priority?: string;
  createdAt: string;
  updatedAt: string;
}

const VALID_EXPENSE_CATEGORIES = new Set([
  "Software & AI",
  "Hardware",
  "Internet & Utilities",
  "Platform & Bank Fees",
  "Workspace",
  "Tax & Legal",
  "Other",
]);

interface ExpenseInput {
  id: string;
  title: string;
  category: string;
  amount: number;
  currency: string;
  date: string;
  projectId?: string;
  deductible: boolean;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

async function loadUserWorkspace(sql: ReturnType<typeof getDb>, userId: string) {
  const [projectRows, entryRows, todoRows, noteRows, chatRows, recurringRows, expenseRows, settingsRows] = await Promise.all([
    sql`SELECT * FROM platforms WHERE user_id = ${userId} ORDER BY created_at ASC`,
    sql`SELECT * FROM work_entries WHERE user_id = ${userId} ORDER BY work_date DESC, created_at DESC`,
    sql`SELECT * FROM todos WHERE user_id = ${userId} ORDER BY created_at DESC`,
    sql`SELECT * FROM notes WHERE user_id = ${userId} ORDER BY pinned DESC, updated_at DESC`,
    sql`SELECT * FROM chat_sessions WHERE user_id = ${userId} ORDER BY updated_at DESC`,
    sql`SELECT * FROM recurring_rules WHERE user_id = ${userId} ORDER BY next_run_date ASC`,
    sql`SELECT * FROM expenses WHERE user_id = ${userId} ORDER BY expense_date DESC, created_at DESC`,
    sql`SELECT * FROM user_settings WHERE user_id = ${userId} LIMIT 1`,
  ]);

  const projects = (projectRows as Array<Record<string, unknown>>).map((p) => {
    const name = String(p.name);
    const createdAt = new Date(String(p.created_at)).toISOString();
    return {
      id: String(p.id),
      name,
      platform: p.platform ? String(p.platform) : name,
      sector: String(p.sector),
      billingType: String(p.billing_type),
      defaultRate: Number(p.default_rate) || 0,
      feePercent: Number(p.fee_percent) || 0,
      payoutCycle: String(p.payout_cycle),
      color: String(p.color),
      currency: p.currency && VALID_CURRENCIES.has(String(p.currency)) ? String(p.currency) : undefined,
      portalUrl: p.portal_url ? String(p.portal_url) : undefined,
      status: String(p.status),
      createdAt,
      updatedAt: p.updated_at ? new Date(String(p.updated_at)).toISOString() : createdAt,
    };
  });

  const entries = (entryRows as Array<Record<string, unknown>>).map((e) => {
    const createdAt = new Date(String(e.created_at)).toISOString();
    return {
      id: String(e.id),
      projectId: String(e.platform_id),
      title: String(e.title),
      date: String(e.work_date),
      dueDate: e.due_date ? String(e.due_date) : undefined,
      hours: Number(e.hours) || 0,
      quantity: Number(e.quantity) || 1,
      rate: Number(e.rate) || 0,
      grossAmount: Number(e.gross_amount) || 0,
      feeAmount: Number(e.fee_amount) || 0,
      netAmount: Number(e.net_amount) || 0,
      status: String(e.status),
      paidAt: e.paid_at ? String(e.paid_at) : undefined,
      createdAt,
      updatedAt: e.updated_at ? new Date(String(e.updated_at)).toISOString() : createdAt,
    };
  });

  const todos = (todoRows as Array<Record<string, unknown>>).map((t) => {
    const createdAt = new Date(String(t.created_at)).toISOString();
    return {
      id: String(t.id),
      title: String(t.title),
      completed: Boolean(t.completed),
      priority: VALID_TODO_PRIORITIES.has(String(t.priority)) ? String(t.priority) : "medium",
      dueDate: t.due_date ? String(t.due_date) : undefined,
      projectId: t.project_id ? String(t.project_id) : undefined,
      createdAt,
      updatedAt: t.updated_at ? new Date(String(t.updated_at)).toISOString() : createdAt,
    };
  });

  const notes = (noteRows as Array<Record<string, unknown>>).map((n) => {
    const createdAt = new Date(String(n.created_at)).toISOString();
    const rawTags = n.tags;
    const tags = Array.isArray(rawTags)
      ? rawTags.filter((tag): tag is string => typeof tag === "string" && tag.trim().length > 0).slice(0, 20)
      : [];
    return {
      id: String(n.id),
      title: String(n.title ?? ""),
      content: String(n.content ?? ""),
      projectId: n.project_id ? String(n.project_id) : undefined,
      tags,
      pinned: Boolean(n.pinned),
      createdAt,
      updatedAt: n.updated_at ? new Date(String(n.updated_at)).toISOString() : createdAt,
    };
  });

  const chatSessions = (chatRows as Array<Record<string, unknown>>).map((c) => {
    const createdAt = new Date(String(c.created_at)).toISOString();
    const rawMsgs = Array.isArray(c.messages) ? c.messages : [];
    const messages = rawMsgs
      .filter((m): m is Record<string, unknown> => Boolean(m && typeof m === "object"))
      .map((m) => ({
        id: String(m.id ?? ""),
        role: m.role === "assistant" ? ("assistant" as const) : ("user" as const),
        content: typeof m.content === "string" ? m.content : "",
        createdAt: typeof m.createdAt === "string" ? m.createdAt : createdAt,
      }))
      .slice(0, 100);
    return {
      id: String(c.id),
      title: String(c.title ?? "New Chat"),
      messages,
      createdAt,
      updatedAt: c.updated_at ? new Date(String(c.updated_at)).toISOString() : createdAt,
    };
  });

  const recurringRules = (recurringRows as Array<Record<string, unknown>>).map((r) => {
    const createdAt = new Date(String(r.created_at)).toISOString();
    return {
      id: String(r.id),
      kind: r.kind === "todo" ? ("todo" as const) : ("entry" as const),
      title: String(r.title),
      frequency: VALID_RECURRING_FREQS.has(String(r.frequency)) ? String(r.frequency) : "monthly",
      nextRunDate: String(r.next_run_date),
      active: Boolean(r.active),
      projectId: r.project_id ? String(r.project_id) : undefined,
      hours: r.hours !== null && r.hours !== undefined ? Number(r.hours) : undefined,
      quantity: r.quantity !== null && r.quantity !== undefined ? Number(r.quantity) : undefined,
      rate: r.rate !== null && r.rate !== undefined ? Number(r.rate) : undefined,
      priority: r.priority && VALID_TODO_PRIORITIES.has(String(r.priority)) ? String(r.priority) : undefined,
      createdAt,
      updatedAt: r.updated_at ? new Date(String(r.updated_at)).toISOString() : createdAt,
    };
  });

  const expenses = (expenseRows as Array<Record<string, unknown>>).map((x) => {
    const createdAt = new Date(String(x.created_at)).toISOString();
    return {
      id: String(x.id),
      title: String(x.title),
      category: VALID_EXPENSE_CATEGORIES.has(String(x.category)) ? String(x.category) : "Other",
      amount: Number(x.amount) || 0,
      currency: VALID_CURRENCIES.has(String(x.currency)) ? String(x.currency) : "USD",
      date: String(x.expense_date),
      projectId: x.project_id ? String(x.project_id) : undefined,
      deductible: Boolean(x.deductible),
      notes: x.notes ? String(x.notes) : undefined,
      createdAt,
      updatedAt: x.updated_at ? new Date(String(x.updated_at)).toISOString() : createdAt,
    };
  });

  const s = (settingsRows as Array<Record<string, unknown>>)[0];
  let activeTimer: Record<string, unknown> | null = null;
  if (s?.active_timer && typeof s.active_timer === "object") {
    const rawTimer = s.active_timer as Record<string, unknown>;
    const { platformId: legacyTimerPlatformId, ...restTimer } = rawTimer;
    activeTimer = {
      ...restTimer,
      projectId: restTimer.projectId ?? legacyTimerPlatformId ?? "",
    };
  }

  let decryptedApiKey = "";
  if (s?.ai_api_key_enc && typeof s.ai_api_key_enc === "string") {
    try {
      decryptedApiKey = decryptText(s.ai_api_key_enc);
    } catch {
      decryptedApiKey = "";
    }
  }

  const rawCustomPlatforms = s?.custom_platforms;
  const customPlatforms: string[] = Array.isArray(rawCustomPlatforms)
    ? rawCustomPlatforms
        .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
        .map((item) => item.trim().slice(0, 60))
        .slice(0, 50)
    : [];

  const settings = {
    currency: s ? String(s.currency) : "USD",
    monthlyGoal: s ? Number(s.monthly_goal) || 3500 : 3500,
    weeklyHoursGoal: s ? Number(s.weekly_hours_goal) || 32 : 32,
    taxRatePercent: s ? Math.min(60, Math.max(0, Number(s.tax_rate_percent) || 0)) : 0,
    theme: s && VALID_THEMES.has(String(s.theme)) ? String(s.theme) : "obsidian",
    ai: {
      provider: s ? String(s.ai_provider) : "gemini",
      model: s ? String(s.ai_model) : "gemini-2.5-flash-lite",
      customModel: s ? String(s.ai_custom_model ?? "") : "",
      useCustomModel: s ? Boolean(s.ai_use_custom_model) : false,
      apiKey: decryptedApiKey,
      baseUrl: s ? String(s.ai_base_url ?? "") : "",
    },
    customPlatforms,
  };

  const revision = s ? Math.max(1, Number(s.workspace_revision) || 1) : 1;
  const timerUpdatedAt = s?.timer_updated_at
    ? new Date(String(s.timer_updated_at)).toISOString()
    : null;

  return {
    projects,
    entries,
    todos,
    notes,
    chatSessions,
    recurringRules,
    expenses,
    timer: activeTimer,
    timerUpdatedAt,
    settings,
    setupCompleted: Boolean(s?.setup_completed),
    revision,
    updatedAt: s?.updated_at ? new Date(String(s.updated_at)).toISOString() : null,
  };
}

export async function handleWorkspaceRoute(
  req: IncomingMessage,
  res: ServerResponse,
  url: URL
): Promise<boolean> {
  const method = req.method ?? "GET";
  if (url.pathname !== "/api/v1/workspace") return false;

  const auth = requireAuth(req, res);
  if (!auth) return true;
  if (!(await enforceActiveSession(auth, res))) return true;

  const sql = getDb();
  await ensureWorkspaceColumns(sql);

  // GET /api/v1/workspace[?sinceRevision=N]
  if (method === "GET") {
    const sinceParam = url.searchParams.get("sinceRevision");
    if (sinceParam) {
      const sinceRevision = Number(sinceParam);
      if (Number.isInteger(sinceRevision) && sinceRevision > 0) {
        const rows = (await sql`
          SELECT workspace_revision FROM user_settings WHERE user_id = ${auth.sub} LIMIT 1
        `) as Array<Record<string, unknown>>;
        const currentRevision = rows[0] ? Math.max(1, Number(rows[0].workspace_revision) || 1) : 1;
        if (currentRevision === sinceRevision) {
          sendJson(res, 200, { unchanged: true, revision: currentRevision });
          return true;
        }
      }
    }

    const workspace = await loadUserWorkspace(sql, auth.sub);
    sendJson(res, 200, workspace);
    return true;
  }

  // PUT /api/v1/workspace
  if (method === "PUT") {
    const body = await readJsonBody(req);
    const revRows = (await sql`
      SELECT workspace_revision FROM user_settings WHERE user_id = ${auth.sub} LIMIT 1
    `) as Array<Record<string, unknown>>;
    const currentRevision = revRows[0] ? Math.max(1, Number(revRows[0].workspace_revision) || 1) : 0;

    if (
      typeof body.baseRevision === "number" &&
      Number.isInteger(body.baseRevision) &&
      currentRevision > 0 &&
      body.baseRevision !== currentRevision
    ) {
      const latest = await loadUserWorkspace(sql, auth.sub);
      sendJson(res, 409, {
        error: "Workspace has newer changes from another device.",
        conflict: true,
        workspace: latest,
      });
      return true;
    }

    const rawProjects = Array.isArray(body.projects)
      ? body.projects
      : Array.isArray(body.platforms)
      ? body.platforms
      : [];
    const rawEntries = Array.isArray(body.entries) ? body.entries : [];
    const rawTodos = Array.isArray(body.todos) ? body.todos : [];
    const rawNotes = Array.isArray(body.notes) ? body.notes : [];
    const rawChats = Array.isArray(body.chatSessions) ? body.chatSessions : [];
    const rawRecurring = Array.isArray(body.recurringRules) ? body.recurringRules : [];
    const rawExpenses = Array.isArray(body.expenses) ? body.expenses : [];

    if (
      rawProjects.length > 200 ||
      rawEntries.length > 5000 ||
      rawTodos.length > 1000 ||
      rawNotes.length > 1000 ||
      rawChats.length > 100 ||
      rawRecurring.length > 200 ||
      rawExpenses.length > 2000
    ) {
      sendError(res, 400, "Workspace exceeds maximum allowed size.");
      return true;
    }

    const nowIso = new Date().toISOString();

    const projects: ProjectInput[] = [];
    const projectMap = new Map<string, ProjectInput>();
    for (const item of rawProjects) {
      if (!item || typeof item !== "object") continue;
      const p = item as Record<string, unknown>;
      const id = toSafeString(p.id, 80);
      const name = toSafeString(p.name, 100);
      if (!id || !name) continue;
      const billingType = VALID_BILLING_TYPES.has(String(p.billingType))
        ? String(p.billingType)
        : "hourly";
      const createdAt = safeIso(p.createdAt, nowIso);
      const normalized: ProjectInput = {
        id,
        name,
        platform: toSafeString(p.platform, 100, name) || name,
        sector: toSafeString(p.sector, 50, "Other"),
        billingType,
        defaultRate: Math.max(0, toFiniteNumber(p.defaultRate, 0)),
        feePercent: Math.min(100, Math.max(0, toFiniteNumber(p.feePercent, 0))),
        payoutCycle: VALID_PAYOUT_CYCLES.has(String(p.payoutCycle))
          ? String(p.payoutCycle)
          : "manual",
        color: VALID_PROJECT_COLORS.has(String(p.color)) ? String(p.color) : "lavender",
        currency: p.currency && VALID_CURRENCIES.has(String(p.currency)) ? String(p.currency) : undefined,
        portalUrl: toSafeString(p.portalUrl, 400) || undefined,
        status: VALID_PROJECT_STATUS.has(String(p.status)) ? String(p.status) : "active",
        createdAt,
        updatedAt: safeIso(p.updatedAt, createdAt),
      };
      projects.push(normalized);
      projectMap.set(id, normalized);
    }

    const entries: EntryInput[] = [];
    for (const item of rawEntries) {
      if (!item || typeof item !== "object") continue;
      const e = item as Record<string, unknown>;
      const id = toSafeString(e.id, 80);
      const projectId = toSafeString(e.projectId ?? e.platformId, 80);
      if (!id || !projectId) continue;
      const hours = Math.max(0, toFiniteNumber(e.hours, 0));
      const quantity = Math.max(0, toFiniteNumber(e.quantity, 1));
      const rate = Math.max(0, toFiniteNumber(e.rate, 0));
      const prj = projectMap.get(projectId);
      const billing = prj?.billingType ?? "hourly";
      const gross =
        billing === "hourly"
          ? Number((hours * rate).toFixed(2))
          : Number((quantity * rate).toFixed(2));
      const feePct = prj?.feePercent ?? 0;
      const fee = Number(((gross * feePct) / 100).toFixed(2));
      const net = Number((gross - fee).toFixed(2));
      const createdAt = safeIso(e.createdAt, nowIso);

      entries.push({
        id,
        projectId,
        title: toSafeString(e.title, 200, "Work Log"),
        date: toSafeString(e.date, 20, nowIso.slice(0, 10)),
        dueDate: toSafeString(e.dueDate, 20) || undefined,
        hours,
        quantity,
        rate,
        grossAmount: gross,
        feeAmount: fee,
        netAmount: net,
        status: VALID_WORK_STATUS.has(String(e.status)) ? String(e.status) : "active",
        paidAt: toSafeString(e.paidAt, 20) || undefined,
        createdAt,
        updatedAt: safeIso(e.updatedAt, createdAt),
      });
    }

    const todos: TodoInput[] = [];
    for (const item of rawTodos) {
      if (!item || typeof item !== "object") continue;
      const t = item as Record<string, unknown>;
      const id = toSafeString(t.id, 80);
      const title = toSafeString(t.title, 300);
      if (!id || !title) continue;
      const createdAt = safeIso(t.createdAt, nowIso);
      todos.push({
        id,
        title,
        completed: Boolean(t.completed),
        priority: VALID_TODO_PRIORITIES.has(String(t.priority)) ? String(t.priority) : "medium",
        dueDate: toSafeString(t.dueDate, 20) || undefined,
        projectId: toSafeString(t.projectId, 80) || undefined,
        createdAt,
        updatedAt: safeIso(t.updatedAt, createdAt),
      });
    }

    const notes: NoteInput[] = [];
    for (const item of rawNotes) {
      if (!item || typeof item !== "object") continue;
      const n = item as Record<string, unknown>;
      const id = toSafeString(n.id, 80);
      if (!id) continue;
      const createdAt = safeIso(n.createdAt, nowIso);
      const seenTags = new Set<string>();
      const tags: string[] = [];
      if (Array.isArray(n.tags)) {
        for (const rawTag of n.tags) {
          const clean = toSafeString(rawTag, 40);
          if (!clean) continue;
          const lower = clean.toLowerCase();
          if (seenTags.has(lower)) continue;
          seenTags.add(lower);
          tags.push(clean);
          if (tags.length >= 20) break;
        }
      }
      notes.push({
        id,
        title: toSafeString(n.title, 160, ""),
        content: typeof n.content === "string" ? n.content.slice(0, 50_000) : "",
        projectId: toSafeString(n.projectId, 80) || undefined,
        tags,
        pinned: Boolean(n.pinned),
        createdAt,
        updatedAt: safeIso(n.updatedAt, createdAt),
      });
    }

    const chatSessions: ChatSessionInput[] = [];
    for (const item of rawChats) {
      if (!item || typeof item !== "object") continue;
      const c = item as Record<string, unknown>;
      const id = toSafeString(c.id, 80);
      if (!id) continue;
      const createdAt = safeIso(c.createdAt, nowIso);
      const rawMsgs = Array.isArray(c.messages) ? c.messages : [];
      const messages = rawMsgs
        .filter((m): m is Record<string, unknown> => Boolean(m && typeof m === "object"))
        .slice(-100)
        .map((m) => ({
          id: toSafeString(m.id, 80, `msg-${Date.now()}`),
          role: m.role === "assistant" ? ("assistant" as const) : ("user" as const),
          content: typeof m.content === "string" ? m.content.slice(0, 32_000) : "",
          createdAt: safeIso(m.createdAt, createdAt),
        }));
      chatSessions.push({
        id,
        title: toSafeString(c.title, 100, "New Chat") || "New Chat",
        messages,
        createdAt,
        updatedAt: safeIso(c.updatedAt, createdAt),
      });
    }

    const recurringRules: RecurringRuleInput[] = [];
    for (const item of rawRecurring) {
      if (!item || typeof item !== "object") continue;
      const r = item as Record<string, unknown>;
      const id = toSafeString(r.id, 80);
      const title = toSafeString(r.title, 200);
      if (!id || !title) continue;
      const createdAt = safeIso(r.createdAt, nowIso);
      recurringRules.push({
        id,
        kind: r.kind === "todo" ? "todo" : "entry",
        title,
        frequency: VALID_RECURRING_FREQS.has(String(r.frequency)) ? String(r.frequency) : "monthly",
        nextRunDate: toSafeString(r.nextRunDate, 20, nowIso.slice(0, 10)),
        active: Boolean(r.active),
        projectId: toSafeString(r.projectId, 80) || undefined,
        hours: r.hours !== undefined ? Math.max(0, toFiniteNumber(r.hours, 0)) : undefined,
        quantity: r.quantity !== undefined ? Math.max(1, toFiniteNumber(r.quantity, 1)) : undefined,
        rate: r.rate !== undefined ? Math.max(0, toFiniteNumber(r.rate, 0)) : undefined,
        priority: r.priority && VALID_TODO_PRIORITIES.has(String(r.priority)) ? String(r.priority) : undefined,
        createdAt,
        updatedAt: safeIso(r.updatedAt, createdAt),
      });
    }

    const expenses: ExpenseInput[] = [];
    for (const item of rawExpenses) {
      if (!item || typeof item !== "object") continue;
      const x = item as Record<string, unknown>;
      const id = toSafeString(x.id, 80);
      const title = toSafeString(x.title, 200);
      if (!id || !title) continue;
      const createdAt = safeIso(x.createdAt, nowIso);
      expenses.push({
        id,
        title,
        category: VALID_EXPENSE_CATEGORIES.has(String(x.category)) ? String(x.category) : "Other",
        amount: Math.max(0, toFiniteNumber(x.amount, 0)),
        currency: VALID_CURRENCIES.has(String(x.currency)) ? String(x.currency) : "USD",
        date: toSafeString(x.date, 20, nowIso.slice(0, 10)),
        projectId: toSafeString(x.projectId, 80) || undefined,
        deductible: Boolean(x.deductible),
        notes: toSafeString(x.notes, 500) || undefined,
        createdAt,
        updatedAt: safeIso(x.updatedAt, createdAt),
      });
    }

    const rawSettings =
      body.settings && typeof body.settings === "object"
        ? (body.settings as Record<string, unknown>)
        : {};
    const rawAi =
      rawSettings.ai && typeof rawSettings.ai === "object"
        ? (rawSettings.ai as Record<string, unknown>)
        : {};

    const currency = VALID_CURRENCIES.has(String(rawSettings.currency))
      ? String(rawSettings.currency)
      : "USD";
    const monthlyGoal = Math.max(0, toFiniteNumber(rawSettings.monthlyGoal, 3500));
    const weeklyHoursGoal = Math.max(0, toFiniteNumber(rawSettings.weeklyHoursGoal, 32));
    const taxRatePercent = Math.min(60, Math.max(0, toFiniteNumber(rawSettings.taxRatePercent, 0)));
    const theme = VALID_THEMES.has(String(rawSettings.theme)) ? String(rawSettings.theme) : "obsidian";
    const aiProvider = VALID_AI_PROVIDERS.has(String(rawAi.provider))
      ? String(rawAi.provider)
      : "gemini";
    const aiModel = toSafeString(rawAi.model, 120, "gemini-2.5-flash-lite");
    const aiCustomModel = toSafeString(rawAi.customModel, 120, "");
    const aiUseCustomModel = Boolean(rawAi.useCustomModel);
    const aiBaseUrl = toSafeString(rawAi.baseUrl, 300, "");
    const rawApiKey = typeof rawAi.apiKey === "string" ? rawAi.apiKey.trim().slice(0, 400) : "";
    const aiApiKeyEnc = rawApiKey ? encryptText(rawApiKey) : "";

    const setupCompleted = Boolean(body.setupCompleted);
    const activeTimerJson =
      body.timer && typeof body.timer === "object" ? JSON.stringify(body.timer) : null;
    const timerUpdatedAt =
      typeof body.timerUpdatedAt === "string" && body.timerUpdatedAt.trim()
        ? safeIso(body.timerUpdatedAt, nowIso)
        : null;

    const seenCustom = new Set<string>();
    const customPlatforms: string[] = [];
    if (Array.isArray(rawSettings.customPlatforms)) {
      for (const item of rawSettings.customPlatforms) {
        const clean = toSafeString(item, 60);
        if (!clean) continue;
        const lower = clean.toLowerCase();
        if (seenCustom.has(lower)) continue;
        seenCustom.add(lower);
        customPlatforms.push(clean);
        if (customPlatforms.length >= 50) break;
      }
    }
    const customPlatformsJson = JSON.stringify(customPlatforms);
    const nextRevision = currentRevision + 1;

    // Atomic replacement scoped strictly to auth.sub
    const queries = [
      sql`DELETE FROM work_entries WHERE user_id = ${auth.sub}`,
      sql`DELETE FROM platforms WHERE user_id = ${auth.sub}`,
      sql`DELETE FROM todos WHERE user_id = ${auth.sub}`,
      sql`DELETE FROM notes WHERE user_id = ${auth.sub}`,
      sql`DELETE FROM chat_sessions WHERE user_id = ${auth.sub}`,
      sql`DELETE FROM recurring_rules WHERE user_id = ${auth.sub}`,
      sql`DELETE FROM expenses WHERE user_id = ${auth.sub}`,
      ...projects.map(
        (p) => sql`
          INSERT INTO platforms (
            user_id, id, name, platform, sector, billing_type, default_rate, fee_percent,
            payout_cycle, color, currency, portal_url, status, created_at, updated_at
          ) VALUES (
            ${auth.sub}, ${p.id}, ${p.name}, ${p.platform}, ${p.sector}, ${p.billingType}, ${p.defaultRate},
            ${p.feePercent}, ${p.payoutCycle}, ${p.color}, ${p.currency ?? null}, ${p.portalUrl ?? null}, ${p.status},
            ${p.createdAt}, ${p.updatedAt}
          )
        `
      ),
      ...entries.map(
        (e) => sql`
          INSERT INTO work_entries (
            user_id, id, platform_id, title, work_date, due_date, hours, quantity,
            rate, gross_amount, fee_amount, net_amount, status, paid_at, created_at, updated_at
          ) VALUES (
            ${auth.sub}, ${e.id}, ${e.projectId}, ${e.title}, ${e.date}, ${e.dueDate ?? null},
            ${e.hours}, ${e.quantity}, ${e.rate}, ${e.grossAmount}, ${e.feeAmount}, ${e.netAmount},
            ${e.status}, ${e.paidAt ?? null}, ${e.createdAt}, ${e.updatedAt}
          )
        `
      ),
      ...todos.map(
        (t) => sql`
          INSERT INTO todos (
            user_id, id, title, completed, priority, due_date, project_id, created_at, updated_at
          ) VALUES (
            ${auth.sub}, ${t.id}, ${t.title}, ${t.completed}, ${t.priority},
            ${t.dueDate ?? null}, ${t.projectId ?? null}, ${t.createdAt}, ${t.updatedAt}
          )
        `
      ),
      ...notes.map(
        (n) => sql`
          INSERT INTO notes (
            user_id, id, title, content, project_id, tags, pinned, created_at, updated_at
          ) VALUES (
            ${auth.sub}, ${n.id}, ${n.title}, ${n.content}, ${n.projectId ?? null},
            ${JSON.stringify(n.tags)}::jsonb, ${n.pinned}, ${n.createdAt}, ${n.updatedAt}
          )
        `
      ),
      ...chatSessions.map(
        (c) => sql`
          INSERT INTO chat_sessions (
            user_id, id, title, messages, created_at, updated_at
          ) VALUES (
            ${auth.sub}, ${c.id}, ${c.title}, ${JSON.stringify(c.messages)}::jsonb,
            ${c.createdAt}, ${c.updatedAt}
          )
        `
      ),
      ...recurringRules.map(
        (r) => sql`
          INSERT INTO recurring_rules (
            user_id, id, kind, title, frequency, next_run_date, active,
            project_id, hours, quantity, rate, priority, created_at, updated_at
          ) VALUES (
            ${auth.sub}, ${r.id}, ${r.kind}, ${r.title}, ${r.frequency}, ${r.nextRunDate}, ${r.active},
            ${r.projectId ?? null}, ${r.hours ?? null}, ${r.quantity ?? null}, ${r.rate ?? null},
            ${r.priority ?? null}, ${r.createdAt}, ${r.updatedAt}
          )
        `
      ),
      ...expenses.map(
        (x) => sql`
          INSERT INTO expenses (
            user_id, id, title, category, amount, currency, expense_date,
            project_id, deductible, notes, created_at, updated_at
          ) VALUES (
            ${auth.sub}, ${x.id}, ${x.title}, ${x.category}, ${x.amount}, ${x.currency}, ${x.date},
            ${x.projectId ?? null}, ${x.deductible}, ${x.notes ?? null}, ${x.createdAt}, ${x.updatedAt}
          )
        `
      ),
      sql`
        INSERT INTO user_settings (
          user_id, currency, monthly_goal, weekly_hours_goal, tax_rate_percent, theme,
          ai_provider, ai_model, ai_custom_model, ai_use_custom_model, ai_base_url, ai_api_key_enc,
          setup_completed, active_timer, timer_updated_at, custom_platforms, workspace_revision, updated_at
        ) VALUES (
          ${auth.sub}, ${currency}, ${monthlyGoal}, ${weeklyHoursGoal}, ${taxRatePercent}, ${theme},
          ${aiProvider}, ${aiModel}, ${aiCustomModel}, ${aiUseCustomModel}, ${aiBaseUrl}, ${aiApiKeyEnc},
          ${setupCompleted}, ${activeTimerJson}::jsonb, ${timerUpdatedAt}, ${customPlatformsJson}::jsonb,
          ${nextRevision}, NOW()
        )
        ON CONFLICT (user_id) DO UPDATE SET
          currency = EXCLUDED.currency,
          monthly_goal = EXCLUDED.monthly_goal,
          weekly_hours_goal = EXCLUDED.weekly_hours_goal,
          tax_rate_percent = EXCLUDED.tax_rate_percent,
          theme = EXCLUDED.theme,
          ai_provider = EXCLUDED.ai_provider,
          ai_model = EXCLUDED.ai_model,
          ai_custom_model = EXCLUDED.ai_custom_model,
          ai_use_custom_model = EXCLUDED.ai_use_custom_model,
          ai_base_url = EXCLUDED.ai_base_url,
          ai_api_key_enc = EXCLUDED.ai_api_key_enc,
          setup_completed = EXCLUDED.setup_completed,
          active_timer = EXCLUDED.active_timer,
          timer_updated_at = EXCLUDED.timer_updated_at,
          custom_platforms = EXCLUDED.custom_platforms,
          workspace_revision = EXCLUDED.workspace_revision,
          updated_at = NOW()
      `,
    ];

    await sql.transaction(queries);
    sendJson(res, 200, { ok: true, revision: nextRevision, updatedAt: nowIso });
    return true;
  }

  return false;
}
