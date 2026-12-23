import { useState } from "react";
import { ExternalLink, Pencil, Plus, Trash2 } from "lucide-react";
import { PLATFORM_COLORS, type Platform, type Sector } from "../types";
import { useApp } from "../store/AppContext";
import { PLATFORM_PRESETS } from "../data/seed";
import { formatCurrency } from "../lib/analytics";
import { PlatformModal } from "../components/modals/PlatformModal";

interface PlatformsPageProps {
  searchQuery: string;
  onOpenExternal: (url: string) => void;
}

export function PlatformsPage({ searchQuery, onOpenExternal }: PlatformsPageProps) {
  const { state, addPlatform, deletePlatform } = useApp();
  const [selectedSector, setSelectedSector] = useState<string>("All");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Platform | null>(null);

  const sectors = ["All", ...Array.from(new Set(state.platforms.map((p) => p.sector)))];

  const filtered = state.platforms.filter((p) => {
    const matchSector = selectedSector === "All" || p.sector === selectedSector;
    const q = searchQuery.trim().toLowerCase();
    const matchQuery = !q || p.name.toLowerCase().includes(q) || p.sector.toLowerCase().includes(q);
    return matchSector && matchQuery;
  });

  const existingNames = new Set(state.platforms.map((p) => p.name.toLowerCase()));
  const quickPresets = PLATFORM_PRESETS.filter((p) => !existingNames.has(p.name.toLowerCase())).slice(0, 5);

  const statsForPlatform = (id: string) => {
    const list = state.entries.filter((e) => e.platformId === id);
    const net = list.reduce((s, e) => s + e.netAmount, 0);
    const hours = list.reduce((s, e) => s + e.hours, 0);
    const effective = hours > 0 ? net / hours : 0;
    return { net, hours, count: list.length, effective };
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] sm:text-[32px] font-bold tracking-tight text-[#16161A] leading-tight">
            Platforms
          </h1>
          <p className="text-xs sm:text-[13px] font-medium text-[#787885] mt-0.5">
            Manage remote income sources and sectors.
          </p>
        </div>

        <button
          onClick={() => {
            setEditing(null);
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#18181B] hover:bg-[#2A2A2F] px-5 py-2.5 text-xs sm:text-[13px] font-semibold text-white cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Add Platform
        </button>
      </div>

      {/* Quick Presets */}
      {quickPresets.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-[#787885] shrink-0 mr-1">
            Presets:
          </span>
          {quickPresets.map((preset) => (
            <button
              key={preset.name}
              onClick={() =>
                addPlatform({
                  name: preset.name,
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
              className="inline-flex items-center gap-1.5 rounded-full bg-white hover:bg-[#D4F35E] px-3.5 py-1.5 text-xs font-semibold text-[#16161A] shrink-0 transition-colors cursor-pointer"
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
                ? "bg-[#18181B] text-white"
                : "bg-white text-[#787885] hover:text-[#16161A]"
            }`}
          >
            {sec}
          </button>
        ))}
      </div>

      {/* Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-[24px] bg-white p-10 text-center">
          <p className="text-sm font-semibold text-[#16161A]">No platforms found</p>
          <p className="text-xs text-[#787885] mt-1">Add a preset or create a custom platform.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((p) => {
            const st = statsForPlatform(p.id);
            const color = PLATFORM_COLORS[p.color] ?? PLATFORM_COLORS.lavender;
            return (
              <div
                key={p.id}
                className="rounded-[24px] bg-white p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="h-10 w-10 rounded-2xl shrink-0 flex items-center justify-center text-sm font-bold"
                        style={{ backgroundColor: color.hex, color: color.text === "text-white" ? "#FFF" : "#16161A" }}
                      >
                        {p.name.slice(0, 2).toUpperCase()}
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-[15px] font-bold text-[#16161A] truncate">{p.name}</h3>
                        <span className="text-[11px] font-medium text-[#787885]">{p.sector}</span>
                      </div>
                    </div>

                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide shrink-0 ${
                        p.status === "active"
                          ? "bg-[#D4F35E] text-[#16161A]"
                          : "bg-[#EFEFF1] text-[#787885]"
                      }`}
                    >
                      {p.status}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 mt-5 rounded-2xl bg-[#F7F7F9] p-3">
                    <div>
                      <div className="text-[10px] font-semibold uppercase text-[#787885]">Earned</div>
                      <div className="text-sm font-bold text-[#16161A] tabular-nums mt-0.5">
                        {formatCurrency(st.net, state.settings.currency, 0)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-semibold uppercase text-[#787885]">Hours</div>
                      <div className="text-sm font-bold text-[#16161A] tabular-nums mt-0.5">
                        {st.hours.toFixed(1)}h
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-semibold uppercase text-[#787885]">Rate</div>
                      <div className="text-sm font-bold text-[#16161A] tabular-nums mt-0.5">
                        {formatCurrency(st.effective || p.defaultRate, state.settings.currency, 0)}/h
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <div className="text-[11px] font-medium text-[#787885] capitalize">
                    {p.billingType} · {p.payoutCycle.replace("_", " ")}
                    {p.feePercent > 0 ? ` · ${p.feePercent}% fee` : ""}
                  </div>

                  <div className="flex items-center gap-1.5">
                    {p.portalUrl && (
                      <button
                        onClick={() => onOpenExternal(p.portalUrl!)}
                        title="Open Portal"
                        className="h-8 w-8 rounded-full bg-[#EFEFF1] hover:bg-[#D4F35E] flex items-center justify-center text-[#16161A] transition-colors cursor-pointer"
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
                      className="h-8 w-8 rounded-full bg-[#EFEFF1] hover:bg-[#E4E4E8] flex items-center justify-center text-[#16161A] cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => deletePlatform(p.id)}
                      title="Delete"
                      className="h-8 w-8 rounded-full bg-[#EFEFF1] hover:bg-red-100 hover:text-red-600 flex items-center justify-center text-[#787885] cursor-pointer"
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

      <PlatformModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        editingPlatform={editing}
      />
    </div>
  );
}
