import { ArrowLeft } from "lucide-react";
import { loadLastTheme } from "../lib/auth";
import { RemotLogo } from "../components/brand/RemotLogo";

export type LegalDoc = "privacy" | "terms";

interface LegalPageProps {
  doc: LegalDoc;
  onBack: () => void;
  onSwitchDoc: (doc: LegalDoc) => void;
}

const EFFECTIVE_DATE = "December 23, 2026";
const CONTACT_EMAIL = "can.isik.business@gmail.com";

export function LegalPage({ doc, onBack, onSwitchDoc }: LegalPageProps) {
  const theme = loadLastTheme();
  const isPrivacy = doc === "privacy";

  return (
    <div className="min-h-screen bg-[var(--t-canvas)] text-[var(--t-ink)] px-4 sm:px-6 py-6 sm:py-10">
      <div className="max-w-[780px] mx-auto flex flex-col gap-5">
        {/* Header Bar */}
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 rounded-full bg-[var(--t-surface)] border border-[var(--t-border)] hover:bg-[var(--t-surface-hover)] px-3.5 py-2 text-xs font-bold text-[var(--t-ink)] cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </button>
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                onBack();
              }}
              className="flex items-center gap-2 text-[var(--t-ink)]"
            >
              <RemotLogo theme={theme} size={28} />
              <span className="text-[17px] font-bold tracking-tight">remot</span>
            </a>
          </div>

          <div className="inline-flex items-center gap-1 rounded-full bg-[var(--t-surface)] border border-[var(--t-border)] p-1">
            <a
              href="/privacy"
              onClick={(e) => {
                e.preventDefault();
                onSwitchDoc("privacy");
              }}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${
                isPrivacy
                  ? "bg-[var(--t-primary)] text-[var(--t-primary-ink)]"
                  : "text-[var(--t-muted)] hover:text-[var(--t-ink)]"
              }`}
            >
              Privacy Policy
            </a>
            <a
              href="/terms"
              onClick={(e) => {
                e.preventDefault();
                onSwitchDoc("terms");
              }}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${
                !isPrivacy
                  ? "bg-[var(--t-primary)] text-[var(--t-primary-ink)]"
                  : "text-[var(--t-muted)] hover:text-[var(--t-ink)]"
              }`}
            >
              Terms of Service
            </a>
          </div>
        </header>

        {/* Document Card */}
        <article className="rounded-[28px] bg-[var(--t-surface)] border border-[var(--t-card-border)] p-6 sm:p-10 shadow-sm flex flex-col gap-6">
          <div className="border-b border-[var(--t-divider)] pb-5">
            <h1 className="text-[28px] sm:text-[32px] font-bold tracking-tight text-[var(--t-ink)] leading-tight">
              {isPrivacy ? "Privacy Policy" : "Terms of Service"}
            </h1>
            <p className="text-xs font-medium text-[var(--t-muted)] mt-1.5 tabular-nums">
              Effective date: {EFFECTIVE_DATE} · Service: https://remot-app.vercel.app
            </p>
          </div>

          {isPrivacy ? (
            <div className="flex flex-col gap-5 text-[14px] leading-relaxed text-[var(--t-ink)]">
              <section className="flex flex-col gap-1.5">
                <h2 className="text-[15px] font-bold">1. Overview</h2>
                <p className="text-[var(--t-muted)]">
                  This Privacy Policy explains how <strong className="text-[var(--t-ink)]">remot</strong>{" "}
                  (&ldquo;we&rdquo;, &ldquo;our&rdquo;, &ldquo;us&rdquo;), accessible at{" "}
                  <a
                    href="https://remot-app.vercel.app"
                    className="underline text-[var(--t-ink)]"
                  >
                    https://remot-app.vercel.app
                  </a>{" "}
                  and through our Linux Desktop and Android applications, collects, uses, and
                  protects your information.
                </p>
              </section>

              <section className="flex flex-col gap-1.5">
                <h2 className="text-[15px] font-bold">2. Data We Collect</h2>
                <ul className="list-disc pl-5 text-[var(--t-muted)] flex flex-col gap-1">
                  <li>
                    <strong className="text-[var(--t-ink)]">Account profile:</strong> Name, email
                    address, selected avatar color, and optional Google profile picture URL.
                  </li>
                  <li>
                    <strong className="text-[var(--t-ink)]">Workspace data:</strong> Platforms,
                    work entries, rates, fees, payout statuses, live timer state, theme, currency,
                    and goals that you choose to track and sync.
                  </li>
                  <li>
                    <strong className="text-[var(--t-ink)]">Security metadata:</strong>{" "}
                    scrypt-hashed passwords and recovery codes (never stored in plaintext),
                    SHA-256-hashed session refresh tokens, device platform identifiers, and
                    salted-hashed IP addresses for rate limiting and security audit logs.
                  </li>
                </ul>
              </section>

              <section className="flex flex-col gap-1.5">
                <h2 className="text-[15px] font-bold">3. Google Sign-In</h2>
                <p className="text-[var(--t-muted)]">
                  If you choose <strong className="text-[var(--t-ink)]">Continue with Google</strong>,
                  we request only the <code className="font-mono text-xs text-[var(--t-ink)]">openid</code>,{" "}
                  <code className="font-mono text-xs text-[var(--t-ink)]">email</code>, and{" "}
                  <code className="font-mono text-xs text-[var(--t-ink)]">profile</code> scopes to
                  create or authenticate your account. We do not access Gmail, Google Drive,
                  Google Calendar, contacts, or any other Google user data. Our use of information
                  received from Google APIs adheres to the Google API Services User Data Policy,
                  including the Limited Use requirements.
                </p>
              </section>

              <section className="flex flex-col gap-1.5">
                <h2 className="text-[15px] font-bold">4. Local-Only AI API Keys</h2>
                <p className="text-[var(--t-muted)]">
                  If you configure an optional third-party AI provider (OpenAI, Anthropic, Google
                  Gemini, OpenRouter, Ollama, or Custom), your API key is stored strictly on your
                  local device in browser/app storage and is never transmitted to or stored on{" "}
                  <strong className="text-[var(--t-ink)]">remot</strong> servers.
                </p>
              </section>

              <section className="flex flex-col gap-1.5">
                <h2 className="text-[15px] font-bold">5. Cookies & Sessions</h2>
                <p className="text-[var(--t-muted)]">
                  On Web, we use a single strictly necessary{" "}
                  <code className="font-mono text-xs text-[var(--t-ink)]">HttpOnly</code>,{" "}
                  <code className="font-mono text-xs text-[var(--t-ink)]">Secure</code>,{" "}
                  <code className="font-mono text-xs text-[var(--t-ink)]">SameSite=Strict</code>{" "}
                  cookie to maintain your authenticated session. We do not use advertising cookies,
                  analytics trackers, or third-party marketing scripts. On Linux Desktop and
                  Android, rotating session tokens are used for the same purpose.
                </p>
              </section>

              <section className="flex flex-col gap-1.5">
                <h2 className="text-[15px] font-bold">6. Data Security, Export & Deletion</h2>
                <p className="text-[var(--t-muted)]">
                  All communication occurs over HTTPS through our dedicated API middleware; client
                  apps never connect directly to the database. We do not sell or rent your data.
                  You can export your workspace anytime (<span className="tabular-nums">JSON, CSV, XML, XLSX, PDF</span>)
                  or permanently delete your account and all synced records in{" "}
                  <strong className="text-[var(--t-ink)]">Settings → Security → Delete Account</strong>.
                </p>
              </section>

              <section className="flex flex-col gap-1.5">
                <h2 className="text-[15px] font-bold">7. Contact</h2>
                <p className="text-[var(--t-muted)]">
                  For privacy questions or data deletion requests, contact{" "}
                  <a
                    href={`mailto:${CONTACT_EMAIL}`}
                    className="underline text-[var(--t-ink)]"
                  >
                    {CONTACT_EMAIL}
                  </a>
                  .
                </p>
              </section>
            </div>
          ) : (
            <div className="flex flex-col gap-5 text-[14px] leading-relaxed text-[var(--t-ink)]">
              <section className="flex flex-col gap-1.5">
                <h2 className="text-[15px] font-bold">1. Acceptance of Terms</h2>
                <p className="text-[var(--t-muted)]">
                  By creating an account or using <strong className="text-[var(--t-ink)]">remot</strong>{" "}
                  on Web (https://remot-app.vercel.app), Linux Desktop, or Android, you agree to
                  these Terms of Service.
                </p>
              </section>

              <section className="flex flex-col gap-1.5">
                <h2 className="text-[15px] font-bold">2. Accounts & Security</h2>
                <p className="text-[var(--t-muted)]">
                  An account is required to use remot. You are responsible for keeping your
                  password, recovery code, and signed-in devices secure. You must not attempt to
                  bypass authentication, abuse rate limits, probe infrastructure, or access
                  another user&apos;s workspace.
                </p>
              </section>

              <section className="flex flex-col gap-1.5">
                <h2 className="text-[15px] font-bold">3. Your Data & Optional AI Features</h2>
                <p className="text-[var(--t-muted)]">
                  You retain full ownership of all platforms, work logs, and financial records you
                  enter into remot. When you opt to connect your own AI provider API key, requests
                  are sent directly from your device to that provider and are governed by their
                  respective terms and privacy policies.
                </p>
              </section>

              <section className="flex flex-col gap-1.5">
                <h2 className="text-[15px] font-bold">4. No Financial or Tax Advice</h2>
                <p className="text-[var(--t-muted)]">
                  Earnings summaries, fee calculations, hourly rate metrics, and exported reports
                  are provided solely for personal tracking and informational purposes. They do
                  not constitute accounting, legal, or tax advice.
                </p>
              </section>

              <section className="flex flex-col gap-1.5">
                <h2 className="text-[15px] font-bold">5. Availability & Disclaimer</h2>
                <p className="text-[var(--t-muted)]">
                  remot is provided &ldquo;as is&rdquo; and &ldquo;as available&rdquo; without
                  warranties of any kind. We recommend exporting backups of critical records
                  periodically using the built-in Data tools in Settings.
                </p>
              </section>

              <section className="flex flex-col gap-1.5">
                <h2 className="text-[15px] font-bold">6. Termination & Updates</h2>
                <p className="text-[var(--t-muted)]">
                  You may stop using remot and permanently delete your account at any time from
                  Settings. We may suspend accounts engaged in abuse or security threats. Updates
                  to these terms will be reflected by changing the effective date above.
                </p>
              </section>

              <section className="flex flex-col gap-1.5">
                <h2 className="text-[15px] font-bold">7. Contact</h2>
                <p className="text-[var(--t-muted)]">
                  Questions regarding these terms may be sent to{" "}
                  <a
                    href={`mailto:${CONTACT_EMAIL}`}
                    className="underline text-[var(--t-ink)]"
                  >
                    {CONTACT_EMAIL}
                  </a>
                  .
                </p>
              </section>
            </div>
          )}
        </article>
      </div>
    </div>
  );
}
