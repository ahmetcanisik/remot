import type { IncomingMessage, ServerResponse } from "node:http";
import { getDb } from "../db.ts";
import {
  enforceActiveSession,
  readJsonBody,
  requireAuth,
  sendError,
  sendJson,
} from "../security.ts";
import {
  VALID_AI_PROVIDERS,
  VALID_BILLING_TYPES,
  VALID_CURRENCIES,
  VALID_PAYOUT_CYCLES,
  VALID_PLATFORM_COLORS,
  VALID_PLATFORM_STATUS,
  VALID_THEMES,
  VALID_WORK_STATUS,
  toFiniteNumber,
  toSafeString,
} from "../validation.ts";

interface PlatformInput {
  id: string;
  name: string;
  sector: string;
  billingType: string;
  defaultRate: number;
  feePercent: number;
  payoutCycle: string;
  color: string;
  portalUrl?: string;
  status: string;
  createdAt: string;
}

interface EntryInput {
  id: string;
  platformId: string;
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

  // GET /api/v1/workspace
  if (method === "GET") {
    const [platformRows, entryRows, settingsRows] = await Promise.all([
      sql`SELECT * FROM platforms WHERE user_id = ${auth.sub} ORDER BY created_at ASC`,
      sql`SELECT * FROM work_entries WHERE user_id = ${auth.sub} ORDER BY work_date DESC, created_at DESC`,
      sql`SELECT * FROM user_settings WHERE user_id = ${auth.sub} LIMIT 1`,
    ]);

    const platforms = (platformRows as Array<Record<string, unknown>>).map((p) => ({
      id: String(p.id),
      name: String(p.name),
      sector: String(p.sector),
      billingType: String(p.billing_type),
      defaultRate: Number(p.default_rate) || 0,
      feePercent: Number(p.fee_percent) || 0,
      payoutCycle: String(p.payout_cycle),
      color: String(p.color),
      portalUrl: p.portal_url ? String(p.portal_url) : undefined,
      status: String(p.status),
      createdAt: new Date(String(p.created_at)).toISOString(),
    }));

    const entries = (entryRows as Array<Record<string, unknown>>).map((e) => ({
      id: String(e.id),
      platformId: String(e.platform_id),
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
      createdAt: new Date(String(e.created_at)).toISOString(),
    }));

    const s = (settingsRows as Array<Record<string, unknown>>)[0];
    const settings = {
      currency: s ? String(s.currency) : "USD",
      monthlyGoal: s ? Number(s.monthly_goal) || 3500 : 3500,
      weeklyHoursGoal: s ? Number(s.weekly_hours_goal) || 32 : 32,
      theme: s && s.theme === "nordic" ? "nordic" : "obsidian",
      ai: {
        provider: s ? String(s.ai_provider) : "openai",
        model: s ? String(s.ai_model) : "gpt-4o-mini",
        customModel: s ? String(s.ai_custom_model ?? "") : "",
        useCustomModel: s ? Boolean(s.ai_use_custom_model) : false,
        apiKey: "", // Intentionally never stored on server
        baseUrl: s ? String(s.ai_base_url ?? "") : "",
      },
    };

    sendJson(res, 200, {
      platforms,
      entries,
      timer: s?.active_timer ?? null,
      settings,
      setupCompleted: Boolean(s?.setup_completed),
      updatedAt: s?.updated_at ? new Date(String(s.updated_at)).toISOString() : null,
    });
    return true;
  }

