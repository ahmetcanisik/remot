import { useState } from "react";
import {
  ArrowRight,
  BarChart3,
  Clock,
  Cloud,
  Download,
  FileSpreadsheet,
  Globe,
  Monitor,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Wallet,
} from "lucide-react";
import type { AppTheme } from "../types";
import type { LegalDoc } from "./LegalPage";
import { loadLastTheme, saveLastTheme } from "../lib/auth";
import { applyDocumentTheme } from "../lib/theme";
import { RemotLogo } from "../components/brand/RemotLogo";

interface LandingPageProps {
  isAuthenticated: boolean;
  onNavigateAuth: (mode: "signin" | "signup") => void;
  onOpenDashboard: () => void;
  onOpenLegal: (doc: LegalDoc) => void;
}

const RELEASE_URL = "https://github.com/ahmetcanisik/remot/releases/latest";
const REPO_URL = "https://github.com/ahmetcanisik/remot";

const PLATFORM_BADGES = [
  "Outlier",
  "DataAnnotation",
  "AppenExperts",
  "Upwork",
  "Scale AI",
  "Alignerr",
  "Mercor",
  "Toptal",
  "Fiverr",
  "Prolific",
  "Direct Client",
];

const THEME_OPTIONS: Array<{ id: AppTheme; label: string; dot: string; sub: string }> = [
  { id: "obsidian", label: "Obsidian Lime", dot: "#D4F35E", sub: "Dark shell, light canvas" },
  { id: "dark", label: "Dark Mode", dot: "#B8B3F7", sub: "Low-glare night studio" },
  { id: "nordic", label: "Nordic Calm", dot: "#2F6FED", sub: "Airy minimal daylight" },
  { id: "nordic-dark", label: "Nordic Dark", dot: "#4C8BFF", sub: "Deep fjord slate" },
];

