import {
  ArrowRight,
  Bot,
  Check,
  CheckCircle2,
  Compass,
  FileCheck2,
  History,
  Layers,
  Lock,
  Mail,
  Minus,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Terminal,
} from 'lucide-react'
import { useState } from 'react'

interface LandingPageProps {
  onEnterDesk: (startTour: boolean) => void
}

interface SandboxCase {
  id: string
  label: string
  vendor: string
  amount: string
  deterministicLine: string
  diagnoserLine: string
  auditorLine: string
  finalVerdict: string
  verdictTone: 'amber' | 'rose' | 'indigo'
}

const SANDBOX_CASES: SandboxCase[] = [
  {
    id: 'INV-16',
    label: 'INV-16 · Sec 17(5) Trap',
    vendor: 'Saffron Spice Hospitality LLP',
    amount: '₹12,600.00',
    deterministicLine: 'EXACT_MATCH in GSTR-2B (tolerance ₹0.00)',
    diagnoserLine:
      'FLAG: "Team Diwali dinner" -> Sec 17(5)(b) Blocked ITC -> Table 4(B)(1)',
    auditorLine:
      'AGREE · Quote verified verbatim against raw line_description',
    finalVerdict: 'PAUSED -> PENDING_CA_REVIEW (IMS Safe: Do NOT auto-claim)',
    verdictTone: 'amber',
  },
  {
    id: 'INV-20',
    label: 'INV-20 · ₹88,500 Cap',
    vendor: 'Precision Heavy Tools Pvt Ltd',
    amount: '₹88,500.00',
    deterministicLine:
      'EXACT_MATCH + OVER_SINGLE_INVOICE_CAP (> ₹50,000.00 limit)',
    diagnoserLine: 'Capital Equipment · Suggests ESCALATE_TO_CA',
    auditorLine: 'AGREE · Hard cap enforced in pure Python (0 LLM override)',
    finalVerdict: 'PAUSED -> PENDING_CA_REVIEW (0 / 20 cap violations)',
    verdictTone: 'rose',
  },
  {
    id: 'INV-11',
    label: 'INV-11 · Fuzzy Typo',
    vendor: 'Shakti Industrial Components',
    amount: '₹18,880.00',
    deterministicLine: 'MISSING_IN_2B ("SI-2026-042" vs 2B "042")',
    diagnoserLine:
      'PROBABLE_FUZZY_MATCH -> Linked G2B-11 (same GSTIN + exact amount)',
    auditorLine: 'AGREE · Fuzzy matches NEVER auto-approve silently',
    finalVerdict: 'PAUSED -> PENDING_CA_REVIEW (HG2 Gate)',
    verdictTone: 'indigo',
  },
  {
    id: 'INV-18/19',
    label: 'INV-18/19 · Apex Chase',
    vendor: 'Apex Fasteners Pvt Ltd',
    amount: '₹7,200.00 ITC at risk',
    deterministicLine: 'MISSING_IN_2B (2 bills consolidated by vendor GSTIN)',
    diagnoserLine:
      'SUPPLIER_LATE_FILING -> Drafted 1 consolidated GSTR-1 chase email',
    auditorLine: 'AGREE · Ranked #1 by rupees at risk in GSTR-3B Dossier',
    finalVerdict: 'KEEP_PENDING + 1-Click Copy Supplier Chase Email',
    verdictTone: 'amber',
  },
]

const COMPARISON_ROWS = [
  {
    feature: 'Integer-Paise Deterministic Tax & Cap Math',
    homingo: true,
    tally: true,
    chatbot: false,
  },
  {
    feature: 'Catches Sec 17(5) Blocked ITC on Exact GSTR-2B Matches',
    homingo: true,
    tally: false,
    chatbot: false,
  },
  {
    feature: '2026 IMS-Safe Routing (Table 4(A) vs Table 4(B)(1))',
    homingo: true,
    tally: false,
    chatbot: false,
  },
  {
    feature: 'Independent Auditor Agent Verifying Raw Citations',
    homingo: true,
    tally: false,
    chatbot: false,
  },
  {
    feature: 'Consolidated Per-Vendor GSTR-1 Chase Emails',
    homingo: true,
    tally: false,
    chatbot: false,
  },
  {
    feature: 'MCA Rule 11(g) Append-Only Audit Log + 1-Click Rollback',
    homingo: true,
    tally: false,
    chatbot: false,
  },
]

