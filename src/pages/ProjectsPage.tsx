import { useMemo, useState } from "react";
import { ExternalLink, Pencil, Plus, Trash2 } from "lucide-react";
import { PROJECT_COLORS, type Project, type Sector } from "../types";
import { useApp } from "../store/AppContext";
import { PROJECT_PRESETS } from "../data/seed";
import { formatCurrency } from "../lib/analytics";
import { ProjectModal } from "../components/modals/ProjectModal";

interface ProjectsPageProps {
  searchQuery: string;
  onOpenExternal: (url: string) => void;
}

export function ProjectsPage({ searchQuery, onOpenExternal }: ProjectsPageProps) {
  const { state, addProject, deleteProject } = useApp();
  const [selectedSector, setSelectedSector] = useState<string>("All");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Project | null>(null);

  const sectors = useMemo(
    () => ["All", ...Array.from(new Set(state.projects.map((p) => p.sector)))],
    [state.projects]
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.projects.filter((p) => {
      const matchSector = selectedSector === "All" || p.sector === selectedSector;
      const matchQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.platform.toLowerCase().includes(q) ||
        p.sector.toLowerCase().includes(q);
      return matchSector && matchQuery;
    });
  }, [state.projects, selectedSector, searchQuery]);

  const quickPresets = useMemo(() => {
    const existingNames = new Set(state.projects.map((p) => p.name.toLowerCase()));
    return PROJECT_PRESETS.filter((p) => !existingNames.has(p.name.toLowerCase())).slice(0, 6);
  }, [state.projects]);

  const statsMap = useMemo(() => {
    const map = new Map<string, { net: number; hours: number; count: number; effective: number }>();
    for (const e of state.entries) {
      const cur = map.get(e.projectId) ?? { net: 0, hours: 0, count: 0, effective: 0 };
      const net = cur.net + e.netAmount;
      const hours = cur.hours + e.hours;
      map.set(e.projectId, {
        net,
        hours,
        count: cur.count + 1,
        effective: hours > 0 ? net / hours : 0,
      });
    }
    return map;
  }, [state.entries]);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] sm:text-[32px] font-bold tracking-tight text-[var(--t-ink)] leading-tight">
            Projects
          </h1>
          <p className="text-xs sm:text-[13px] font-medium text-[var(--t-muted)] mt-0.5">
            Manage remote projects, platforms, and sectors.
          </p>
        </div>

        <button
          onClick={() => {
            setEditing(null);
            setModalOpen(true);
          }}
          className="btn-primary inline-flex items-center gap-1.5 rounded-full bg-[var(--t-primary)] hover:bg-[var(--t-primary-hover)] px-5 py-2.5 text-xs sm:text-[13px] font-semibold text-[var(--t-primary-ink)] cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Add Project
        </button>
      </div>

      {/* Quick Presets */}
      {quickPresets.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--t-muted)] shrink-0 mr-1">
            Presets:
          </span>
          {quickPresets.map((preset) => (
            <button
              key={preset.name}
              onClick={() =>
                addProject({
                  name: preset.name,
                  platform: preset.platform,
                  sector: preset.sector as Sector,
                  billingType: preset.billingType,
                  defaultRate: preset.defaultRate,
                  feePercent: preset.feePercent,
                  payoutCycle: preset.payoutCycle,
                  color: preset.color,
                  portalUrl: preset.portalUrl || undefined,
                  status: "active",
                })
              }
              className="inline-flex items-center gap-1.5 rounded-full bg-[var(--t-surface)] border border-[var(--t-card-border)] hover:bg-[var(--t-accent-soft)] hover:text-[var(--t-accent-soft-ink)] px-3.5 py-1.5 text-xs font-semibold text-[var(--t-ink)] shrink-0 transition-colors cursor-pointer"
            >
              <Plus className="h-3 w-3" />
              {preset.name}
            </button>
          ))}
        </div>
      )}

      {/* Sector Filter */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {sectors.map((sec) => (
          <button
            key={sec}
            onClick={() => setSelectedSector(sec)}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold shrink-0 transition-colors cursor-pointer ${
              selectedSector === sec
                ? "bg-[var(--t-primary)] text-[var(--t-primary-ink)]"
                : "bg-[var(--t-surface)] border border-[var(--t-card-border)] text-[var(--t-muted)] hover:text-[var(--t-ink)]"
            }`}
          >
            {sec}
          </button>
        ))}
      </div>

      {/* Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-[24px] bg-[var(--t-surface)] border border-[var(--t-card-border)] p-10 text-center">
          <p className="text-sm font-semibold text-[var(--t-ink)]">No projects found</p>
          <p className="text-xs text-[var(--t-muted)] mt-1">
            Add a preset or create a custom project.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((p) => {
            const st = statsMap.get(p.id) ?? { net: 0, hours: 0, count: 0, effective: 0 };
            const color = PROJECT_COLORS[p.color] ?? PROJECT_COLORS.lavender;
            return (
              <div
                key={p.id}
                className="rounded-[24px] bg-[var(--t-surface)] border border-[var(--t-card-border)] p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="h-10 w-10 rounded-2xl shrink-0 flex items-center justify-center text-sm font-bold"
                        style={{
                          backgroundColor: color.hex,
                          color: color.text === "text-white" ? "#FFF" : "#16161A",
                        }}
                      >
                        {p.name.slice(0, 2).toUpperCase()}
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-[15px] font-bold text-[var(--t-ink)] truncate">
                          {p.name}
                        </h3>
                        <span className="text-[11px] font-medium text-[var(--t-muted)] truncate block">
                          {p.platform ? `${p.platform} · ${p.sector}` : p.sector}
                        </span>
                      </div>
                    </div>

                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide shrink-0 ${
                        p.status === "active"
                          ? "bg-[var(--t-success-bg)] text-[var(--t-success)]"
                          : "bg-[var(--t-passive-bg)] text-[var(--t-passive)]"
                      }`}
                    >
                      {p.status}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 mt-5 rounded-2xl bg-[var(--t-surface-subtle)] p-3">
                    <div>
                      <div className="text-[10px] font-semibold uppercase text-[var(--t-muted)]">
                        Earned
                      </div>
                      <div className="text-sm font-bold text-[var(--t-ink)] tabular-nums mt-0.5">
                        {formatCurrency(st.net, p.currency ?? state.settings.currency, 0)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-semibold uppercase text-[var(--t-muted)]">
                        Hours
                      </div>
                      <div className="text-sm font-bold text-[var(--t-ink)] tabular-nums mt-0.5">
                        {st.hours.toFixed(1)}h
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-semibold uppercase text-[var(--t-muted)]">
                        Rate
                      </div>
                      <div className="text-sm font-bold text-[var(--t-ink)] tabular-nums mt-0.5">
                        {formatCurrency(st.effective || p.defaultRate, p.currency ?? state.settings.currency, 0)}/h
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <div className="text-[11px] font-medium text-[var(--t-muted)] capitalize">
                    {p.billingType} · {p.payoutCycle.replace("_", " ")}
                    {p.currency && p.currency !== state.settings.currency ? ` · ${p.currency}` : ""}
                    {p.feePercent > 0 ? ` · ${p.feePercent}% fee` : ""}
                  </div>

                  <div className="flex items-center gap-1.5">
                    {p.portalUrl && (
                      <button
                        onClick={() => onOpenExternal(p.portalUrl!)}
                        title="Open Portal"
                        className="h-8 w-8 rounded-full bg-[var(--t-surface-hover)] hover:bg-[var(--t-accent-soft)] hover:text-[var(--t-accent-soft-ink)] flex items-center justify-center text-[var(--t-ink)] transition-colors cursor-pointer"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <button
                      onClick={() => {
                        setEditing(p);
                        setModalOpen(true);
                      }}
                      title="Edit"
                      className="h-8 w-8 rounded-full bg-[var(--t-surface-hover)] hover:bg-[var(--t-border)] flex items-center justify-center text-[var(--t-ink)] cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => deleteProject(p.id)}
                      title="Delete"
                      className="h-8 w-8 rounded-full bg-[var(--t-surface-hover)] hover:bg-[var(--t-danger-bg)] hover:text-[var(--t-danger)] flex items-center justify-center text-[var(--t-muted)] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ProjectModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        editingProject={editing}
      />
    </div>
  );
}
