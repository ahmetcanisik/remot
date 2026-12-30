import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  Layers,
  LogOut,
  Palette,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import { PROJECT_COLORS, type AiProviderId, type Project } from "../../types";
import { useApp } from "../../store/AppContext";
import { useAuth } from "../../store/AuthContext";
import { PROJECT_PRESETS, type ProjectPreset } from "../../data/seed";
import { AI_PROVIDERS, getProviderMeta } from "../../lib/ai";
import { ProjectModal } from "../modals/ProjectModal";
import { RemotLogo } from "../brand/RemotLogo";

const OTHER_MODEL = "__other__";

const STEPS = [
  { id: 1, label: "Welcome" },
  { id: 2, label: "AI Model" },
  { id: 3, label: "Projects" },
  { id: 4, label: "Theme" },
] as const;

export function SetupWizard() {
  const { state, addProject, deleteProject, updateSettings, completeSetup } = useApp();
  const { currentUser, signOut } = useAuth();
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const firstName = currentUser?.name?.trim().split(/\s+/)[0] || "";
  const [showKey, setShowKey] = useState(false);
  const [presetQuery, setPresetQuery] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);

  const ai = state.settings.ai;
  const providerMeta = getProviderMeta(ai.provider);
  const isCustomModel = ai.useCustomModel || ai.provider === "custom" || providerMeta.models.length === 0;

  const updateAi = (patch: Partial<typeof ai>) => {
    updateSettings({ ai: { ...ai, ...patch } });
  };

  const handleProviderChange = (provider: AiProviderId) => {
    const meta = getProviderMeta(provider);
    updateAi({
      provider,
      model: meta.models[0] ?? "",
      useCustomModel: provider === "custom" || meta.models.length === 0,
      baseUrl: provider === "ollama" ? ai.baseUrl || meta.defaultBaseUrl : provider === "custom" ? ai.baseUrl : "",
    });
  };

  const handleModelSelect = (value: string) => {
    if (value === OTHER_MODEL) {
      updateAi({ useCustomModel: true, customModel: ai.customModel || ai.model });
    } else {
      updateAi({ useCustomModel: false, model: value });
    }
  };

  const togglePreset = (preset: ProjectPreset) => {
    const existing = state.projects.find(
      (p) => p.name.toLowerCase() === preset.name.toLowerCase()
    );
    if (existing) {
      deleteProject(existing.id);
    } else {
      addProject({
        name: preset.name,
        platform: preset.platform,
        sector: preset.sector,
        billingType: preset.billingType,
        defaultRate: preset.defaultRate,
        feePercent: preset.feePercent,
        payoutCycle: preset.payoutCycle,
        color: preset.color,
        portalUrl: preset.portalUrl || undefined,
        status: "active",
      });
    }
  };

  const filteredPresets = PROJECT_PRESETS.filter((p) => {
    const q = presetQuery.trim().toLowerCase();
    if (!q) return true;
    return p.name.toLowerCase().includes(q) || p.platform.toLowerCase().includes(q) || p.sector.toLowerCase().includes(q);
  });

  const existingNames = new Set(state.projects.map((p) => p.name.toLowerCase()));

  return (
    <div className="min-h-screen bg-[var(--t-canvas)] text-[var(--t-ink)] flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-[600px] flex flex-col gap-5">
        {/* Step Indicator */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 mx-auto">
            {STEPS.map((s, idx) => {
              const done = step > s.id;
              const active = step === s.id;
              return (
                <div key={s.id} className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setStep(s.id)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                      active
                        ? "bg-[var(--t-primary)] text-[var(--t-primary-ink)]"
                        : done
                        ? "bg-[var(--t-accent-soft)] text-[var(--t-accent-soft-ink)]"
                        : "bg-[var(--t-surface)] text-[var(--t-muted)] border border-[var(--t-border)]"
                    }`}
                  >
                    <span className="tabular-nums">{done ? <Check className="h-3 w-3" /> : s.id}</span>
                    <span className="hidden sm:inline">{s.label}</span>
                  </button>
                  {idx < STEPS.length - 1 && (
                    <span className="h-px w-4 bg-[var(--t-border)]" />
                  )}
                </div>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => signOut()}
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold text-[var(--t-muted)] hover:text-[var(--t-ink)] hover:bg-[var(--t-surface)] cursor-pointer shrink-0"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Sign Out</span>
          </button>
        </div>

        {/* Main Card */}
        <div className="rounded-[28px] bg-[var(--t-surface)] border border-[var(--t-card-border)] p-6 sm:p-8 shadow-sm flex flex-col gap-6">
          {/* Step 1: Welcome */}
          {step === 1 && (
            <>
              <div className="flex flex-col items-center text-center gap-3 pt-2">
                <RemotLogo theme={state.settings.theme} size={42} />
                <div>
                  <h1 className="text-[28px] sm:text-[32px] font-bold tracking-tight text-[var(--t-ink)] leading-tight">
                    {firstName ? `Welcome, ${firstName}` : "Welcome to remot"}
                  </h1>
                  <p className="text-sm font-medium text-[var(--t-muted)] mt-1">
                    Set up your workspace in 3 quick steps.
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-2.5">
                {[
                  {
                    icon: <Sparkles className="h-4 w-4" />,
                    title: "AI Model",
                    desc: "Import statements & chat with your data.",
                  },
                  {
                    icon: <Layers className="h-4 w-4" />,
                    title: "Projects",
                    desc: "Pick or add what you work on.",
                  },
                  {
                    icon: <Palette className="h-4 w-4" />,
                    title: "Theme",
                    desc: "Choose your workspace look.",
                  },
                ].map((item, idx) => (
                  <div
                    key={item.title}
                    className="flex items-center gap-3.5 rounded-2xl bg-[var(--t-surface-subtle)] border border-[var(--t-border)] px-4 py-3.5"
                  >
                    <div className="h-9 w-9 rounded-xl bg-[var(--t-accent-soft)] text-[var(--t-accent-soft-ink)] flex items-center justify-center shrink-0">
                      {item.icon}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-bold text-[var(--t-ink)]">{item.title}</div>
                      <div className="text-xs font-medium text-[var(--t-muted)]">{item.desc}</div>
                    </div>
                    <span className="text-[11px] font-bold text-[var(--t-muted)] tabular-nums">
                      0{idx + 1}
                    </span>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setStep(2)}
                className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[var(--t-primary)] hover:bg-[var(--t-primary-hover)] py-3 text-sm font-bold text-[var(--t-primary-ink)] transition-colors cursor-pointer"
              >
                Get Started
                <ArrowRight className="h-4 w-4" />
              </button>
            </>
          )}

          {/* Step 2: AI Model */}
          {step === 2 && (
            <>
              <div>
                <h2 className="text-2xl font-bold tracking-tight text-[var(--t-ink)]">AI Model</h2>
                <p className="text-xs sm:text-[13px] font-medium text-[var(--t-muted)] mt-1">
                  Used for file imports (CSV, XLSX, XML, JSON, PDF) and dashboard chat.
                </p>
              </div>

              <div className="flex flex-col gap-4">
                <div className="flex flex-col gap-1.5">
                  <span className="text-xs font-semibold text-[var(--t-muted)]">Provider</span>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {AI_PROVIDERS.map((p) => {
                      const active = ai.provider === p.id;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => handleProviderChange(p.id)}
                          className={`rounded-2xl border px-3 py-2.5 text-xs font-bold transition-colors cursor-pointer ${
                            active
                              ? "border-[var(--t-primary)] bg-[var(--t-surface-selected)] text-[var(--t-ink)]"
                              : "border-[var(--t-border)] bg-[var(--t-surface-subtle)] text-[var(--t-muted)] hover:border-[var(--t-border-hover)] hover:text-[var(--t-ink)]"
                          }`}
                        >
                          {p.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {providerMeta.models.length > 0 && (
                  <label className="flex flex-col gap-1.5">
                    <span className="text-xs font-semibold text-[var(--t-muted)]">Model</span>
                    <select
                      value={isCustomModel ? OTHER_MODEL : ai.model}
                      onChange={(e) => handleModelSelect(e.target.value)}
                      className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-3.5 py-2.5 text-sm font-medium text-[var(--t-ink)] outline-none focus:border-[var(--t-primary)]"
                    >
                      {providerMeta.models.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                      <option value={OTHER_MODEL}>Other</option>
                    </select>
                  </label>
                )}

                {isCustomModel && (
                  <label className="flex flex-col gap-1.5">
                    <span className="text-xs font-semibold text-[var(--t-muted)]">
                      Custom Model Name
                    </span>
                    <input
                      type="text"
                      value={ai.customModel}
                      onChange={(e) => updateAi({ customModel: e.target.value, useCustomModel: true })}
                      placeholder="e.g. gpt-4.1-mini or llama3.3"
                      className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-3.5 py-2.5 text-sm font-medium text-[var(--t-ink)] placeholder:text-[var(--t-muted)]/70 outline-none focus:border-[var(--t-primary)]"
                    />
                  </label>
                )}

                {providerMeta.needsBaseUrl && (
                  <label className="flex flex-col gap-1.5">
                    <span className="text-xs font-semibold text-[var(--t-muted)]">Base URL</span>
                    <input
                      type="url"
                      value={ai.baseUrl}
                      onChange={(e) => updateAi({ baseUrl: e.target.value })}
                      placeholder={providerMeta.defaultBaseUrl || "https://api.example.com/v1"}
                      className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-3.5 py-2.5 text-sm font-medium text-[var(--t-ink)] placeholder:text-[var(--t-muted)]/70 outline-none focus:border-[var(--t-primary)]"
                    />
                  </label>
                )}

                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-semibold text-[var(--t-muted)]">
                    API Key{providerMeta.requiresApiKey ? "" : " (Optional)"}
                  </span>
                  <div className="relative">
                    <input
                      type={showKey ? "text" : "password"}
                      value={ai.apiKey}
                      onChange={(e) => updateAi({ apiKey: e.target.value })}
                      placeholder={providerMeta.requiresApiKey ? "sk-..." : "Optional"}
                      className="w-full rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-subtle)] pl-3.5 pr-11 py-2.5 text-sm font-medium text-[var(--t-ink)] placeholder:text-[var(--t-muted)]/70 outline-none focus:border-[var(--t-primary)]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowKey((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 h-7 w-7 rounded-full hover:bg-[var(--t-surface-hover)] flex items-center justify-center text-[var(--t-muted)] cursor-pointer"
                      aria-label={showKey ? "Hide API key" : "Show API key"}
                    >
                      {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </label>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[var(--t-surface-hover)] hover:bg-[var(--t-border)] px-4 py-2.5 text-xs font-bold text-[var(--t-ink)] cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="rounded-full px-4 py-2.5 text-xs font-semibold text-[var(--t-muted)] hover:text-[var(--t-ink)] cursor-pointer"
                  >
                    Skip
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[var(--t-primary)] hover:bg-[var(--t-primary-hover)] px-5 py-2.5 text-xs font-bold text-[var(--t-primary-ink)] cursor-pointer"
                  >
                    Continue
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </>
          )}

          {/* Step 3: Projects */}
          {step === 3 && (
            <>
              <div>
                <h2 className="text-2xl font-bold tracking-tight text-[var(--t-ink)]">
                  Projects
                </h2>
                <p className="text-xs sm:text-[13px] font-medium text-[var(--t-muted)] mt-1">
                  Select quick presets or add your own project.
                </p>
              </div>

              <div className="flex flex-col gap-3.5">
                <div className="flex items-center gap-2 rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-3.5 py-2">
                  <Search className="h-4 w-4 text-[var(--t-muted)] shrink-0" />
                  <input
                    type="text"
                    value={presetQuery}
                    onChange={(e) => setPresetQuery(e.target.value)}
                    placeholder="Filter presets..."
                    className="w-full bg-transparent text-sm font-medium text-[var(--t-ink)] placeholder:text-[var(--t-muted)] outline-none"
                  />
                </div>

                <div className="flex flex-wrap gap-2 max-h-[188px] overflow-y-auto pr-1">
                  {filteredPresets.map((preset) => {
                    const selected = existingNames.has(preset.name.toLowerCase());
                    return (
                      <button
                        key={preset.name}
                        type="button"
                        onClick={() => togglePreset(preset)}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                          selected
                            ? "border-[var(--t-primary)] bg-[var(--t-surface-selected)] text-[var(--t-ink)]"
                            : "border-[var(--t-border)] bg-[var(--t-surface)] text-[var(--t-muted)] hover:border-[var(--t-border-hover)] hover:text-[var(--t-ink)]"
                        }`}
                      >
                        {selected ? (
                          <Check className="h-3.5 w-3.5 text-[var(--t-primary)]" />
                        ) : (
                          <Plus className="h-3 w-3" />
                        )}
                        {preset.name}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setEditingProject(null);
                    setModalOpen(true);
                  }}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-2xl border border-dashed border-[var(--t-border-hover)] hover:bg-[var(--t-surface-hover)] py-2.5 text-xs font-bold text-[var(--t-ink)] cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Custom Project
                </button>

                {state.projects.length > 0 && (
                  <div className="flex flex-col gap-1.5">
                    <div className="text-[11px] font-bold uppercase tracking-wide text-[var(--t-muted)]">
                      Added ({state.projects.length})
                    </div>
                    <div className="max-h-[150px] overflow-y-auto divide-y divide-[var(--t-divider)] rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-subtle)]">
                      {state.projects.map((p) => {
                        const c = PROJECT_COLORS[p.color] ?? PROJECT_COLORS.lavender;
                        return (
                          <div
                            key={p.id}
                            className="flex items-center justify-between gap-2 px-3.5 py-2.5"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                className="h-2.5 w-2.5 rounded-full shrink-0"
                                style={{ backgroundColor: c.hex }}
                              />
                              <span className="text-xs font-bold text-[var(--t-ink)] truncate">
                                {p.name}
                              </span>
                              <span className="text-[11px] text-[var(--t-muted)] truncate tabular-nums">
                                {p.platform} · {p.sector} · ${p.defaultRate}/{p.billingType === "hourly" ? "hr" : p.billingType}
                              </span>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingProject(p);
                                  setModalOpen(true);
                                }}
                                aria-label={`Edit ${p.name}`}
                                className="h-7 w-7 rounded-full hover:bg-[var(--t-surface-hover)] flex items-center justify-center text-[var(--t-muted)] hover:text-[var(--t-ink)] cursor-pointer"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => deleteProject(p.id)}
                                aria-label={`Remove ${p.name}`}
                                className="h-7 w-7 rounded-full hover:bg-[var(--t-danger-bg)] flex items-center justify-center text-[var(--t-muted)] hover:text-[var(--t-danger)] cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[var(--t-surface-hover)] hover:bg-[var(--t-border)] px-4 py-2.5 text-xs font-bold text-[var(--t-ink)] cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => setStep(4)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[var(--t-primary)] hover:bg-[var(--t-primary-hover)] px-5 py-2.5 text-xs font-bold text-[var(--t-primary-ink)] tabular-nums cursor-pointer"
                >
                  Continue{state.projects.length > 0 ? ` (${state.projects.length})` : ""}
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </>
          )}

          {/* Step 4: Theme */}
          {step === 4 && (
            <>
              <div>
                <h2 className="text-2xl font-bold tracking-tight text-[var(--t-ink)]">Theme</h2>
                <p className="text-xs sm:text-[13px] font-medium text-[var(--t-muted)] mt-1">
                  Pick your look. Change anytime in Settings.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {/* Obsidian Lime */}
                <button
                  type="button"
                  onClick={() => updateSettings({ theme: "obsidian" })}
                  className={`rounded-2xl border p-3.5 text-left transition-all cursor-pointer flex flex-col gap-3 ${
                    state.settings.theme === "obsidian"
                      ? "border-[var(--t-primary)] bg-[var(--t-surface-selected)] ring-2 ring-[var(--t-primary)]/20"
                      : "border-[var(--t-border)] bg-[var(--t-surface)] hover:border-[var(--t-border-hover)]"
                  }`}
                >
                  <div className="rounded-xl bg-[#EFEFF1] p-2.5 flex gap-2 h-[88px] overflow-hidden">
                    <div className="w-8 rounded-lg bg-[#18181B] flex flex-col justify-between p-1.5">
                      <span className="h-2 w-2 rounded-full bg-[#D4F35E]" />
                      <span className="h-4 rounded bg-[#D4F35E]" />
                    </div>
                    <div className="flex-1 flex flex-col gap-1.5">
                      <div className="flex-1 rounded-lg bg-white p-1.5 flex items-center gap-1">
                        <span className="h-5 w-5 rounded-full bg-[#B8B3F7]" />
                        <span className="h-4 w-4 rounded-full bg-[#222226]" />
                        <span className="h-3.5 w-3.5 rounded-full bg-[#D4F35E]" />
                      </div>
                      <div className="h-6 rounded-lg bg-[#1F1F23] px-2 flex items-center gap-1">
                        <span className="h-2 w-6 rounded-full bg-[#D4F35E]" />
                        <span className="h-2 w-4 rounded-full bg-[#B8B3F7]" />
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between px-0.5">
                    <div>
                      <div className="text-sm font-bold text-[var(--t-ink)]">Obsidian Lime</div>
                      <div className="text-[11px] font-medium text-[var(--t-muted)]">
                        Dark shell · Acid lime
                      </div>
                    </div>
                    {state.settings.theme === "obsidian" && (
                      <span className="h-5 w-5 rounded-full bg-[var(--t-primary)] text-[var(--t-primary-ink)] flex items-center justify-center">
                        <Check className="h-3 w-3" />
                      </span>
                    )}
                  </div>
                </button>

                {/* Nordic Calm */}
                <button
                  type="button"
                  onClick={() => updateSettings({ theme: "nordic" })}
                  className={`rounded-2xl border p-3.5 text-left transition-all cursor-pointer flex flex-col gap-3 ${
                    state.settings.theme === "nordic"
                      ? "border-[var(--t-primary)] bg-[var(--t-surface-selected)] ring-2 ring-[var(--t-primary)]/20"
                      : "border-[var(--t-border)] bg-[var(--t-surface)] hover:border-[var(--t-border-hover)]"
                  }`}
                >
                  <div className="rounded-xl bg-[#F6F8FA] border border-[#E4E9EE] p-2.5 flex gap-2 h-[88px] overflow-hidden">
                    <div className="w-8 rounded-lg bg-white border border-[#E4E9EE] flex flex-col justify-between p-1.5">
                      <span className="h-2 w-2 rounded-full bg-[#2F6FED]" />
                      <span className="h-4 rounded bg-[#EEF3FE]" />
                    </div>
                    <div className="flex-1 flex flex-col gap-1.5">
                      <div className="flex-1 rounded-lg bg-white border border-[#E4E9EE] p-1.5 flex items-center gap-1">
                        <span className="h-5 w-5 rounded-full bg-[#2F6FED]" />
                        <span className="h-4 w-4 rounded-full bg-[#16212C]" />
                        <span className="h-3.5 w-3.5 rounded-full bg-[#2E7D61]" />
                      </div>
                      <div className="h-6 rounded-lg bg-white border border-[#DCE6FB] px-2 flex items-center gap-1">
                        <span className="h-2 w-6 rounded-full bg-[#2F6FED]" />
                        <span className="h-2 w-4 rounded-full bg-[#2E7D61]" />
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between px-0.5">
                    <div>
                      <div className="text-sm font-bold text-[var(--t-ink)]">Nordic Calm</div>
                      <div className="text-[11px] font-medium text-[var(--t-muted)]">
                        Light shell · Crisp blue
                      </div>
                    </div>
                    {state.settings.theme === "nordic" && (
                      <span className="h-5 w-5 rounded-full bg-[var(--t-primary)] text-[var(--t-primary-ink)] flex items-center justify-center">
                        <Check className="h-3 w-3" />
                      </span>
                    )}
                  </div>
                </button>

                {/* Nordic Dark */}
                <button
                  type="button"
                  onClick={() => updateSettings({ theme: "nordic-dark" })}
                  className={`rounded-2xl border p-3.5 text-left transition-all cursor-pointer flex flex-col gap-3 ${
                    state.settings.theme === "nordic-dark"
                      ? "border-[var(--t-primary)] bg-[var(--t-surface-selected)] ring-2 ring-[var(--t-primary)]/20"
                      : "border-[var(--t-border)] bg-[var(--t-surface)] hover:border-[var(--t-border-hover)]"
                  }`}
                >
                  <div className="rounded-xl bg-[#121A23] border border-[#263646] p-2.5 flex gap-2 h-[88px] overflow-hidden">
                    <div className="w-8 rounded-lg bg-[#0E141B] border border-[#1E2B38] flex flex-col justify-between p-1.5">
                      <span className="h-2 w-2 rounded-full bg-[#4C8BFF]" />
                      <span className="h-4 rounded bg-[#4C8BFF]/25" />
                    </div>
                    <div className="flex-1 flex flex-col gap-1.5">
                      <div className="flex-1 rounded-lg bg-[#18222D] border border-[#263646] p-1.5 flex items-center gap-1">
                        <span className="h-5 w-5 rounded-full bg-[#4C8BFF]" />
                        <span className="h-4 w-4 rounded-full bg-[#2B3F54]" />
                        <span className="h-3.5 w-3.5 rounded-full bg-[#34D399]" />
                      </div>
                      <div className="h-6 rounded-lg bg-[#15202C] border border-[#28405C] px-2 flex items-center gap-1">
                        <span className="h-2 w-6 rounded-full bg-[#4C8BFF]" />
                        <span className="h-2 w-4 rounded-full bg-[#34D399]" />
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between px-0.5">
                    <div>
                      <div className="text-sm font-bold text-[var(--t-ink)]">Nordic Dark</div>
                      <div className="text-[11px] font-medium text-[var(--t-muted)]">
                        Deep slate · Crisp blue
                      </div>
                    </div>
                    {state.settings.theme === "nordic-dark" && (
                      <span className="h-5 w-5 rounded-full bg-[var(--t-primary)] text-[var(--t-primary-ink)] flex items-center justify-center">
                        <Check className="h-3 w-3" />
                      </span>
                    )}
                  </div>
                </button>

                {/* Dark Mode */}
                <button
                  type="button"
                  onClick={() => updateSettings({ theme: "dark" })}
                  className={`rounded-2xl border p-3.5 text-left transition-all cursor-pointer flex flex-col gap-3 ${
                    state.settings.theme === "dark"
                      ? "border-[var(--t-primary)] bg-[var(--t-surface-selected)] ring-2 ring-[var(--t-primary)]/20"
                      : "border-[var(--t-border)] bg-[var(--t-surface)] hover:border-[var(--t-border-hover)]"
                  }`}
                >
                  <div className="rounded-xl bg-[#141418] border border-[#2C2C35] p-2.5 flex gap-2 h-[88px] overflow-hidden">
                    <div className="w-8 rounded-lg bg-[#0E0E11] flex flex-col justify-between p-1.5">
                      <span className="h-2 w-2 rounded-full bg-[#D4F35E]" />
                      <span className="h-4 rounded bg-[#D4F35E]" />
                    </div>
                    <div className="flex-1 flex flex-col gap-1.5">
                      <div className="flex-1 rounded-lg bg-[#1C1C22] border border-[#2C2C35] p-1.5 flex items-center gap-1">
                        <span className="h-5 w-5 rounded-full bg-[#B8B3F7]" />
                        <span className="h-4 w-4 rounded-full bg-[#32323D]" />
                        <span className="h-3.5 w-3.5 rounded-full bg-[#D4F35E]" />
                      </div>
                      <div className="h-6 rounded-lg bg-[#111115] border border-[#2C2C35] px-2 flex items-center gap-1">
                        <span className="h-2 w-6 rounded-full bg-[#D4F35E]" />
                        <span className="h-2 w-4 rounded-full bg-[#B8B3F7]" />
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between px-0.5">
                    <div>
                      <div className="text-sm font-bold text-[var(--t-ink)]">Dark Mode</div>
                      <div className="text-[11px] font-medium text-[var(--t-muted)]">
                        Full dark · Lime accent
                      </div>
                    </div>
                    {state.settings.theme === "dark" && (
                      <span className="h-5 w-5 rounded-full bg-[var(--t-primary)] text-[var(--t-primary-ink)] flex items-center justify-center">
                        <Check className="h-3 w-3" />
                      </span>
                    )}
                  </div>
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[var(--t-surface-hover)] hover:bg-[var(--t-border)] px-4 py-2.5 text-xs font-bold text-[var(--t-ink)] cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back
                </button>
                <button
                  type="button"
                  onClick={completeSetup}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[var(--t-primary)] hover:bg-[var(--t-primary-hover)] px-6 py-2.5 text-xs font-bold text-[var(--t-primary-ink)] cursor-pointer"
                >
                  Finish Setup
                  <Check className="h-3.5 w-3.5" />
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      <ProjectModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingProject(null);
        }}
        editingProject={editingProject}
      />
    </div>
  );
}
