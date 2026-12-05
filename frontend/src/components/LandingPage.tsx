import {
  ArrowRight,
  Bot,
  Check,
  CheckCircle2,
  Compass,
  Database,
  FlaskConical,
  Globe,
  History,
  Layers,
  Lock,
  Mail,
  Minus,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Terminal,
  Workflow,
} from 'lucide-react'
import { type KeyboardEvent, useState } from 'react'
import { PipelineWorkflow } from './PipelineWorkflow'
import { SplitBrandMark } from './SplitBrandMark'
import { ThemeToggle } from './ThemeToggle'
import { WordmarkReveal } from './WordmarkReveal'

interface LandingPageProps {
  theme: 'light' | 'dark'
  onToggleTheme: () => void
  onEnterDesk: (startTour: boolean) => void
}

interface SandboxCase {
  id: string
  tabLabel: string
  invoiceNumber: string
  vendor: string
  gstin: string
  amount: string
  deterministicLine: string
  diagnoserLine: string
  auditorLine: string
  finalVerdict: string
  verdictTone: 'amber' | 'rose' | 'cobalt'
}

const SANDBOX_CASES: SandboxCase[] = [
  {
    id: 'INV-16',
    tabLabel: 'INV-16 · Sec 17(5) Trap',
    invoiceNumber: 'DH/2026/044',
    vendor: 'Saffron Spice Hospitality LLP',
    gstin: '27AABFS7788N1Z9',
    amount: '₹12,600.00',
    deterministicLine: 'EXACT_MATCH against G2B-16 (tax variance ₹0.00)',
    diagnoserLine:
      'Quote: "Team Diwali dinner and festive catering buffet" -> Sec 17(5)(b) Blocked -> Table 4(B)(1)',
    auditorLine:
      'AGREE · Quote verified verbatim against raw line_description',
    finalVerdict: 'PAUSED -> PENDING_CA_REVIEW (IMS Safe: Do NOT auto-claim)',
    verdictTone: 'amber',
  },
  {
    id: 'INV-20',
    tabLabel: 'INV-20 · ₹88,500 Cap',
    invoiceNumber: 'BM/2026/901',
    vendor: 'Bharat Heavy Machining Systems Ltd',
    gstin: '29AAACB9911U1ZU',
    amount: '₹88,500.00',
    deterministicLine:
      'EXACT_MATCH + OVER_SINGLE_INVOICE_CAP (> ₹50,000.00 policy limit)',
    diagnoserLine:
      'CNC spindle assembly & coolant chiller -> Suggests ESCALATE_TO_CA',
    auditorLine: 'AGREE · Hard cap enforced in pure Python (0 LLM override)',
    finalVerdict: 'PAUSED -> PENDING_CA_REVIEW (0 / 20 hard-cap violations)',
    verdictTone: 'rose',
  },
  {
    id: 'INV-11',
    tabLabel: 'INV-11 · Fuzzy Typo',
    invoiceNumber: 'SI-2026-042',
    vendor: 'Shree Industrial Supplies Pvt Ltd',
    gstin: '27AABCS3344N1Z3',
    amount: '₹11,800.00',
    deterministicLine: 'MISSING_IN_2B ("SI-2026-042" vs G2B-11 "042")',
    diagnoserLine:
      'PROBABLE_FUZZY_MATCH -> Linked G2B-11 (same GSTIN + exact ₹11,800.00)',
    auditorLine: 'AGREE · Fuzzy matches never auto-approve silently',
    finalVerdict: 'PAUSED -> PENDING_CA_REVIEW (Human CA sign-off required)',
    verdictTone: 'cobalt',
  },
  {
    id: 'INV-18/19',
    tabLabel: 'INV-18/19 · Apex Chase',
    invoiceNumber: 'AF/2026/088 + 094',
    vendor: 'Apex Fasteners Pvt Ltd',
    gstin: '27AADCA5555K1ZG',
    amount: '₹7,200.00 ITC at risk',
    deterministicLine: 'MISSING_IN_2B (2 invoices consolidated by vendor GSTIN)',
    diagnoserLine:
      'SUPPLIER_LATE_FILING -> Drafted 1 consolidated GSTR-1 chase email',
    auditorLine: 'AGREE · Ranked #1 by rupees at risk in GSTR-3B Dossier',
    finalVerdict: 'KEEP_PENDING + 1-Click Copy Supplier Chase Email',
    verdictTone: 'amber',
  },
]

