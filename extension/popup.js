const DEFAULT_API = "https://remot-app.vercel.app";
const STORE_KEY = "remot_ext_state_v1";

const el = (id) => document.getElementById(id);

let session = { apiBase: DEFAULT_API, accessToken: "", refreshToken: "" };
let workspace = null;
let tickId = null;

function formatStopwatch(ms) {
  const sec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return [h, m, s].map((v) => String(v).padStart(2, "0")).join(":");
}

function elapsedMs(timer) {
  if (!timer) return 0;
  return (timer.accumulatedMs || 0) + (timer.running && timer.startedAt ? Date.now() - timer.startedAt : 0);
}

function showError(id, msg) {
  const node = el(id);
  if (!msg) {
    node.classList.add("hidden");
    node.textContent = "";
    return;
  }
  node.textContent = msg;
  node.classList.remove("hidden");
}

async function saveSession() {
  await chrome.storage.local.set({ [STORE_KEY]: session });
}

async function apiFetch(path, options = {}, retried = false) {
  const headers = {
    "Content-Type": "application/json",
    "X-Client-Platform": "web",
  };
  if (session.accessToken) headers.Authorization = `Bearer ${session.accessToken}`;

  const res = await fetch(`${session.apiBase}${path}`, {
    method: options.method || "GET",
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  if (res.status === 401 && session.refreshToken && !retried) {
    const r = await fetch(`${session.apiBase}/api/v1/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Client-Platform": "web" },
      body: JSON.stringify({ refreshToken: session.refreshToken }),
    });
    if (r.ok) {
      const data = await r.json();
      session.accessToken = data.accessToken;
      if (data.refreshToken) session.refreshToken = data.refreshToken;
      await saveSession();
      return apiFetch(path, options, true);
    }
  }
  return res;
}

function renderTimer() {
  const timer = workspace?.timer || null;
  el("stopwatch").textContent = formatStopwatch(elapsedMs(timer));
  el("status-label").textContent = timer?.running ? "Running" : timer ? "Paused" : "Ready";
  el("status-dot").classList.toggle("running", Boolean(timer?.running));

  el("start-btn").classList.toggle("hidden", Boolean(timer));
  el("pause-btn").classList.toggle("hidden", !timer?.running);
  el("resume-btn").classList.toggle("hidden", !timer || Boolean(timer.running));
  el("stop-btn").classList.toggle("hidden", !timer);

  if (tickId) {
    clearInterval(tickId);
    tickId = null;
  }
  if (timer?.running) {
    tickId = setInterval(() => {
      el("stopwatch").textContent = formatStopwatch(elapsedMs(workspace?.timer));
    }, 500);
  }
}

function renderWorkspace() {
  const select = el("project-select");
  select.innerHTML = "";
  const projects = workspace?.projects || [];
  for (const p of projects) {
    const opt = document.createElement("option");
    opt.value = p.id;
    opt.textContent = p.name;
    select.appendChild(opt);
  }
  if (workspace?.timer?.projectId) {
    select.value = workspace.timer.projectId;
    el("session-title").value = workspace.timer.title || "";
  }
  el("open-dashboard").href = `${session.apiBase}/dashboard`;
  el("auth-view").classList.add("hidden");
  el("timer-view").classList.remove("hidden");
  renderTimer();
}

async function loadWorkspace() {
  const res = await apiFetch("/api/v1/workspace");
  if (!res.ok) throw new Error("Please sign in again.");
  workspace = await res.json();
  el("sync-note").textContent = `Synced · rev ${workspace.revision || 1}`;
  renderWorkspace();
}

async function pushWorkspace(mutator) {
  showError("timer-error", "");
  if (!workspace) return;
  const next = JSON.parse(JSON.stringify(workspace));
  mutator(next);
  next.baseRevision = workspace.revision;

  const res = await apiFetch("/api/v1/workspace", { method: "PUT", body: next });
  if (res.status === 409) {
    const conflict = await res.json();
    if (conflict.workspace) {
      workspace = conflict.workspace;
      renderWorkspace();
      showError("timer-error", "Updated from another device. Try again.");
      return;
    }
  }
  if (!res.ok) {
    showError("timer-error", "Could not sync change.");
    return;
  }
  const saved = await res.json();
  workspace = { ...next, revision: saved.revision };
  el("sync-note").textContent = `Synced · rev ${saved.revision}`;
  renderTimer();
}

async function init() {
  const stored = await chrome.storage.local.get(STORE_KEY);
  if (stored[STORE_KEY]) {
    session = { ...session, ...stored[STORE_KEY] };
  }
  el("api-base").value = session.apiBase || DEFAULT_API;

  if (session.accessToken) {
    try {
      await loadWorkspace();
      return;
    } catch {
      session.accessToken = "";
    }
  }
  el("timer-view").classList.add("hidden");
  el("auth-view").classList.remove("hidden");
}

el("login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  showError("auth-error", "");
  const base = (el("api-base").value.trim() || DEFAULT_API).replace(/\/+$/, "");
  session.apiBase = base;

  try {
    const res = await fetch(`${base}/api/v1/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Client-Platform": "web" },
      body: JSON.stringify({
        email: el("email").value.trim(),
        password: el("password").value,
        remember: true,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      showError("auth-error", data.error || "Sign in failed.");
      return;
    }
    session.accessToken = data.accessToken;
    session.refreshToken = data.refreshToken || "";
    await saveSession();
    await loadWorkspace();
  } catch {
    showError("auth-error", "Unable to reach server.");
  }
});

el("start-btn").addEventListener("click", () => {
  const projectId = el("project-select").value;
  if (!projectId) return;
  const prj = (workspace.projects || []).find((p) => p.id === projectId);
  const title = el("session-title").value.trim() || "Focus Session";
  void pushWorkspace((ws) => {
    ws.timer = {
      projectId,
      title,
      rate: prj ? prj.defaultRate : 0,
      startedAt: Date.now(),
      accumulatedMs: 0,
      running: true,
    };
    ws.timerUpdatedAt = new Date().toISOString();
  });
});

el("pause-btn").addEventListener("click", () => {
  void pushWorkspace((ws) => {
    if (!ws.timer?.running) return;
    ws.timer = {
      ...ws.timer,
      accumulatedMs: elapsedMs(ws.timer),
      startedAt: null,
      running: false,
    };
    ws.timerUpdatedAt = new Date().toISOString();
  });
});

el("resume-btn").addEventListener("click", () => {
  void pushWorkspace((ws) => {
    if (!ws.timer || ws.timer.running) return;
    ws.timer = { ...ws.timer, startedAt: Date.now(), running: true };
    ws.timerUpdatedAt = new Date().toISOString();
  });
});

el("stop-btn").addEventListener("click", () => {
  void pushWorkspace((ws) => {
    if (!ws.timer) return;
    const ms = elapsedMs(ws.timer);
    const hours = Math.max(0.05, Number((ms / 3_600_000).toFixed(2)));
    const prj = (ws.projects || []).find((p) => p.id === ws.timer.projectId);
    const rate = ws.timer.rate || prj?.defaultRate || 0;
    const gross = (prj?.billingType || "hourly") === "hourly" ? +(hours * rate).toFixed(2) : +rate.toFixed(2);
    const fee = +((gross * (prj?.feePercent || 0)) / 100).toFixed(2);
    const net = +(gross - fee).toFixed(2);
    const now = new Date().toISOString();
    ws.entries = [
      {
        id: `ent-${Date.now().toString(36)}`,
        projectId: ws.timer.projectId,
        title: ws.timer.title || "Timed Session",
        date: now.slice(0, 10),
        hours,
        quantity: 1,
        rate,
        grossAmount: gross,
        feeAmount: fee,
        netAmount: net,
        status: "pending_payout",
        createdAt: now,
        updatedAt: now,
      },
      ...(ws.entries || []),
    ];
    ws.timer = null;
    ws.timerUpdatedAt = now;
  });
});

el("logout-btn").addEventListener("click", async () => {
  session.accessToken = "";
  session.refreshToken = "";
  workspace = null;
  await saveSession();
  if (tickId) {
    clearInterval(tickId);
    tickId = null;
  }
  el("timer-view").classList.add("hidden");
  el("auth-view").classList.remove("hidden");
});

void init();