export function LandingPage({
  isAuthenticated,
  onNavigateAuth,
  onOpenDashboard,
  onOpenLegal,
}: LandingPageProps) {
  const [theme, setTheme] = useState<AppTheme>(() => loadLastTheme());

  const applyTheme = (next: AppTheme) => {
    setTheme(next);
    saveLastTheme(next);
    applyDocumentTheme(next);
  };

  const isNordic = theme === "nordic";
  const isNordicDark = theme === "nordic-dark";
  const isDark = theme === "dark";
  const barPrimary = isNordic ? "#2F6FED" : isNordicDark ? "#4C8BFF" : "#D4F35E";
  const barSecondary = isNordic ? "#2E7D61" : isNordicDark ? "#34D399" : "#B8B3F7";
  const bubble1 = isNordic ? "#2F6FED" : isNordicDark ? "#4C8BFF" : "#B8B3F7";
  const bubble2 = isNordic ? "#16212C" : isNordicDark ? "#2B3F54" : isDark ? "#32323D" : "#222226";
  const bubble3 = isNordic ? "#2E7D61" : isNordicDark ? "#34D399" : "#D4F35E";
  const bubble1Ink = isNordic || isNordicDark ? "#FFFFFF" : "#16161A";
  const bubble3Ink = isNordic ? "#FFFFFF" : isNordicDark ? "#0B1612" : "#16161A";

  return (
    <div className="min-h-screen bg-[var(--t-canvas)] text-[var(--t-ink)] smooth-scroll">
      {/* Sticky Minimal Navbar */}
      <header className="sticky top-0 z-30 border-b border-[var(--t-border)] bg-[var(--t-canvas)]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8 h-16">
          <a href="/" className="flex items-center gap-2.5 shrink-0">
            <RemotLogo theme={theme} size={30} />
            <span className="text-[20px] font-bold tracking-tight text-[var(--t-ink)]">
              remot
            </span>
          </a>

          <nav className="hidden md:flex items-center gap-6 text-[13px] font-semibold text-[var(--t-muted)]">
            <a href="#features" className="hover:text-[var(--t-ink)] transition-colors">
              Features
            </a>
            <a href="#ai" className="hover:text-[var(--t-ink)] transition-colors">
              AI Workspace
            </a>
            <a href="#themes" className="hover:text-[var(--t-ink)] transition-colors">
              Themes
            </a>
            <a href="#download" className="hover:text-[var(--t-ink)] transition-colors">
              Download
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <div className="hidden sm:flex items-center rounded-full bg-[var(--t-surface)] border border-[var(--t-border)] p-0.5">
              {THEME_OPTIONS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => applyTheme(t.id)}
                  title={t.label}
                  aria-label={`Switch to ${t.label}`}
                  className={`h-7 w-7 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
                    theme === t.id ? "bg-[var(--t-surface-hover)] ring-1 ring-[var(--t-border-hover)]" : ""
                  }`}
                >
                  <span
                    className="h-3 w-3 rounded-full ring-1 ring-black/10"
                    style={{ backgroundColor: t.dot }}
                  />
                </button>
              ))}
            </div>

            {isAuthenticated ? (
              <button
                type="button"
                onClick={onOpenDashboard}
                className="btn-primary inline-flex items-center gap-1.5 rounded-full bg-[var(--t-primary)] hover:bg-[var(--t-primary-hover)] px-4 py-2 text-xs font-bold text-[var(--t-primary-ink)] cursor-pointer"
              >
                Open Dashboard
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onNavigateAuth("signin")}
                  className="rounded-full px-3.5 py-2 text-xs font-semibold text-[var(--t-ink)] hover:bg-[var(--t-surface-hover)] cursor-pointer"
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateAuth("signup")}
                  className="btn-primary inline-flex items-center gap-1.5 rounded-full bg-[var(--t-primary)] hover:bg-[var(--t-primary-hover)] px-4 py-2 text-xs font-bold text-[var(--t-primary-ink)] cursor-pointer"
                >
                  Get Started
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 pt-12 sm:pt-16 pb-20 flex flex-col gap-20 sm:gap-24">
        {/* Hero Section */}
        <section className="flex flex-col items-center text-center gap-6 animate-page-in">
          <div className="inline-flex items-center gap-2 rounded-full bg-[var(--t-surface)] border border-[var(--t-border)] px-3.5 py-1.5 text-[11px] font-bold text-[var(--t-ink)] shadow-sm">
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: barPrimary }}
            />
            v{__APP_VERSION__} · Web, Linux & Android
          </div>

          <h1 className="max-w-4xl text-[38px] sm:text-[54px] lg:text-[62px] font-extrabold tracking-tight leading-[1.06] text-[var(--t-ink)]">
            Track every remote dollar, hour, and payout in one calm workspace.
          </h1>

          <p className="max-w-2xl text-[15px] sm:text-[17px] font-medium text-[var(--t-muted)] leading-relaxed">
            Built for independent contributors across Outlier, DataAnnotation, AppenExperts,
            Upwork, and direct clients — with AI imports, live timing, and cross-platform sync.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            {isAuthenticated ? (
              <button
                type="button"
                onClick={onOpenDashboard}
                className="btn-primary inline-flex items-center gap-2 rounded-full bg-[var(--t-primary)] hover:bg-[var(--t-primary-hover)] px-7 py-3.5 text-sm font-bold text-[var(--t-primary-ink)] cursor-pointer"
              >
                Open Dashboard
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onNavigateAuth("signup")}
                className="btn-primary inline-flex items-center gap-2 rounded-full bg-[var(--t-primary)] hover:bg-[var(--t-primary-hover)] px-7 py-3.5 text-sm font-bold text-[var(--t-primary-ink)] cursor-pointer"
              >
                Get Started Free
                <ArrowRight className="h-4 w-4" />
              </button>
            )}

            <a
              href="#download"
              className="btn-secondary inline-flex items-center gap-2 rounded-full bg-[var(--t-surface)] border border-[var(--t-border)] hover:bg-[var(--t-surface-hover)] px-6 py-3.5 text-sm font-bold text-[var(--t-ink)]"
            >
              <Download className="h-4 w-4" />
              Download Native App
            </a>
          </div>

          {/* Interactive Bento Dashboard Preview */}
          <div className="w-full mt-6 rounded-[30px] bg-[var(--t-shell)] p-3 sm:p-4 shadow-2xl border border-[var(--t-shell-border)] text-left">
            <div className="rounded-[22px] bg-[var(--t-canvas)] p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* Left Earnings Bubble Card */}
              <div className="lg:col-span-4 rounded-[22px] bg-[var(--t-surface)] border border-[var(--t-card-border)] p-5 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center justify-between text-xs font-semibold text-[var(--t-muted)]">
                    <span>Net Earnings</span>
                    <span className="rounded-full bg-[var(--t-success-bg)] px-2 py-0.5 text-[10px] font-bold text-[var(--t-success)] tabular-nums">
                      +18%
                    </span>
                  </div>
                  <div className="text-[36px] font-extrabold tracking-tight text-[var(--t-ink)] tabular-nums mt-2 leading-none">
                    $4,280
                  </div>
                  <div className="text-[11px] font-medium text-[var(--t-muted)] mt-1">
                    net this month
                  </div>
                </div>

                <svg viewBox="0 0 320 205" className="w-full h-auto max-w-[290px] mx-auto">
                  <g className="chart-bubble-in" style={{ transformOrigin: "108px 98px" }}>
                    <circle cx="108" cy="98" r="68" fill={bubble1} stroke="var(--t-surface)" strokeWidth="3" />
                    <text x="108" y="96" textAnchor="middle" fill={bubble1Ink} fontSize="22" fontWeight="700">$2.1k</text>
                    <text x="108" y="114" textAnchor="middle" fill={bubble1Ink} fontSize="10" opacity="0.75">Outlier</text>
                  </g>
                  <g className="chart-bubble-in" style={{ transformOrigin: "212px 108px", animationDelay: "90ms" }}>
                    <circle cx="212" cy="108" r="54" fill={bubble2} stroke="var(--t-surface)" strokeWidth="3" />
                    <text x="212" y="106" textAnchor="middle" fill="#FFFFFF" fontSize="18" fontWeight="700">$1.5k</text>
                    <text x="212" y="122" textAnchor="middle" fill="#FFFFFF" fontSize="10" opacity="0.75">Upwork</text>
                  </g>
                  <g className="chart-bubble-in" style={{ transformOrigin: "152px 164px", animationDelay: "170ms" }}>
                    <circle cx="152" cy="164" r="38" fill={bubble3} stroke="var(--t-surface)" strokeWidth="3" />
                    <text x="152" y="162" textAnchor="middle" fill={bubble3Ink} fontSize="13" fontWeight="700">$680</text>
                    <text x="152" y="176" textAnchor="middle" fill={bubble3Ink} fontSize="9" opacity="0.75">Appen</text>
                  </g>
                </svg>
              </div>

              {/* Right Column Preview */}
              <div className="lg:col-span-8 flex flex-col gap-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="rounded-[20px] bg-[var(--t-surface)] border border-[var(--t-card-border)] p-4">
                    <div className="text-[11px] font-semibold text-[var(--t-muted)]">Effective Rate</div>
                    <div className="text-[26px] font-extrabold text-[var(--t-ink)] tabular-nums mt-2">
                      $38<span className="text-xs font-medium text-[var(--t-muted)]">/hr</span>
                    </div>
                  </div>
                  <div className="rounded-[20px] bg-[var(--t-surface)] border border-[var(--t-card-border)] p-4">
                    <div className="text-[11px] font-semibold text-[var(--t-muted)]">Billable Time</div>
                    <div className="text-[26px] font-extrabold text-[var(--t-ink)] tabular-nums mt-2">
                      112.4<span className="text-xs font-medium text-[var(--t-muted)]"> hrs</span>
                    </div>
                  </div>
                  <div className="rounded-[20px] bg-[var(--t-sidecard-bg)] border border-[var(--t-sidecard-border)] text-[var(--t-sidecard-ink)] p-4 flex flex-col justify-between">
                    <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider opacity-75">
                      <span>Live Timer</span>
                      <span className="h-2 w-2 rounded-full bg-[var(--t-sidecard-btn-bg)] animate-pulse" />
                    </div>
                    <div className="text-[24px] font-extrabold tabular-nums mt-1">01:42:18</div>
                  </div>
                </div>

                {/* Dark Income Analysis Mock */}
                <div className="flex-1 rounded-[22px] bg-[var(--t-hero-bg)] border border-[var(--t-live-border)] text-[var(--t-hero-ink)] p-5 flex flex-col justify-between gap-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-xs font-semibold text-[var(--t-hero-muted)]">Income Analysis</div>
                      <div className="flex items-baseline gap-4 mt-1 tabular-nums">
                        <span className="text-2xl font-extrabold">92%</span>
                        <span className="text-xs font-medium text-[var(--t-hero-muted)]">of monthly target</span>
                      </div>
                    </div>
                    <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--t-hero-control)] px-3 py-1 text-[11px] font-semibold">
                      <Sparkles className="h-3 w-3" style={{ color: barPrimary }} />
                      AI Ready
                    </div>
                  </div>

                  <svg viewBox="0 0 560 112" className="w-full h-auto">
                    {[
                      { label: "Jul", e: 44, h: 36, active: false },
                      { label: "Aug", e: 60, h: 48, active: false },
                      { label: "Sep", e: 52, h: 56, active: false },
                      { label: "Oct", e: 78, h: 64, active: false },
                      { label: "Nov", e: 66, h: 54, active: false },
                      { label: "Dec", e: 92, h: 74, active: true },
                    ].map((pt, idx) => {
                      const x = idx * 88 + 26;
                      return (
                        <g key={pt.label}>
                          <rect
                            x={x}
                            y={92 - pt.e}
                            width="20"
                            height={pt.e}
                            rx="10"
                            fill={
                              pt.active
                                ? barPrimary
                                : isNordic
                                ? "#E6ECF5"
                                : isNordicDark
                                ? "#223244"
                                : "#2D2D34"
                            }
                            className="chart-bar-rise"
                            style={{ animationDelay: `${idx * 65}ms` }}
                          />
                          <rect
                            x={x + 24}
                            y={92 - pt.h}
                            width="20"
                            height={pt.h}
                            rx="10"
                            fill={
                              pt.active
                                ? barSecondary
                                : isNordic
                                ? "#F0F4F8"
                                : isNordicDark
                                ? "#1B2938"
                                : "#26262C"
                            }
                            className="chart-bar-rise"
                            style={{ animationDelay: `${idx * 65 + 40}ms` }}
                          />
                          <text
                            x={x + 22}
                            y={109}
                            textAnchor="middle"
                            fontSize="11"
                            fontWeight={pt.active ? "700" : "500"}
                            fill={pt.active ? "var(--t-hero-ink)" : "var(--t-hero-muted)"}
                          >
                            {pt.label}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Platforms Strip */}
        <section className="flex flex-col items-center gap-4 text-center">
          <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--t-muted)]">
            Built for every platform & custom client
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 max-w-4xl">
            {PLATFORM_BADGES.map((name) => (
              <span
                key={name}
                className="rounded-full bg-[var(--t-surface)] border border-[var(--t-border)] px-3.5 py-1.5 text-xs font-semibold text-[var(--t-ink)]"
              >
                {name}
              </span>
            ))}
          </div>
        </section>

        {/* Bento Feature Grid */}
        <section id="features" className="flex flex-col gap-6 scroll-mt-20">
          <div className="max-w-2xl">
            <h2 className="text-[28px] sm:text-[36px] font-extrabold tracking-tight text-[var(--t-ink)]">
              Everything you need, zero spreadsheet clutter.
            </h2>
            <p className="text-sm sm:text-[15px] font-medium text-[var(--t-muted)] mt-2">
              Designed for speed, financial clarity, and total ownership of your earnings data.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              {
                icon: <Wallet className="h-5 w-5" />,
                title: "Net Earnings & Fees",
                desc: "Automatic gross, platform fee, and net calculations across hourly, per-task, and fixed-project billing.",
              },
              {
                icon: <Sparkles className="h-5 w-5" />,
                title: "AI Chat with Markdown",
                desc: "Query your income, effective rates, and goals in natural language with rich tables, lists, and code blocks.",
              },
              {
                icon: <FileSpreadsheet className="h-5 w-5" />,
                title: "Smart File Import",
                desc: "Drop CSV, XLSX, XML, JSON, or PDF statements. Built-in duplicate guard asks before overwriting saved records.",
              },
              {
                icon: <Clock className="h-5 w-5" />,
                title: "Zero-Drift Live Timer",
                desc: "Epoch-based stopwatch synced across every screen — never loses elapsed time when switching tabs or apps.",
              },
              {
                icon: <Cloud className="h-5 w-5" />,
                title: "Cloud Sync & OAuth",
                desc: "Sign in with email or Google OAuth. Offline-first local cache backed by Neon Postgres and session control.",
              },
              {
                icon: <ShieldCheck className="h-5 w-5" />,
                title: "Private by Design",
                desc: "Your AI API key is encrypted with AES-256-GCM when synced. Export full backups anytime in JSON, CSV, XML, XLSX, or PDF.",
              },
            ].map((feature) => (
              <div
                key={feature.title}
                className="rounded-[24px] bg-[var(--t-surface)] border border-[var(--t-border)] p-6 flex flex-col gap-3 hover:border-[var(--t-border-hover)] transition-colors gpu-card"
              >
                <div className="h-10 w-10 rounded-2xl bg-[var(--t-accent-soft)] text-[var(--t-accent-soft-ink)] flex items-center justify-center">
                  {feature.icon}
                </div>
                <h3 className="text-[16px] font-bold text-[var(--t-ink)]">{feature.title}</h3>
                <p className="text-[13px] font-medium text-[var(--t-muted)] leading-relaxed">
                  {feature.desc}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* AI Workflow Highlight */}
        <section
          id="ai"
          className="rounded-[28px] bg-[var(--t-hero-bg)] border border-[var(--t-live-border)] text-[var(--t-hero-ink)] p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center scroll-mt-20"
        >
          <div className="lg:col-span-6 flex flex-col gap-4">
            <div className="inline-flex w-fit items-center gap-1.5 rounded-full bg-[var(--t-hero-control)] px-3 py-1 text-[11px] font-bold">
              <Sparkles className="h-3.5 w-3.5" style={{ color: barPrimary }} />
              Bring Your Own Model
            </div>
            <h2 className="text-[28px] sm:text-[34px] font-extrabold tracking-tight leading-tight">
              Turn raw payout exports into clean, audited entries in seconds.
            </h2>
            <p className="text-sm font-medium text-[var(--t-hero-muted)] leading-relaxed">
              Connect Google Gemini, OpenAI, Anthropic, OpenRouter, Ollama, or any custom endpoint.
              Ask questions about your earnings history or drop a statement and resolve duplicates
              side-by-side before saving.
            </p>
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--t-hero-muted)]">
              <BarChart3 className="h-4 w-4" style={{ color: barSecondary }} />
              Encrypted with AES-256-GCM and synced across your devices.
            </div>
          </div>

          <div className="lg:col-span-6 rounded-[22px] bg-[var(--t-surface)] text-[var(--t-ink)] border border-[var(--t-border)] p-5 flex flex-col gap-3">
            <div className="flex justify-end">
              <div className="rounded-2xl bg-[var(--t-primary)] text-[var(--t-primary-ink)] px-4 py-2 text-xs font-semibold">
                Compare my top 3 projects this month
              </div>
            </div>
            <div className="rounded-2xl bg-[var(--t-surface-subtle)] border border-[var(--t-border)] p-4 text-xs flex flex-col gap-2.5">
              <div className="font-bold text-[13px]">December Earnings Summary</div>
              <div className="overflow-hidden rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)]">
                <table className="w-full text-[11px]">
                  <thead className="bg-[var(--t-surface-hover)] border-b border-[var(--t-border)]">
                    <tr>
                      <th className="px-3 py-1.5 text-left font-bold">Project</th>
                      <th className="px-3 py-1.5 text-right font-bold">Hours</th>
                      <th className="px-3 py-1.5 text-right font-bold">Rate</th>
                      <th className="px-3 py-1.5 text-right font-bold">Net</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--t-divider)] tabular-nums">
                    <tr>
                      <td className="px-3 py-1.5 font-semibold">Outlier</td>
                      <td className="px-3 py-1.5 text-right">48.5h</td>
                      <td className="px-3 py-1.5 text-right">$34/hr</td>
                      <td className="px-3 py-1.5 text-right font-bold">$1,649</td>
                    </tr>
                    <tr>
                      <td className="px-3 py-1.5 font-semibold">Upwork</td>
                      <td className="px-3 py-1.5 text-right">32.0h</td>
                      <td className="px-3 py-1.5 text-right">$48/hr</td>
                      <td className="px-3 py-1.5 text-right font-bold">$1,382</td>
                    </tr>
                    <tr>
                      <td className="px-3 py-1.5 font-semibold">AppenExperts</td>
                      <td className="px-3 py-1.5 text-right">26.0h</td>
                      <td className="px-3 py-1.5 text-right">$19/hr</td>
                      <td className="px-3 py-1.5 text-right font-bold">$494</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <div className="text-[11px] text-[var(--t-muted)]">
                Tip: Increasing Upwork hours by <strong className="text-[var(--t-ink)]">6h</strong> reaches your goal faster.
              </div>
            </div>
          </div>
        </section>

        {/* Live Theme Showcase */}
        <section id="themes" className="flex flex-col gap-6 scroll-mt-20">
          <div className="text-center max-w-xl mx-auto">
            <h2 className="text-[28px] sm:text-[34px] font-extrabold tracking-tight text-[var(--t-ink)]">
              Three crafted themes. Try them live.
            </h2>
            <p className="text-sm font-medium text-[var(--t-muted)] mt-2">
              Click any theme below to switch this entire page instantly.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {THEME_OPTIONS.map((t) => {
              const active = theme === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => applyTheme(t.id)}
                  className={`rounded-[24px] p-5 text-left border flex items-center justify-between gap-4 cursor-pointer ${
                    active
                      ? "bg-[var(--t-surface)] border-[var(--t-primary)] ring-2 ring-[var(--t-focus-ring)]"
                      : "bg-[var(--t-surface)] border-[var(--t-border)] hover:border-[var(--t-border-hover)]"
                  }`}
                >
                  <div>
                    <div className="text-[15px] font-bold text-[var(--t-ink)]">{t.label}</div>
                    <div className="text-xs font-medium text-[var(--t-muted)] mt-0.5">{t.sub}</div>
                  </div>
                  <span
                    className="h-9 w-9 rounded-2xl shrink-0 ring-1 ring-black/10"
                    style={{ backgroundColor: t.dot }}
                  />
                </button>
              );
            })}
          </div>
        </section>

        {/* Cross-Platform Downloads */}
        <section id="download" className="flex flex-col gap-6 scroll-mt-20">
          <div className="max-w-2xl">
            <h2 className="text-[28px] sm:text-[34px] font-extrabold tracking-tight text-[var(--t-ink)]">
              Everywhere you work.
            </h2>
            <p className="text-sm font-medium text-[var(--t-muted)] mt-2">
              Same workspace, live updates, and instant startup on Web, Linux, and Android.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-[24px] bg-[var(--t-surface)] border border-[var(--t-border)] p-6 flex flex-col justify-between gap-5">
              <div className="flex flex-col gap-2">
                <div className="h-10 w-10 rounded-2xl bg-[var(--t-surface-hover)] flex items-center justify-center text-[var(--t-ink)]">
                  <Globe className="h-5 w-5" />
                </div>
                <h3 className="text-[16px] font-bold text-[var(--t-ink)] mt-1">Web App</h3>
                <p className="text-xs font-medium text-[var(--t-muted)]">
                  Always up to date in any modern browser with zero installation.
                </p>
              </div>
              <button
                type="button"
                onClick={() => (isAuthenticated ? onOpenDashboard() : onNavigateAuth("signup"))}
                className="btn-primary w-full rounded-full bg-[var(--t-primary)] hover:bg-[var(--t-primary-hover)] py-2.5 text-xs font-bold text-[var(--t-primary-ink)] cursor-pointer"
              >
                {isAuthenticated ? "Open Dashboard" : "Launch Web App"}
              </button>
            </div>

            <div className="rounded-[24px] bg-[var(--t-surface)] border border-[var(--t-border)] p-6 flex flex-col justify-between gap-5">
              <div className="flex flex-col gap-2">
                <div className="h-10 w-10 rounded-2xl bg-[var(--t-surface-hover)] flex items-center justify-center text-[var(--t-ink)]">
                  <Monitor className="h-5 w-5" />
                </div>
                <h3 className="text-[16px] font-bold text-[var(--t-ink)] mt-1">Linux Desktop</h3>
                <p className="text-xs font-medium text-[var(--t-muted)]">
                  Native Tauri AppImage (with auto-updates) and Debian `.deb` package.
                </p>
              </div>
              <a
                href={RELEASE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-secondary w-full inline-flex items-center justify-center gap-1.5 rounded-full bg-[var(--t-surface-subtle)] border border-[var(--t-border)] hover:bg-[var(--t-surface-hover)] py-2.5 text-xs font-bold text-[var(--t-ink)]"
              >
                <Download className="h-3.5 w-3.5" />
                Download AppImage / .deb
              </a>
            </div>

            <div className="rounded-[24px] bg-[var(--t-surface)] border border-[var(--t-border)] p-6 flex flex-col justify-between gap-5">
              <div className="flex flex-col gap-2">
                <div className="h-10 w-10 rounded-2xl bg-[var(--t-surface-hover)] flex items-center justify-center text-[var(--t-ink)]">
                  <Smartphone className="h-5 w-5" />
                </div>
                <h3 className="text-[16px] font-bold text-[var(--t-ink)] mt-1">Android</h3>
                <p className="text-xs font-medium text-[var(--t-muted)]">
                  Signed arm64 APK with built-in release checker and mobile-first navigation.
                </p>
              </div>
              <a
                href={RELEASE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-secondary w-full inline-flex items-center justify-center gap-1.5 rounded-full bg-[var(--t-surface-subtle)] border border-[var(--t-border)] hover:bg-[var(--t-surface-hover)] py-2.5 text-xs font-bold text-[var(--t-ink)]"
              >
                <Download className="h-3.5 w-3.5" />
                Download APK
              </a>
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section className="rounded-[28px] bg-[var(--t-sidecard-bg)] border border-[var(--t-sidecard-border)] text-[var(--t-sidecard-ink)] p-8 sm:p-12 flex flex-col items-center text-center gap-4">
          <h2 className="text-[28px] sm:text-[38px] font-extrabold tracking-tight max-w-2xl leading-tight">
            Ready to bring clarity to your remote income?
          </h2>
          <p className="text-sm font-medium opacity-80 max-w-xl">
            Create your account in seconds or download the native desktop and mobile apps.
          </p>
          <button
            type="button"
            onClick={() => (isAuthenticated ? onOpenDashboard() : onNavigateAuth("signup"))}
            className="btn-primary mt-2 inline-flex items-center gap-2 rounded-full bg-[var(--t-sidecard-btn-bg)] text-[var(--t-sidecard-btn-ink)] px-7 py-3.5 text-sm font-bold cursor-pointer hover:opacity-90"
          >
            {isAuthenticated ? "Go to Dashboard" : "Create Free Account"}
            <ArrowRight className="h-4 w-4" />
          </button>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-[var(--t-border)] bg-[var(--t-surface)]/50">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-8 flex flex-wrap items-center justify-between gap-4 text-xs font-medium text-[var(--t-muted)]">
          <div className="flex items-center gap-2.5">
            <RemotLogo theme={theme} size={22} />
            <span className="font-bold text-[var(--t-ink)]">remot</span>
            <span>· v{__APP_VERSION__}</span>
          </div>
          <div className="flex items-center gap-5">
            <a
              href={REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[var(--t-ink)] transition-colors"
            >
              GitHub
            </a>
            <a
              href={RELEASE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[var(--t-ink)] transition-colors"
            >
              Releases
            </a>
            <a
              href="/privacy"
              onClick={(e) => {
                e.preventDefault();
                onOpenLegal("privacy");
              }}
              className="hover:text-[var(--t-ink)] transition-colors"
            >
              Privacy
            </a>
            <a
              href="/terms"
              onClick={(e) => {
                e.preventDefault();
                onOpenLegal("terms");
              }}
              className="hover:text-[var(--t-ink)] transition-colors"
            >
              Terms
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