const COMPARISON_ROWS = [
  {
    feature: 'Integer-paise deterministic tax & cap math (zero floats)',
    homingo: true,
    tally: true,
    tallyNote: 'Supported',
    chatbotNote: 'Float hallucination risk',
  },
  {
    feature: 'Intercepts Sec 17(5) blocked ITC on exact GSTR-2B matches',
    homingo: true,
    tally: false,
    tallyNote: 'No 17(5) guard',
    chatbotNote: 'Unreliable prompt guess',
  },
  {
    feature: '2026 IMS-safe routing (Table 4(A)(5) vs Table 4(B)(1))',
    homingo: true,
    tally: false,
    tallyNote: 'Manual tagging',
    chatbotNote: 'No Table 4 schema',
  },
  {
    feature: 'Independent Auditor agent verifying verbatim raw quotes',
    homingo: true,
    tally: false,
    tallyNote: 'No AI audit layer',
    chatbotNote: 'Single-pass unverified',
  },
  {
    feature: 'Consolidated per-vendor GSTR-1 chase emails ranked by ₹ at risk',
    homingo: true,
    tally: false,
    tallyNote: 'Manual export',
    chatbotNote: 'No batch grouping',
  },
  {
    feature: 'Append-only SQLite audit trail with 1-click snapshot rollback',
    homingo: true,
    tally: false,
    tallyNote: 'Overwrite edits',
    chatbotNote: 'Ephemeral chat state',
  },
]

const USEFUL_PARTNERS = [
  {
    name: 'SurgeLabs',
    role: 'Hackathon Engine · Edition 01',
    icon: ShieldCheck,
    shortFit: 'Autonomous GST close with CA auditability.',
    fit: 'Track A2 (Agents) showcase delivering verifiable automated accounting with human-in-the-loop auditability.',
  },
  {
    name: 'Bitsbee Ops',
    role: 'AI Orchestration Partner',
    icon: Smartphone,
    shortFit: 'Mobile one-tap approvals with revert history.',
    fit: 'Mirrors our CA Partner Queue pattern: mobile one-tap approval cards with reversible action history.',
  },
  {
    name: 'n8n',
    role: 'Automation Partner · Live',
    icon: Workflow,
    shortFit: 'Exportable workflow JSON & webhook trigger.',
    fit: 'Downloadable monthly close workflow JSON + live Webhook dispatch from Tab 3 Supplier Chase.',
  },
  {
    name: 'Keploy',
    role: 'Testing Partner · API Suite',
    icon: FlaskConical,
    shortFit: 'API regression mocks for close & revert.',
    fit: 'Generates API regression mocks from FastAPI close, CA review, and SQLite revert HTTP traffic.',
  },
  {
    name: 'Olostep',
    role: 'Web Data Partner · CBIC',
    icon: Globe,
    shortFit: 'Live CBIC Sec 17(5) & HSN circular grounding.',
    fit: 'Live web search & crawl grounding for CBIC Section 17(5) circulars and HSN rate verification.',
  },
  {
    name: 'Crustdata',
    role: 'Agent Data Partner · B2B',
    icon: Database,
    shortFit: 'B2B supplier enrichment & vendor risk context.',
    fit: 'Company & counterparty enrichment API augmenting vendor onboarding alongside 6-month risk history.',
  },
]