  // PUT /api/v1/workspace
  if (method === "PUT") {
    const body = await readJsonBody(req);
    const rawPlatforms = Array.isArray(body.platforms) ? body.platforms : [];
    const rawEntries = Array.isArray(body.entries) ? body.entries : [];

    if (rawPlatforms.length > 200 || rawEntries.length > 5000) {
      sendError(res, 400, "Workspace exceeds maximum allowed size.");
      return true;
    }

    const platforms: PlatformInput[] = [];
    const platformMap = new Map<string, PlatformInput>();
    for (const item of rawPlatforms) {
      if (!item || typeof item !== "object") continue;
      const p = item as Record<string, unknown>;
      const id = toSafeString(p.id, 80);
      const name = toSafeString(p.name, 100);
      if (!id || !name) continue;
      const billingType = VALID_BILLING_TYPES.has(String(p.billingType))
        ? String(p.billingType)
        : "hourly";
      const normalized: PlatformInput = {
        id,
        name,
        sector: toSafeString(p.sector, 50, "Other"),
        billingType,
        defaultRate: Math.max(0, toFiniteNumber(p.defaultRate, 0)),
        feePercent: Math.min(100, Math.max(0, toFiniteNumber(p.feePercent, 0))),
        payoutCycle: VALID_PAYOUT_CYCLES.has(String(p.payoutCycle))
          ? String(p.payoutCycle)
          : "manual",
        color: VALID_PLATFORM_COLORS.has(String(p.color)) ? String(p.color) : "lavender",
        portalUrl: toSafeString(p.portalUrl, 400) || undefined,
        status: VALID_PLATFORM_STATUS.has(String(p.status)) ? String(p.status) : "active",
        createdAt: toSafeString(p.createdAt, 40, new Date().toISOString()),
      };
      platforms.push(normalized);
      platformMap.set(id, normalized);
    }

    const entries: EntryInput[] = [];
    for (const item of rawEntries) {
      if (!item || typeof item !== "object") continue;
      const e = item as Record<string, unknown>;
      const id = toSafeString(e.id, 80);
      const platformId = toSafeString(e.platformId, 80);
      if (!id || !platformId) continue;
      const hours = Math.max(0, toFiniteNumber(e.hours, 0));
      const quantity = Math.max(0, toFiniteNumber(e.quantity, 1));
      const rate = Math.max(0, toFiniteNumber(e.rate, 0));
      const plt = platformMap.get(platformId);
      const billing = plt?.billingType ?? "hourly";
      const gross =
        billing === "hourly"
          ? Number((hours * rate).toFixed(2))
          : Number((quantity * rate).toFixed(2));
      const feePct = plt?.feePercent ?? 0;
      const fee = Number(((gross * feePct) / 100).toFixed(2));
      const net = Number((gross - fee).toFixed(2));

      entries.push({
        id,
        platformId,
        title: toSafeString(e.title, 200, "Work Log"),
        date: toSafeString(e.date, 20, new Date().toISOString().slice(0, 10)),
        dueDate: toSafeString(e.dueDate, 20) || undefined,
        hours,
        quantity,
        rate,
        grossAmount: gross,
        feeAmount: fee,
        netAmount: net,
        status: VALID_WORK_STATUS.has(String(e.status)) ? String(e.status) : "active",
        paidAt: toSafeString(e.paidAt, 20) || undefined,
        createdAt: toSafeString(e.createdAt, 40, new Date().toISOString()),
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
    const theme = VALID_THEMES.has(String(rawSettings.theme)) ? String(rawSettings.theme) : "obsidian";
    const aiProvider = VALID_AI_PROVIDERS.has(String(rawAi.provider))
      ? String(rawAi.provider)
      : "openai";
    const aiModel = toSafeString(rawAi.model, 120, "gpt-4o-mini");
    const aiCustomModel = toSafeString(rawAi.customModel, 120, "");
    const aiUseCustomModel = Boolean(rawAi.useCustomModel);
    const aiBaseUrl = toSafeString(rawAi.baseUrl, 300, "");
    const setupCompleted = Boolean(body.setupCompleted);
    const activeTimerJson =
      body.timer && typeof body.timer === "object" ? JSON.stringify(body.timer) : null;

    // Atomic replacement scoped strictly to auth.sub
    const queries = [
      sql`DELETE FROM work_entries WHERE user_id = ${auth.sub}`,
      sql`DELETE FROM platforms WHERE user_id = ${auth.sub}`,
      ...platforms.map(
        (p) => sql`
          INSERT INTO platforms (
            user_id, id, name, sector, billing_type, default_rate, fee_percent,
            payout_cycle, color, portal_url, status, created_at, updated_at
          ) VALUES (
            ${auth.sub}, ${p.id}, ${p.name}, ${p.sector}, ${p.billingType}, ${p.defaultRate},
            ${p.feePercent}, ${p.payoutCycle}, ${p.color}, ${p.portalUrl ?? null}, ${p.status},
            ${p.createdAt}, NOW()
          )
        `
      ),
      ...entries.map(
        (e) => sql`
          INSERT INTO work_entries (
            user_id, id, platform_id, title, work_date, due_date, hours, quantity,
            rate, gross_amount, fee_amount, net_amount, status, paid_at, created_at, updated_at
          ) VALUES (
            ${auth.sub}, ${e.id}, ${e.platformId}, ${e.title}, ${e.date}, ${e.dueDate ?? null},
            ${e.hours}, ${e.quantity}, ${e.rate}, ${e.grossAmount}, ${e.feeAmount}, ${e.netAmount},
            ${e.status}, ${e.paidAt ?? null}, ${e.createdAt}, NOW()
          )
        `
      ),
      sql`
        INSERT INTO user_settings (
          user_id, currency, monthly_goal, weekly_hours_goal, theme,
          ai_provider, ai_model, ai_custom_model, ai_use_custom_model, ai_base_url,
          setup_completed, active_timer, updated_at
        ) VALUES (
          ${auth.sub}, ${currency}, ${monthlyGoal}, ${weeklyHoursGoal}, ${theme},
          ${aiProvider}, ${aiModel}, ${aiCustomModel}, ${aiUseCustomModel}, ${aiBaseUrl},
          ${setupCompleted}, ${activeTimerJson}::jsonb, NOW()
        )
        ON CONFLICT (user_id) DO UPDATE SET
          currency = EXCLUDED.currency,
          monthly_goal = EXCLUDED.monthly_goal,
          weekly_hours_goal = EXCLUDED.weekly_hours_goal,
          theme = EXCLUDED.theme,
          ai_provider = EXCLUDED.ai_provider,
          ai_model = EXCLUDED.ai_model,
          ai_custom_model = EXCLUDED.ai_custom_model,
          ai_use_custom_model = EXCLUDED.ai_use_custom_model,
          ai_base_url = EXCLUDED.ai_base_url,
          setup_completed = EXCLUDED.setup_completed,
          active_timer = EXCLUDED.active_timer,
          updated_at = NOW()
      `,
    ];

    await sql.transaction(queries);
    sendJson(res, 200, { ok: true, updatedAt: new Date().toISOString() });
    return true;
  }

  return false;
}