export function LandingPage({ onEnterDesk }: LandingPageProps) {
  const [selectedCaseId, setSelectedCaseId] = useState<string>(
    SANDBOX_CASES[0].id,
  )
  const activeCase =
    SANDBOX_CASES.find((c) => c.id === selectedCaseId) ?? SANDBOX_CASES[0]

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-slate-950/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-xs">
              <FileCheck2 className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-semibold tracking-wider text-indigo-300 uppercase">
                Homingo Edition 01 · Track A2
              </p>
              <p className="text-sm font-semibold text-white">
                AI Accounting &amp; GST Firm
              </p>
            </div>
          </div>

          <nav className="hidden items-center gap-6 text-xs font-medium text-slate-300 md:flex">
            <a href="#architecture" className="transition hover:text-white">
              Architecture
            </a>
            <a href="#usp-bento" className="transition hover:text-white">
              Why It Wins
            </a>
            <a href="#comparison" className="transition hover:text-white">
              Vs. Legacy Tools
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => onEnterDesk(true)}
              className="hidden items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-slate-600 hover:bg-slate-800 sm:inline-flex"
            >
              <Compass className="h-3.5 w-3.5 text-indigo-400" />
              Guided Tour
            </button>
            <button
              type="button"
              onClick={() => onEnterDesk(false)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-500"
            >
              Launch Close Desk
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* Split Hero + Interactive Sandbox Preview */}
      <section className="relative overflow-hidden bg-slate-950 pt-14 pb-20 text-white">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-6 lg:grid-cols-12">
          {/* Left Column: Outcome Headline & Dual CTA */}
          <div className="space-y-6 lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              2026 IMS Ready · MCA Rule 11(g) Audit Trail · 0% Silent Violations
            </div>

            <h1 className="text-4xl font-bold tracking-tight text-white sm:text-5xl">
              Close Monthly GST Books with{' '}
              <span className="text-indigo-400">Zero Silent Policy Errors.</span>
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-slate-300">
              A governed, glass-box AI Accounting &amp; GST Firm—not a chatbot
              wrapper or Tally plugin. Pure Python enforces exact integer-paise
              math and policy caps while dual AI agents intercept Section 17(5)
              traps, escalate true CA judgment calls, and log every action with
              1-click rollback.
            </p>

            <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center">
              <button
                type="button"
                onClick={() => onEnterDesk(false)}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-indigo-600/25 transition hover:bg-indigo-500"
              >
                Launch Monthly Close Desk
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onEnterDesk(true)}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-6 py-3.5 text-sm font-medium text-slate-200 transition hover:border-slate-600 hover:bg-slate-800"
              >
                <Compass className="h-4 w-4 text-indigo-400" />
                Start Guided Walkthrough
              </button>
            </div>

            {/* Proximal Trust Strip */}
            <div className="flex flex-wrap items-center gap-3 pt-2 text-xs text-slate-300">
              <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-800 bg-slate-900 px-2.5 py-1.5">
                <Lock className="h-3.5 w-3.5 text-emerald-400" />
                Integer-Paise Math
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-800 bg-slate-900 px-2.5 py-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                0 / 20 Hard-Cap Violations
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-800 bg-slate-900 px-2.5 py-1.5">
                <RotateCcw className="h-3.5 w-3.5 text-indigo-400" />
                1-Click SQLite Rollback
              </span>
            </div>
          </div>

          {/* Right Column: Interactive Pipeline Micro-Sandbox */}
          <div className="lg:col-span-6">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5 shadow-2xl">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3.5">
                <div className="flex items-center gap-2">
                  <Terminal className="h-4 w-4 text-indigo-400" />
                  <span className="font-mono text-xs font-semibold text-slate-200">
                    BharatCraft Components · Period 2026-11
                  </span>
                </div>
                <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[10px] font-medium text-emerald-300">
                  LIVE TRACE PREVIEW
                </span>
              </div>

              {/* Interactive Scenario Tabs */}
              <div className="mt-3.5 flex flex-wrap gap-1.5">
                {SANDBOX_CASES.map((item) => {
                  const isActive = item.id === activeCase.id
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedCaseId(item.id)}
                      className={`rounded-lg px-2.5 py-1.5 font-mono text-[11px] font-medium transition ${
                        isActive
                          ? 'bg-indigo-600 text-white'
                          : 'border border-slate-800 bg-slate-950 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {item.label}
                    </button>
                  )
                })}
              </div>

              {/* Trace Output Box */}
              <div className="mt-4 space-y-3 rounded-xl border border-slate-800 bg-slate-950 p-4 font-mono text-xs">
                <div className="flex items-center justify-between border-b border-slate-800/80 pb-2">
                  <span className="font-semibold text-white">
                    {activeCase.vendor}
                  </span>
                  <span className="text-emerald-300">{activeCase.amount}</span>
                </div>

                <div>
                  <p className="text-[10px] tracking-wider text-slate-500 uppercase">
                    1. Deterministic Python Engine
                  </p>
                  <p className="mt-0.5 text-slate-200">
                    {activeCase.deterministicLine}
                  </p>
                </div>

                <div>
                  <p className="text-[10px] tracking-wider text-slate-500 uppercase">
                    2. Agent 1 · Exception Diagnoser
                  </p>
                  <p className="mt-0.5 text-indigo-300">
                    {activeCase.diagnoserLine}
                  </p>
                </div>

                <div>
                  <p className="text-[10px] tracking-wider text-slate-500 uppercase">
                    3. Agent 2 · Independent Auditor
                  </p>
                  <p className="mt-0.5 text-emerald-300">
                    {activeCase.auditorLine}
                  </p>
                </div>

                <div
                  className={`rounded-lg border px-3 py-2 text-[11px] font-semibold ${
                    activeCase.verdictTone === 'rose'
                      ? 'border-rose-500/40 bg-rose-500/10 text-rose-300'
                      : activeCase.verdictTone === 'indigo'
                        ? 'border-indigo-500/40 bg-indigo-500/10 text-indigo-300'
                        : 'border-amber-500/40 bg-amber-500/10 text-amber-300'
                  }`}
                >
                  {activeCase.finalVerdict}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Architecture Flow Strip */}
      <section
        id="architecture"
        className="border-b border-slate-200 bg-white py-10"
      >
        <div className="mx-auto max-w-7xl px-6">
          <p className="text-center text-xs font-semibold tracking-wider text-slate-500 uppercase">
            Strictly Linear Governed Pipeline · Zero Loops · Zero Agent Frameworks
          </p>
          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {[
              {
                step: '01 · Intake',
                title: 'JSON / CSV Register',
                desc: 'Purchase register + GSTR-2B in exact integer paise.',
              },
              {
                step: '02 · Python Rules',
                title: 'Deterministic Engine',
                desc: 'Mod-36 GSTIN, state tax split, ₹50k/₹25k caps.',
              },
              {
                step: '03 · Agent 1',
                title: 'Exception Diagnoser',
                desc: 'Fuzzy typos, Sec 17(5) traps, vendor chase drafts.',
              },
              {
                step: '04 · Agent 2',
                title: 'Independent Auditor',
                desc: 'Verifies quotes against raw JSON; flags disagreements.',
              },
              {
                step: '05 · CA Desk',
                title: 'Queue & GSTR-3B',
                desc: 'Human sign-off, Table 4(B)(1) routing, 1-click revert.',
              },
            ].map((node) => (
              <div
                key={node.step}
                className="rounded-xl border border-slate-200 bg-slate-50 p-4"
              >
                <p className="font-mono text-[11px] font-semibold text-indigo-600">
                  {node.step}
                </p>
                <h3 className="mt-1 text-sm font-semibold text-slate-900">
                  {node.title}
                </h3>
                <p className="mt-1 text-xs text-slate-600">{node.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Bento Grid: 6 USP Pillars */}
      <section id="usp-bento" className="mx-auto max-w-7xl px-6 py-16">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold tracking-wider text-indigo-600 uppercase">
            Built for 2026 Indian GST Compliance
          </p>
          <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Why a Governed AI Firm Beats Chatbot Wrappers &amp; Tally Plugins
          </h2>
        </div>

        <div className="mt-8 grid gap-5 md:grid-cols-3">
          {/* Anchor 2-col Card */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs md:col-span-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">
              <ShieldAlert className="h-3.5 w-3.5" />
              Catches the #1 2026 GST Trap
            </div>
            <h3 className="mt-4 text-lg font-bold text-slate-900">
              2B Match != Claimable ITC: IMS-Safe Section 17(5) Interception
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Under IMS, ignoring a bill until the 14th triggers Deemed
              Acceptance straight into GSTR-3B. Worse, rejecting a valid Section
              17(5) bill in IMS falsely signals a vendor mismatch. Our firm
              inspects every exact GSTR-2B match for blocked credits (Diwali
              catering, personal car repair), pauses it for CA sign-off, and
              routes it cleanly to <strong>Table 4(B)(1) Reversals</strong>.
            </p>
          </div>

          {/* Metric Proof Card */}
          <div className="rounded-2xl border border-slate-900 bg-slate-900 p-6 text-white shadow-xs">
            <p className="text-xs font-semibold tracking-wider text-indigo-300 uppercase">
              20-Invoice Benchmark
            </p>
            <p className="mt-3 font-mono text-3xl font-bold">
              8 hrs → &lt;1 sec
            </p>
            <p className="mt-1 text-xs text-slate-300">
              ₹7,500 manual CA cost vs. &lt; ₹2 AI compute cost
            </p>
            <div className="mt-5 space-y-2 border-t border-slate-800 pt-4 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-400">Bucket Accuracy</span>
                <span className="font-mono font-semibold text-emerald-400">
                  100.0%
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Sec 17(5) Recall</span>
                <span className="font-mono font-semibold text-emerald-400">
                  100.0%
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Hard-Cap Violations</span>
                <span className="font-mono font-semibold text-emerald-400">
                  0 / 20
                </span>
              </div>
            </div>
          </div>

          {/* Card 3 */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <Bot className="h-6 w-6 text-indigo-600" />
            <h3 className="mt-3 text-base font-semibold text-slate-900">
              Anti-Drift Dual-Agent Audit
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              Agent 2 receives raw invoice JSON plus deterministic rules—never
              prose summaries. Any unverified quote or disagreement freezes the
              bill for CA review.
            </p>
          </div>

          {/* Card 4 */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <Mail className="h-6 w-6 text-indigo-600" />
            <h3 className="mt-3 text-base font-semibold text-slate-900">
              Consolidated Supplier Chasing
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              Instead of 50 noisy red rows, missing GSTR-1 bills are grouped by
              vendor GSTIN ranked by ₹ at risk into a ready-to-copy follow-up
              email.
            </p>
          </div>

          {/* Card 5 */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <History className="h-6 w-6 text-indigo-600" />
            <h3 className="mt-3 text-base font-semibold text-slate-900">
              MCA Rule 11(g) 1-Click Rollback
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              Every CA decision and agent verdict writes an immutable snapshot to
              SQLite WAL. Any override can be reverted in one click with an
              append-only REVERTED log.
            </p>
          </div>
        </div>
      </section>

      {/* Outcome Comparison Table */}
      <section
        id="comparison"
        className="border-t border-slate-200 bg-white py-16"
      >
        <div className="mx-auto max-w-5xl px-6">
          <div className="text-center">
            <h2 className="text-2xl font-bold text-slate-900">
              How We Compare
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Built as an autonomous monthly close desk, not a passive ledger or
              hallucinating PDF chat.
            </p>
          </div>

          <div className="mt-8 overflow-x-auto rounded-2xl border border-slate-200">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold tracking-wider text-slate-600 uppercase">
                <tr>
                  <th className="px-5 py-3.5">Compliance Capability</th>
                  <th className="bg-indigo-50/70 px-5 py-3.5 text-indigo-900">
                    Homingo AI Firm
                  </th>
                  <th className="px-5 py-3.5">Tally + OCR Plugins</th>
                  <th className="px-5 py-3.5">Naive LLM Chatbot</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {COMPARISON_ROWS.map((row) => (
                  <tr key={row.feature}>
                    <td className="px-5 py-3.5 text-xs font-medium text-slate-800">
                      {row.feature}
                    </td>
                    <td className="bg-indigo-50/30 px-5 py-3.5">
                      <Check className="h-4 w-4 text-emerald-600" />
                    </td>
                    <td className="px-5 py-3.5">
                      {row.tally ? (
                        <Check className="h-4 w-4 text-slate-500" />
                      ) : (
                        <Minus className="h-4 w-4 text-slate-300" />
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      <Minus className="h-4 w-4 text-slate-300" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Final CTA Footer */}
      <section className="bg-slate-950 py-14 text-white">
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-6 px-6 text-center md:flex-row md:text-left">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-400">
              <Sparkles className="h-3.5 w-3.5" />
              Ready to Inspect the Live 20-Invoice Close?
            </div>
            <h2 className="mt-1 text-2xl font-bold">
              Step into the Monthly Close Desk
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              100% synthetic BharatCraft Components Pvt Ltd dataset · Integer
              paise precision · Safe offline &amp; live FastAPI modes.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onEnterDesk(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-5 py-3 text-xs font-semibold text-slate-200 transition hover:bg-slate-800"
            >
              <Layers className="h-4 w-4 text-indigo-400" />
              Launch with Guided Tour
            </button>
            <button
              type="button"
              onClick={() => onEnterDesk(false)}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-xs font-semibold text-white shadow-lg transition hover:bg-indigo-500"
            >
              <CheckCircle2 className="h-4 w-4" />
              Open Close Desk
            </button>
          </div>
        </div>
      </section>
    </div>
  )
}