export function LandingPage({
  theme,
  onToggleTheme,
  onEnterDesk,
}: LandingPageProps) {
  const [selectedCaseId, setSelectedCaseId] = useState<string>(
    SANDBOX_CASES[0].id,
  )
  const [activePartnerIdx, setActivePartnerIdx] = useState<number>(0)
  const activeCase =
    SANDBOX_CASES.find((c) => c.id === selectedCaseId) ?? SANDBOX_CASES[0]

  function handleTraceKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const currentIdx = SANDBOX_CASES.findIndex((c) => c.id === selectedCaseId)
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      event.preventDefault()
      const next = SANDBOX_CASES[(currentIdx + 1) % SANDBOX_CASES.length]
      setSelectedCaseId(next.id)
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      event.preventDefault()
      const prev =
        SANDBOX_CASES[
          (currentIdx - 1 + SANDBOX_CASES.length) % SANDBOX_CASES.length
        ]
      setSelectedCaseId(prev.id)
    }
  }

  return (
    <div className="min-h-screen bg-[#F7F5F0] text-[#111827] dark:bg-[#0B1219] dark:text-slate-100">
      {/* Sticky Header */}
      <header className="sticky top-0 z-30 border-b border-[#DDD9CE] bg-[#F7F5F0]/95 backdrop-blur-md dark:border-slate-800 dark:bg-[#0B1219]/95">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-3.5">
          <div className="flex items-center gap-3">
            <SplitBrandMark />
            <div>
              <p className="text-sm font-bold tracking-tight text-[#111827] dark:text-white">
                Homingo GST Firm
              </p>
              <p className="font-mono text-[11px] text-[#4B5563] dark:text-slate-400">
                CA Close Desk
              </p>
            </div>
          </div>

          <nav
            aria-label="Primary sections"
            className="hidden items-center gap-7 text-xs font-semibold text-[#4B5563] dark:text-slate-300 md:flex"
          >
            <a
              href="#pipeline"
              className="transition-colors duration-150 hover:text-[#111827] dark:hover:text-white"
            >
              Pipeline
            </a>
            <a
              href="#ims-routing"
              className="transition-colors duration-150 hover:text-[#111827] dark:hover:text-white"
            >
              IMS &amp; Benchmark
            </a>
            <a
              href="#comparison"
              className="transition-colors duration-150 hover:text-[#111827] dark:hover:text-white"
            >
              Comparison
            </a>
            <a
              href="#partners"
              className="transition-colors duration-150 hover:text-[#111827] dark:hover:text-white"
            >
              Partners
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <ThemeToggle theme={theme} onToggle={onToggleTheme} />

            <button
              type="button"
              onClick={() => onEnterDesk(true)}
              className="btn-press hidden items-center gap-1.5 rounded-lg border border-[#D6D1C4] bg-white px-3.5 py-2 text-xs font-semibold text-[#111827] hover:bg-[#EFECE4] dark:border-slate-700 dark:bg-[#121D29] dark:text-slate-200 dark:hover:border-slate-500 dark:hover:bg-[#192736] sm:inline-flex"
            >
              <Compass className="h-3.5 w-3.5 text-[#047857] dark:text-emerald-400" />
              Take Guided Tour
            </button>

            <button
              type="button"
              onClick={() => onEnterDesk(false)}
              className="btn-press inline-flex items-center gap-1.5 rounded-lg bg-[#047857] px-4 py-2 text-xs font-semibold text-white hover:bg-[#065F46] dark:bg-[#047857] dark:hover:bg-[#059669]"
            >
              Open Close Desk
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section — Fills First Viewport Cleanly */}
      <section className="relative border-b border-[#DDD9CE] bg-[#F7F5F0] pt-14 pb-20 dark:border-slate-800 dark:bg-[#0B1219] lg:flex lg:min-h-[calc(100svh-64px)] lg:items-center lg:py-16">
        <div className="mx-auto grid w-full max-w-7xl grid-cols-1 items-center gap-12 px-6 lg:grid-cols-12">
          {/* Left Column: 5-Second Category Thesis & Actions */}
          <div className="space-y-6 lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-1 text-xs font-semibold text-[#065F46] dark:border-emerald-500/35 dark:bg-emerald-500/10 dark:text-emerald-300">
              <span className="h-2 w-2 rounded-full bg-[#047857] dark:bg-emerald-400" />
              Live Demo Batch · BharatCraft Components Pvt Ltd (20 bills)
            </div>

            <h1 className="text-4xl font-extrabold tracking-[-0.03em] text-[#111827] dark:text-white sm:text-5xl lg:leading-[1.08]">
              Audited Monthly GST Close for Indian SMBs.
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-[#4B5563] dark:text-slate-300">
              Catch Section 17(5) traps, missing GSTR-2B credits, and policy cap
              breaches before filing—with every exception paused for CA Partner
              sign-off.
            </p>

            <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center">
              <button
                type="button"
                onClick={() => onEnterDesk(false)}
                className="btn-press inline-flex items-center justify-center gap-2 rounded-lg bg-[#047857] px-6 py-3.5 text-sm font-semibold text-white hover:bg-[#065F46] dark:hover:bg-[#059669]"
              >
                Open Close Desk
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onEnterDesk(true)}
                className="btn-press inline-flex items-center justify-center gap-2 rounded-lg border border-[#D6D1C4] bg-white px-6 py-3.5 text-sm font-semibold text-[#111827] hover:bg-[#EFECE4] dark:border-slate-700 dark:bg-[#121D29] dark:text-slate-200 dark:hover:border-slate-500 dark:hover:bg-[#192736]"
              >
                <Compass className="h-4 w-4 text-[#047857] dark:text-emerald-400" />
                Start Guided Tour
              </button>
            </div>

            {/* Proximal Trust Invariants */}
            <div className="flex flex-wrap items-center gap-2.5 pt-2 text-xs text-[#111827] dark:text-slate-300">
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#DDD9CE] bg-white px-3 py-1.5 font-medium dark:border-slate-800 dark:bg-[#111A24]">
                <Lock className="h-3.5 w-3.5 text-[#047857] dark:text-emerald-400" />
                Integer-Paise Math
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#DDD9CE] bg-white px-3 py-1.5 font-medium tabular-nums dark:border-slate-800 dark:bg-[#111A24]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#047857] dark:text-emerald-400" />
                0 / 20 Hard-Cap Violations
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#DDD9CE] bg-white px-3 py-1.5 font-medium dark:border-slate-800 dark:bg-[#111A24]">
                <RotateCcw className="h-3.5 w-3.5 text-[#B45309] dark:text-amber-400" />
                1-Click SQLite Rollback
              </span>
            </div>
          </div>

          {/* Right Column: Interactive Live Pipeline Trace */}
          <div className="lg:col-span-6">
            <div
              tabIndex={0}
              aria-label="Live audit trace console. Use arrow keys to switch between sample exception invoices."
              onKeyDown={handleTraceKeyDown}
              className="rounded-xl border border-[#DDD9CE] bg-white p-5 focus:border-[#047857] focus:outline-none dark:border-slate-800 dark:bg-[#101822] dark:focus:border-emerald-500"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DDD9CE] pb-3.5 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <Terminal className="h-4 w-4 text-[#047857] dark:text-emerald-400" />
                  <span className="font-mono text-xs font-semibold text-[#111827] dark:text-slate-200">
                    27AABCB1234F1Z5 · Live Audit Trace
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="hidden items-center gap-1 font-mono text-[10px] text-[#4B5563] dark:text-slate-400 sm:inline-flex">
                    <kbd className="rounded border border-[#D6D1C4] bg-[#F7F5F0] px-1 py-0.5 font-semibold text-[#111827] dark:border-slate-700 dark:bg-[#0B1219] dark:text-slate-300">
                      ↑↓
                    </kbd>
                    switch
                  </span>
                  <span className="rounded-md border border-[#A7F3D0] bg-[#ECFDF5] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#065F46] dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
                    4 Real Exceptions
                  </span>
                </div>
              </div>

              {/* Scenario Switcher (Balanced 2x2 Grid) */}
              <div
                role="tablist"
                aria-label="Sample invoice trace cases"
                className="mt-3.5 grid grid-cols-1 gap-1.5 sm:grid-cols-2"
              >
                {SANDBOX_CASES.map((item) => {
                  const isActive = item.id === activeCase.id
                  return (
                    <button
                      key={item.id}
                      role="tab"
                      aria-selected={isActive}
                      type="button"
                      onClick={() => setSelectedCaseId(item.id)}
                      className={`btn-press truncate rounded-lg px-2.5 py-1.5 text-left font-mono text-[11px] font-semibold ${
                        isActive
                          ? 'bg-[#047857] text-white'
                          : 'border border-[#DDD9CE] bg-[#F7F5F0] text-[#4B5563] hover:text-[#111827] dark:border-slate-800 dark:bg-[#0B1219] dark:text-slate-300 dark:hover:border-slate-700 dark:hover:text-white'
                      }`}
                    >
                      {item.tabLabel}
                    </button>
                  )
                })}
              </div>

              {/* Trace Output */}
              <div
                key={activeCase.id}
                role="tabpanel"
                className="animate-trace-reveal mt-4 space-y-3 rounded-xl border border-[#DDD9CE] bg-[#F7F5F0] p-4 font-mono text-xs dark:border-slate-800 dark:bg-[#0B1219]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DDD9CE] pb-2.5 dark:border-slate-800">
                  <div>
                    <p className="font-sans text-sm font-bold text-[#111827] dark:text-white">
                      {activeCase.vendor}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#4B5563] dark:text-slate-400">
                      {activeCase.gstin} · Bill {activeCase.invoiceNumber}
                    </p>
                  </div>
                  <span className="tabular-nums text-sm font-bold text-[#047857] dark:text-emerald-300">
                    {activeCase.amount}
                  </span>
                </div>

                <div>
                  <p className="text-[11px] font-semibold text-[#4B5563] dark:text-slate-400">
                    1. Deterministic Python Engine
                  </p>
                  <p className="mt-0.5 text-[#111827] dark:text-slate-200">
                    {activeCase.deterministicLine}
                  </p>
                </div>

                <div>
                  <p className="text-[11px] font-semibold text-[#4B5563] dark:text-slate-400">
                    2. Agent 1 · Exception Diagnoser
                  </p>
                  <p className="mt-0.5 text-[#1E40AF] dark:text-sky-300">
                    {activeCase.diagnoserLine}
                  </p>
                </div>

                <div>
                  <p className="text-[11px] font-semibold text-[#4B5563] dark:text-slate-400">
                    3. Agent 2 · Independent Auditor
                  </p>
                  <p className="mt-0.5 text-[#065F46] dark:text-emerald-300">
                    {activeCase.auditorLine}
                  </p>
                </div>

                <div
                  className={`rounded-lg border px-3 py-2 text-[11px] font-semibold ${
                    activeCase.verdictTone === 'rose'
                      ? 'border-[#FECDD3] bg-[#FFF1F2] text-[#9F1239] dark:border-rose-500/40 dark:bg-rose-500/10 dark:text-rose-200'
                      : activeCase.verdictTone === 'cobalt'
                        ? 'border-[#BFDBFE] bg-[#EFF6FF] text-[#1E40AF] dark:border-sky-500/40 dark:bg-sky-500/10 dark:text-sky-200'
                        : 'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E] dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200'
                  }`}
                >
                  {activeCase.finalVerdict}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Close Workflow Studio (Querencia-inspired connected nodes) */}
      <PipelineWorkflow onOpenDesk={() => onEnterDesk(false)} />

      {/* Section 17(5) IMS Routing Diagram + 20-Invoice Benchmark Proof */}
      <section id="ims-routing" className="mx-auto max-w-7xl px-6 py-16">
        <div className="max-w-2xl">
          <h2 className="text-2xl font-bold tracking-[-0.02em] text-[#111827] dark:text-white sm:text-3xl">
            Built for 2026 Indian GST &amp; IMS Compliance
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#4B5563] dark:text-slate-300">
            Matching GSTR-2B never guarantees claimable Input Tax Credit. Every
            exact match is still inspected for Section 17(5) blocks and policy
            caps before GSTR-3B Table 4 routing.
          </p>
        </div>

        <div className="mt-8 grid gap-5 lg:grid-cols-12">
          {/* Anchor Architectural Diagram Card */}
          <div className="rounded-xl border border-[#DDD9CE] bg-white p-6 dark:border-slate-800 dark:bg-[#101822] lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#FDE68A] bg-[#FFFBEB] px-3 py-1 text-xs font-semibold text-[#92400E] dark:border-amber-800/80 dark:bg-amber-950/70 dark:text-amber-300">
                <ShieldAlert className="h-3.5 w-3.5" />
                2B Match != Claimable ITC
              </div>
              <span className="font-mono text-xs text-[#4B5563] dark:text-slate-400">
                GSTR-3B Table 4 Routing
              </span>
            </div>

            <h3 className="mt-4 text-lg font-bold text-[#111827] dark:text-white">
              IMS-Safe Section 17(5) Interception
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-[#4B5563] dark:text-slate-300">
              Under IMS, leaving a bill unactioned triggers Deemed Acceptance,
              while rejecting a valid vendor bill creates a false mismatch.
              Homingo isolates Section 17(5) items (such as Diwali catering or
              personal vehicle repairs) into CA review and routes them cleanly
              to Table 4(B)(1) Reversals.
            </p>

            {/* Clean Architectural Routing Matrix */}
            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              <div className="rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] p-3.5 dark:border-emerald-800/80 dark:bg-emerald-950/50">
                <p className="font-mono text-[11px] font-semibold text-[#065F46] dark:text-emerald-300">
                  Table 4(A)(5) · ACCEPT
                </p>
                <p className="mt-1 text-xs font-semibold text-[#111827] dark:text-white">
                  Claimable Business ITC
                </p>
                <p className="mt-1 text-[11px] text-[#065F46] dark:text-emerald-200">
                  Exact 2B match, Mod-36 valid, within ₹50k cap, zero 17(5)
                  block.
                </p>
              </div>
              <div className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-3.5 dark:border-amber-800/80 dark:bg-amber-950/50">
                <p className="font-mono text-[11px] font-semibold text-[#92400E] dark:text-amber-300">
                  Table 4(B)(1) · CA SIGN-OFF
                </p>
                <p className="mt-1 text-xs font-semibold text-[#111827] dark:text-white">
                  Ineligible Sec 17(5) Reversal
                </p>
                <p className="mt-1 text-[11px] text-[#92400E] dark:text-amber-200">
                  Valid 2B bill paused for CA review; never silently claimed.
                </p>
              </div>
              <div className="rounded-lg border border-[#FECDD3] bg-[#FFF1F2] p-3.5 dark:border-rose-800/80 dark:bg-rose-950/50">
                <p className="font-mono text-[11px] font-semibold text-[#9F1239] dark:text-rose-300">
                  HELD · KEEP_PENDING
                </p>
                <p className="mt-1 text-xs font-semibold text-[#111827] dark:text-white">
                  At-Risk Unmatched ITC
                </p>
                <p className="mt-1 text-[11px] text-[#9F1239] dark:text-rose-200">
                  Grouped by supplier GSTIN into one consolidated chase email.
                </p>
              </div>
            </div>
          </div>

          {/* 20-Invoice Benchmark Card */}
          <div className="flex flex-col justify-between rounded-xl border border-[#DDD9CE] bg-[#EFECE4] p-6 text-[#111827] dark:border-slate-800 dark:bg-[#101822] dark:text-white lg:col-span-4">
            <div>
              <p className="font-mono text-xs font-semibold text-[#047857] dark:text-emerald-400">
                20-Invoice Eval Benchmark
              </p>
              <p className="mt-2 font-mono text-3xl font-bold tabular-nums">
                8 hrs → &lt; 1 sec
              </p>
              <p className="mt-1 text-xs text-[#4B5563] tabular-nums dark:text-slate-300">
                ₹7,500.00 manual CA baseline vs. deterministic + audited AI
                close
              </p>
            </div>

            <dl className="mt-6 space-y-2.5 border-t border-[#D6D1C4] pt-4 text-xs tabular-nums dark:border-slate-800">
              <div className="flex items-center justify-between">
                <dt className="text-[#4B5563] dark:text-slate-300">
                  Bucket Accuracy
                </dt>
                <dd className="font-mono font-bold text-[#047857] dark:text-emerald-400">
                  100.0% (20 / 20)
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-[#4B5563] dark:text-slate-300">
                  Fuzzy &amp; Sec 17(5) Recall
                </dt>
                <dd className="font-mono font-bold text-[#047857] dark:text-emerald-400">
                  100.0% (5 / 5)
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-[#4B5563] dark:text-slate-300">
                  CA Escalation Precision
                </dt>
                <dd className="font-mono font-bold text-[#047857] dark:text-emerald-400">
                  100.0% (10 / 10)
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-[#4B5563] dark:text-slate-300">
                  Hard-Cap Violations
                </dt>
                <dd className="font-mono font-bold text-[#047857] dark:text-emerald-400">
                  0 / 20
                </dd>
              </div>
            </dl>
          </div>
        </div>

        {/* 3 Numbered Operational Pillars (Editorial Hairline Strip) */}
        <div className="mt-8 grid divide-y divide-[#DDD9CE] border-y border-[#DDD9CE] dark:divide-slate-800 dark:border-slate-800 md:grid-cols-3 md:divide-x md:divide-y-0">
          <div className="py-6 md:pr-6">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-bold text-[#047857] tabular-nums dark:text-emerald-400">
                01
              </span>
              <Bot className="h-4 w-4 text-[#047857] dark:text-emerald-400" />
            </div>
            <h3 className="mt-3 text-base font-bold text-[#111827] dark:text-white">
              Anti-Drift Dual-Agent Audit
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-[#4B5563] dark:text-slate-300">
              Agent 2 receives raw PurchaseInvoiceInput JSON alongside
              deterministic rule results—never prose summaries. Unverified
              quotes automatically escalate to the CA Partner Queue.
            </p>
          </div>

          <div className="py-6 md:px-6">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-bold text-[#047857] tabular-nums dark:text-emerald-400">
                02
              </span>
              <Mail className="h-4 w-4 text-[#047857] dark:text-emerald-400" />
            </div>
            <h3 className="mt-3 text-base font-bold text-[#111827] dark:text-white">
              Consolidated Supplier Chasing
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-[#4B5563] dark:text-slate-300">
              Missing GSTR-2B bills are grouped by supplier GSTIN and ranked by
              rupees at risk (such as Apex Fasteners across INV-18 and INV-19)
              into a single copy-ready follow-up email.
            </p>
          </div>

          <div className="py-6 md:pl-6">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-bold text-[#047857] tabular-nums dark:text-emerald-400">
                03
              </span>
              <History className="h-4 w-4 text-[#047857] dark:text-emerald-400" />
            </div>
            <h3 className="mt-3 text-base font-bold text-[#111827] dark:text-white">
              Append-Only Log &amp; 1-Click Revert
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-[#4B5563] dark:text-slate-300">
              Every rule check, agent verdict, and CA sign-off writes before and
              after JSON snapshots to SQLite WAL. Reverting restores the prior
              state and appends a REVERTED record.
            </p>
          </div>
        </div>
      </section>

      {/* Capability Comparison Matrix */}
      <section
        id="comparison"
        className="border-t border-[#DDD9CE] bg-white py-16 dark:border-slate-800 dark:bg-[#101822]"
      >
        <div className="mx-auto max-w-5xl px-6">
          <div>
            <h2 className="text-2xl font-bold tracking-[-0.02em] text-[#111827] dark:text-white">
              How Homingo Compares
            </h2>
            <p className="mt-1 text-sm text-[#4B5563] dark:text-slate-300">
              Designed as an auditable monthly close workbench rather than a
              passive accounting register or unverified PDF chat.
            </p>
          </div>

          <div className="mt-7 overflow-x-auto rounded-xl border border-[#DDD9CE] dark:border-slate-800">
            <table className="min-w-full divide-y divide-[#DDD9CE] text-left text-sm dark:divide-slate-800">
              <thead className="bg-[#EFECE4] text-xs font-semibold text-[#111827] dark:bg-[#141F2D] dark:text-slate-200">
                <tr>
                  <th className="px-5 py-3.5">Compliance Capability</th>
                  <th className="bg-[#ECFDF5] px-5 py-3.5 text-[#065F46] dark:bg-emerald-950/60 dark:text-emerald-300">
                    Homingo AI Firm
                  </th>
                  <th className="px-5 py-3.5 text-[#4B5563] dark:text-slate-300">
                    Tally + OCR Plugins
                  </th>
                  <th className="px-5 py-3.5 text-[#4B5563] dark:text-slate-300">
                    Naive LLM Chatbot
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE4] bg-white dark:divide-slate-800/80 dark:bg-[#0B1219]">
                {COMPARISON_ROWS.map((row) => (
                  <tr
                    key={row.feature}
                    className="transition-colors duration-150 hover:bg-[#F7F5F0] dark:hover:bg-[#141F2D]"
                  >
                    <td className="px-5 py-3.5 text-xs font-medium text-[#111827] dark:text-slate-200">
                      {row.feature}
                    </td>
                    <td className="bg-[#ECFDF5]/40 px-5 py-3.5 dark:bg-emerald-950/25">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#047857] dark:text-emerald-400">
                        <Check className="h-4 w-4" aria-hidden="true" />
                        Automated
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      {row.tally ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4B5563] dark:text-slate-300">
                          <Check className="h-4 w-4" aria-hidden="true" />
                          {row.tallyNote}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs text-[#6B7280] dark:text-slate-400">
                          <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                          {row.tallyNote}
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="inline-flex items-center gap-1.5 text-xs text-[#6B7280] dark:text-slate-400">
                        <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                        {row.chatbotNote}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Ecosystem & Useful Hackathon Partners (Tilted Spotlight + Stacked Deck) */}
      <section
        id="partners"
        className="border-t border-[#DDD9CE] bg-[#F7F5F0] bg-[linear-gradient(to_right,#DDD9CE66_1px,transparent_1px),linear-gradient(to_bottom,#DDD9CE66_1px,transparent_1px)] bg-[size:32px_32px] py-16 dark:border-slate-800 dark:bg-[#0B1219] dark:bg-[linear-gradient(to_right,#1E293B55_1px,transparent_1px),linear-gradient(to_bottom,#1E293B55_1px,transparent_1px)]"
      >
        <div className="mx-auto max-w-7xl px-6">
          <div className="grid items-start gap-10 lg:grid-cols-12">
            {/* Left Column: Header + Image 2/3 Style Spotlight Card */}
            <div className="space-y-6 lg:col-span-5">
              <div>
                <p className="font-mono text-xs font-semibold text-[#047857] dark:text-emerald-400">
                  — Track A2 Ecosystem
                </p>
                <h2 className="mt-2 text-2xl font-bold tracking-[-0.02em] text-[#111827] dark:text-white sm:text-3xl">
                  Homingo Hack Days · Useful Ecosystem Partners
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#4B5563] dark:text-slate-300">
                  Hover or select any card in the stack to inspect how each
                  partner integrates with our deterministic GST engine and
                  dual-agent close.
                </p>
              </div>

              {(() => {
                const activePartner =
                  USEFUL_PARTNERS[activePartnerIdx] ?? USEFUL_PARTNERS[0]
                const ActiveIcon = activePartner.icon
                const activeNum = String(activePartnerIdx + 1).padStart(2, '0')
                return (
                  <div className="rounded-2xl border border-[#DDD9CE] bg-white p-6 shadow-md transition-transform duration-200 -rotate-1 hover:rotate-0 dark:border-slate-800 dark:bg-[#101822]">
                    <div className="h-1 w-10 rounded-full bg-[#047857] dark:bg-emerald-400" />
                    <div className="mt-4 flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-semibold tracking-wide text-[#047857] dark:text-emerald-400">
                        — {activeNum}, PARTNER INTEGRATION
                      </span>
                      <ActiveIcon className="h-4 w-4 text-[#047857] dark:text-emerald-400" />
                    </div>
                    <h3 className="mt-3 text-2xl font-extrabold tracking-tight text-[#111827] dark:text-white">
                      {activePartner.name}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#4B5563] dark:text-slate-300">
                      {activePartner.fit}
                    </p>
                    <div className="mt-5">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-1 font-mono text-[11px] font-semibold text-[#065F46] dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#047857] dark:bg-emerald-400" />
                        {activePartner.role}
                      </span>
                    </div>
                  </div>
                )
              })()}
            </div>

            {/* Right Column: Image 4 Style Stacked Tilted Partner Deck */}
            <div className="pt-2 lg:col-span-7">
              {USEFUL_PARTNERS.map((partner, idx) => {
                const Icon = partner.icon
                const isSelected = activePartnerIdx === idx
                const indexLabel = String(idx + 1).padStart(2, '0')
                const isEven = idx % 2 === 0
                return (
                  <button
                    key={partner.name}
                    type="button"
                    onMouseEnter={() => setActivePartnerIdx(idx)}
                    onFocus={() => setActivePartnerIdx(idx)}
                    onClick={() => setActivePartnerIdx(idx)}
                    className={`relative flex w-full items-center justify-between gap-4 overflow-hidden rounded-xl border px-5 py-4 text-left transition-all duration-200 hover:z-30 hover:rotate-0 hover:-translate-y-1 hover:shadow-md focus:z-30 focus:rotate-0 focus:outline-none ${
                      idx > 0 ? '-mt-2' : ''
                    } ${
                      isSelected
                        ? 'z-20 rotate-0 border-[#047857] shadow-md ring-2 ring-[#047857]/20 dark:border-emerald-400 dark:ring-emerald-400/20'
                        : isEven
                          ? '-rotate-[0.65deg] border-[#C9C2B4] shadow-sm dark:border-slate-700'
                          : 'rotate-[0.65deg] border-[#C9C2B4] shadow-sm dark:border-slate-700'
                    } ${
                      isEven
                        ? 'bg-[#FFFFFF] dark:bg-[#101822]'
                        : 'bg-[#EAE4DA] dark:bg-[#162130]'
                    }`}
                  >
                    <div className="flex items-center gap-4">
                      <span
                        aria-hidden="true"
                        className={`font-mono text-2xl font-black tracking-tighter tabular-nums sm:text-3xl ${
                          isSelected
                            ? 'text-[#047857] dark:text-emerald-400'
                            : 'text-[#111827]/20 dark:text-white/20'
                        }`}
                      >
                        {indexLabel}
                      </span>
                      <div className="flex items-center gap-2.5">
                        <Icon
                          className={`h-4 w-4 shrink-0 ${
                            isSelected
                              ? 'text-[#047857] dark:text-emerald-400'
                              : 'text-[#4B5563] dark:text-slate-400'
                          }`}
                        />
                        <div>
                          <p className="text-sm font-bold text-[#111827] dark:text-white sm:text-base">
                            {partner.name}
                          </p>
                          <p className="mt-0.5 text-xs text-[#4B5563] dark:text-slate-300">
                            {partner.shortFit}
                          </p>
                        </div>
                      </div>
                    </div>

                    <span className="hidden shrink-0 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-1 font-mono text-[11px] font-semibold text-[#065F46] dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300 sm:inline-flex">
                      {partner.role}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Final CTA Anchor */}
      <footer className="border-t border-[#DDD9CE] bg-[#EFECE4] py-14 dark:border-slate-800 dark:bg-[#080E15]">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-6 md:flex-row md:items-center">
          <div>
            <h2 className="text-2xl font-bold tracking-[-0.02em] text-[#111827] dark:text-white">
              Inspect the 20-Invoice Monthly Close
            </h2>
            <p className="mt-1.5 text-xs text-[#4B5563] dark:text-slate-300">
              100% synthetic BharatCraft Components Pvt Ltd data · Integer
              paise precision · Live FastAPI &amp; Offline Mock modes.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onEnterDesk(true)}
              className="btn-press inline-flex items-center gap-2 rounded-lg border border-[#D6D1C4] bg-white px-5 py-3 text-xs font-semibold text-[#111827] hover:bg-[#F7F5F0] dark:border-slate-700 dark:bg-[#121D29] dark:text-slate-200 dark:hover:border-slate-500 dark:hover:bg-[#192736]"
            >
              <Layers className="h-4 w-4 text-[#047857] dark:text-emerald-400" />
              Launch with Guided Tour
            </button>
            <button
              type="button"
              onClick={() => onEnterDesk(false)}
              className="btn-press inline-flex items-center gap-2 rounded-lg bg-[#047857] px-5 py-3 text-xs font-semibold text-white hover:bg-[#065F46] dark:hover:bg-[#059669]"
            >
              <CheckCircle2 className="h-4 w-4" />
              Open Close Desk
            </button>
          </div>
        </div>
        <div className="mx-auto mt-10 max-w-7xl px-6">
          <WordmarkReveal text="HOMINGO" />
        </div>
      </footer>
    </div>
  )
}
