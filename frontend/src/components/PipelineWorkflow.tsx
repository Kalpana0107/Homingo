import {
  ArrowRight,
  Bot,
  CheckCircle2,
  Cpu,
  FileJson,
  GitBranch,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react'
import { type KeyboardEvent, useEffect, useState } from 'react'

interface PipelineWorkflowProps {
  onOpenDesk: () => void
  totalInvoices: number
  autoApprovedCount: number
  caReviewCount: number
  agent1Model: string
  agent2Model: string
}

interface StageTrace {
  inputContract: string
  execution: string
  outputState: string
  badge: string
  tone: 'emerald' | 'amber' | 'rose' | 'sky'
}

interface WorkflowScenario {
  id: string
  label: string
  invoiceTag: string
  vendor: string
  amount: string
  outcomeBranch: 'AUTO_APPROVED' | 'PAUSED_CA_REVIEW'
  stages: [StageTrace, StageTrace, StageTrace, StageTrace, StageTrace]
}

const STAGE_META = [
  {
    step: '01',
    title: 'Register Intake',
    subtitle: 'JSON / Photo',
    icon: FileJson,
  },
  {
    step: '02',
    title: 'Python Rules',
    subtitle: 'Integer Paise',
    icon: Cpu,
  },
  {
    step: '03',
    title: 'Diagnoser Agent',
    subtitle: 'Flat Schema',
    icon: Bot,
  },
  {
    step: '04',
    title: 'Auditor Agent',
    subtitle: 'Quote Check',
    icon: ShieldCheck,
  },
  {
    step: '05',
    title: 'CA Desk & GSTR-3B',
    subtitle: 'Audit + Revert',
    icon: GitBranch,
  },
] as const

const WORKFLOW_SCENARIOS: WorkflowScenario[] = [
  {
    id: 'INV-16',
    label: 'INV-16 · Sec 17(5) Trap',
    invoiceTag: 'DH/2026/044',
    vendor: 'Saffron Spice Hospitality LLP',
    amount: '₹12,600.00',
    outcomeBranch: 'PAUSED_CA_REVIEW',
    stages: [
      {
        inputContract: 'PurchaseInvoiceInput + GSTR2BEntryInput (integer paise)',
        execution:
          'Ingests HSN 996331 ("Team Diwali dinner and festive catering buffet") · Taxable ₹12,000.00 + ₹600.00 tax.',
        outputState: 'Status: INTAKE -> Passed verbatim to Rules Engine',
        badge: 'Normalized JSON',
        tone: 'sky',
      },
      {
        inputContract: '27AABFS7788N1Z9 · Intra-state CGST ₹300 + SGST ₹300',
        execution:
          'Mod-36 GSTIN valid, tax split valid, arithmetic exact, and exact match against G2B-16 within ₹1.00 tolerance.',
        outputState: 'EXACT_MATCH · hard_escalation_required = false',
        badge: 'Rules Passed',
        tone: 'emerald',
      },
      {
        inputContract: 'Raw PurchaseInvoiceInput + DeterministicRuleResult',
        execution:
          'Inspects line_description despite exact 2B match; flags Section 17(5)(b) food & catering restriction.',
        outputState: 'blocked_itc_sec_17_5 = true · IMS: ACCEPT -> Reverse Table 4(B)(1)',
        badge: 'Sec 17(5) Flagged',
        tone: 'amber',
      },
      {
        inputContract: 'Raw JSON + Rules + DiagnoserOutput (anti-drift handoff)',
        execution:
          'Verifies evidence quote verbatim against raw invoice text; confirms Table 4(B)(1) reversal protection.',
        outputState: 'verdict = AGREE · quote_verified = true -> Pause for CA',
        badge: 'Honesty Gate Triggered',
        tone: 'amber',
      },
      {
        inputContract: 'AuditLogEntry snapshot + CA Partner Queue card',
        execution:
          'Blocks silent Deemed Acceptance; CA Partner approves/overrides to Table 4(B)(1) Reversal with 1-click Revert safety.',
        outputState: 'PENDING_CA_REVIEW -> Table 4(B)(1) Reversal Ready',
        badge: 'Paused in CA Queue',
        tone: 'amber',
      },
    ],
  },
  {
    id: 'INV-20',
    label: 'INV-20 · ₹88,500 Cap',
    invoiceTag: 'BM/2026/901',
    vendor: 'Bharat Heavy Machining Systems Ltd',
    amount: '₹88,500.00',
    outcomeBranch: 'PAUSED_CA_REVIEW',
    stages: [
      {
        inputContract: 'PurchaseInvoiceInput · HSN 8458 · Inter-state IGST',
        execution:
          'Ingests CNC spindle assembly & coolant chiller unit · Taxable ₹75,000.00 + IGST ₹13,500.00.',
        outputState: 'Status: INTAKE -> Integer total_paise = 8,850,000',
        badge: 'Capital Goods',
        tone: 'sky',
      },
      {
        inputContract: 'PolicyConfig.single_invoice_cap_paise = 5,000,000 (₹50k)',
        execution:
          'Pure Python detects 8,850,000 > 5,000,000 paise limit and locks hard escalation before any LLM runs.',
        outputState: 'OVER_SINGLE_INVOICE_CAP · hard_escalation_required = true',
        badge: 'Hard Cap Enforced',
        tone: 'rose',
      },
      {
        inputContract: 'PurchaseInvoiceInput + OVER_SINGLE_INVOICE_CAP flag',
        execution:
          'Categorizes as Capital Equipment; respects deterministic cap and recommends ESCALATE_TO_CA.',
        outputState: 'root_cause = OVER_POLICY_CAP · suggested_ims = ESCALATE_TO_CA',
        badge: 'Escalated by Rule',
        tone: 'amber',
      },
      {
        inputContract: 'Raw JSON + Rules + DiagnoserOutput',
        execution:
          'Confirms capital equipment quote verbatim; deterministic tie-breaker prevents any LLM override of the ₹50k cap.',
        outputState: 'verdict = AGREE · cap enforced by deterministic Python',
        badge: 'Zero LLM Override',
        tone: 'rose',
      },
      {
        inputContract: 'CA Partner Queue + Policy Guardrails',
        execution:
          'Partner reviews capital asset invoice, enters mandatory audit note, and signs off with immutable snapshot.',
        outputState: 'PENDING_CA_REVIEW -> Protected by ₹50k Cap',
        badge: 'CA Sign-Off Required',
        tone: 'rose',
      },
    ],
  },
  {
    id: 'INV-18/19',
    label: 'INV-18/19 · Apex Chase',
    invoiceTag: 'AF/2026/088 + 094',
    vendor: 'Apex Fasteners Pvt Ltd',
    amount: '₹7,200.00 ITC at risk',
    outcomeBranch: 'PAUSED_CA_REVIEW',
    stages: [
      {
        inputContract: '2 PurchaseInvoiceInput rows for GSTIN 27AADCA5555K1ZG',
        execution:
          'Ingests AF/2026/088 (₹4,500.00 ITC) and AF/2026/094 (₹2,700.00 ITC) alongside 6-month supplier history.',
        outputState: '2 unmatched candidate bills queued for Rules',
        badge: 'Multi-Bill Batch',
        tone: 'sky',
      },
      {
        inputContract: 'GSTR-2B Register + supplier_history.json',
        execution:
          'Detects MISSING_IN_2B on both invoices and computes pure-Python Vendor Risk Score (HIGH risk band).',
        outputState: 'MISSING_IN_2B · tax_variance_paise = 720,000 (₹7,200.00)',
        badge: 'Vendor Risk: HIGH',
        tone: 'rose',
      },
      {
        inputContract: 'Missing bills grouped by supplier_gstin',
        execution:
          'Diagnoses SUPPLIER_LATE_FILING and consolidates both missing invoices into one GSTR-1 follow-up draft.',
        outputState: 'suggested_ims = KEEP_PENDING · Consolidated chase drafted',
        badge: 'Vendor Grouped',
        tone: 'amber',
      },
      {
        inputContract: 'Raw lines + 2B absence + DiagnoserOutput',
        execution:
          'Verifies both invoice numbers and ₹7,200.00 at-risk total; approves KEEP_PENDING to avoid wrongful claim.',
        outputState: 'verdict = AGREE · Ranked #1 by ₹ at risk',
        badge: 'Exposure Verified',
        tone: 'amber',
      },
      {
        inputContract: 'GSTR-3B Dossier + WhatsApp + n8n Export',
        execution:
          'Triggers 1-click WhatsApp wa.me reminder in Tab 2 and Copy Email / Copy n8n JSON dispatch in Tab 3.',
        outputState: 'At-Risk Held + Consolidated Chase Ready',
        badge: 'WhatsApp + n8n Ready',
        tone: 'amber',
      },
    ],
  },
  {
    id: 'INV-01',
    label: 'INV-01 · Clean Match',
    invoiceTag: 'RM/2026/101',
    vendor: 'Kalyani Precision Metals Pvt Ltd',
    amount: '₹11,800.00',
    outcomeBranch: 'AUTO_APPROVED',
    stages: [
      {
        inputContract: 'PurchaseInvoiceInput · HSN 7208 · Cold rolled steel',
        execution:
          'Ingests industrial raw material bill (₹10,000.00 taxable + ₹900.00 CGST + ₹900.00 SGST).',
        outputState: 'Status: INTAKE -> Valid schema',
        badge: 'Raw Material',
        tone: 'sky',
      },
      {
        inputContract: '27AAACK4321M1ZJ + G2B-01',
        execution:
          'Mod-36 checksum valid, intra-state CGST=SGST valid, arithmetic exact, matched G2B-01 within ₹0.00 variance.',
        outputState: 'EXACT_MATCH · rule_flags = []',
        badge: '100% Rule Pass',
        tone: 'emerald',
      },
      {
        inputContract: 'PurchaseInvoiceInput + EXACT_MATCH rule result',
        execution:
          'Confirms core manufacturing steel input with zero Section 17(5) restrictions.',
        outputState: 'root_cause = CLEAN · suggested_ims = ACCEPT',
        badge: 'Sec 17(5) Clear',
        tone: 'emerald',
      },
      {
        inputContract: 'Raw JSON + Rules + DiagnoserOutput',
        execution:
          'Verifies quote "Cold rolled steel sheets for industrial housings" verbatim; agrees with ACCEPT.',
        outputState: 'verdict = AGREE · needs_ca_review = false',
        badge: 'Straight-Through',
        tone: 'emerald',
      },
      {
        inputContract: 'GSTR-3B Table 4(A)(5) + SQLite Audit Log',
        execution:
          'Routes straight to Claimable Eligible ITC without interrupting the CA Partner Queue.',
        outputState: 'AUTO_APPROVED -> Table 4(A)(5) Claimable',
        badge: 'Auto-Approved',
        tone: 'emerald',
      },
    ],
  },
]

const TONE_BADGE: Record<StageTrace['tone'], string> = {
  emerald:
    'border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46] dark:border-emerald-800/80 dark:bg-emerald-950/70 dark:text-emerald-300',
  amber:
    'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E] dark:border-amber-800/80 dark:bg-amber-950/70 dark:text-amber-300',
  rose: 'border-[#FECDD3] bg-[#FFF1F2] text-[#9F1239] dark:border-rose-800/80 dark:bg-rose-950/70 dark:text-rose-300',
  sky: 'border-[#BFDBFE] bg-[#EFF6FF] text-[#1E40AF] dark:border-sky-800/80 dark:bg-sky-950/70 dark:text-sky-300',
}

export function PipelineWorkflow({
  onOpenDesk,
  totalInvoices,
  autoApprovedCount,
  caReviewCount,
  agent1Model,
  agent2Model,
}: PipelineWorkflowProps) {
  const [scenarioId, setScenarioId] = useState<string>(WORKFLOW_SCENARIOS[0].id)
  const [activeStageIdx, setActiveStageIdx] = useState<number>(3)
  const [isPlaying, setIsPlaying] = useState<boolean>(false)

  const scenario =
    WORKFLOW_SCENARIOS.find((item) => item.id === scenarioId) ??
    WORKFLOW_SCENARIOS[0]
  const activeStageMeta = STAGE_META[activeStageIdx]
  const activeTrace = scenario.stages[activeStageIdx]

  useEffect(() => {
    if (!isPlaying) return
    const timer = window.setInterval(() => {
      setActiveStageIdx((prev) => {
        if (prev >= STAGE_META.length - 1) {
          setIsPlaying(false)
          return prev
        }
        return prev + 1
      })
    }, 1500)
    return () => window.clearInterval(timer)
  }, [isPlaying])

  function handleSelectScenario(id: string) {
    setScenarioId(id)
    setActiveStageIdx(0)
    setIsPlaying(true)
  }

  function handleTogglePlay() {
    if (isPlaying) {
      setIsPlaying(false)
      return
    }
    if (activeStageIdx >= STAGE_META.length - 1) {
      setActiveStageIdx(0)
    }
    setIsPlaying(true)
  }

  function handleReset() {
    setIsPlaying(false)
    setActiveStageIdx(0)
  }

  function handleCanvasKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'ArrowRight') {
      event.preventDefault()
      setIsPlaying(false)
      setActiveStageIdx((prev) => Math.min(STAGE_META.length - 1, prev + 1))
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault()
      setIsPlaying(false)
      setActiveStageIdx((prev) => Math.max(0, prev - 1))
    } else if (event.key === ' ') {
      event.preventDefault()
      handleTogglePlay()
    } else if (event.key === 'r' || event.key === 'R') {
      event.preventDefault()
      handleReset()
    }
  }

  return (
    <section
      id="pipeline"
      className="scroll-mt-20 border-b border-zinc-200 bg-white py-12 dark:border-zinc-800 dark:bg-[#0B0B0D]"
    >
      <div className="mx-auto max-w-7xl px-6">
        {/* Section Header + Playback Controls */}
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div>
            <h2 className="text-2xl font-bold tracking-[-0.03em] text-zinc-950 dark:text-white">
              Interactive Close Workflow Studio
            </h2>
            <p className="mt-1 text-[13px] text-zinc-600 dark:text-zinc-300">
              Click any node or replay a real invoice trace through deterministic
              rules, dual audited agents, and CA branching.
            </p>
          </div>

          <div className="flex shrink-0 flex-nowrap items-center gap-2">
            <span className="hidden rounded-[2px] border border-zinc-200 bg-[#F7F7F5] px-2 py-1.5 font-mono text-[10px] font-semibold tabular-nums text-zinc-600 dark:border-zinc-800 dark:bg-[#141416] dark:text-zinc-300 sm:inline-flex">
              {autoApprovedCount} auto · {caReviewCount} CA · {totalInvoices} bills
            </span>
            <span className="hidden rounded-[2px] border border-zinc-200 bg-[#F7F7F5] px-2 py-1.5 font-mono text-[10px] text-zinc-500 dark:border-zinc-800 dark:bg-[#141416] dark:text-zinc-400 lg:inline-flex">
              A1 {agent1Model} · A2 {agent2Model}
            </span>
            <button
              type="button"
              onClick={handleTogglePlay}
              className="btn-press inline-flex items-center gap-1.5 rounded-[2px] bg-[#09090B] px-3 py-1.5 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
            >
              {isPlaying ? (
                <>
                  <Pause className="h-3.5 w-3.5" />
                  Pause Flow
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5 fill-current" />
                  Play Flow
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleReset}
              aria-label="Reset workflow to stage 1"
              title="Reset workflow to Stage 01 (R)"
              className="btn-press inline-flex items-center justify-center rounded-[2px] border border-zinc-300 bg-white p-1.5 text-zinc-700 hover:border-zinc-400 dark:border-zinc-700 dark:bg-[#141416] dark:text-zinc-300 dark:hover:border-zinc-500"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Interactive Graph Canvas */}
        <div
          tabIndex={0}
          aria-label="Interactive workflow stage console. Use left and right arrow keys to step stages, Space to play or pause, and R to reset."
          onKeyDown={handleCanvasKeyDown}
          className="mt-6 rounded-[4px] border border-zinc-200 bg-[#F4F4F2] bg-tech-grid p-4 focus:border-zinc-500 focus:outline-none dark:border-zinc-800 dark:bg-[#0F0F11] dark:focus:border-zinc-500"
        >
          {/* Scenario Selector Bar */}
          <div className="flex flex-col gap-3 border-b border-[#DDD9CE] pb-4 dark:border-slate-800 md:flex-row md:items-center md:justify-between">
            <div
              role="tablist"
              aria-label="Select invoice workflow trace"
              className="flex flex-wrap gap-1.5"
            >
              {WORKFLOW_SCENARIOS.map((item) => {
                const selected = item.id === scenario.id
                return (
                  <button
                    key={item.id}
                    role="tab"
                    aria-selected={selected}
                    type="button"
                    onClick={() => handleSelectScenario(item.id)}
                    className={`btn-press rounded-[2px] px-2.5 py-1.5 font-mono text-[11px] font-semibold ${
                      selected
                        ? 'bg-[#09090B] text-white dark:bg-zinc-100 dark:text-zinc-950'
                        : 'border border-zinc-300 bg-white text-zinc-600 hover:text-zinc-950 dark:border-zinc-700 dark:bg-[#101012] dark:text-zinc-300 dark:hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                )
              })}
            </div>

            <div className="flex items-center gap-2 font-mono text-xs tabular-nums">
              <span className="text-[#4B5563] dark:text-slate-400">
                {scenario.vendor} ({scenario.invoiceTag})
              </span>
              <span className="font-bold text-[#047857] dark:text-emerald-400">
                {scenario.amount}
              </span>
            </div>
          </div>

          {/* 5 Connected Workflow Nodes (Desktop SVG Connectors + Responsive Cards) */}
          <div className="mt-5 grid grid-cols-1 gap-3 lg:grid-cols-[1fr_auto_1fr_auto_1fr_auto_1fr_auto_1fr] lg:items-center lg:gap-0">
            {STAGE_META.map((node, idx) => {
              const Icon = node.icon
              const isActive = idx === activeStageIdx
              const isCompleted = idx < activeStageIdx
              const edgeActive = idx < activeStageIdx

              return (
                <div key={node.step} className="contents">
                  <button
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => {
                      setIsPlaying(false)
                      setActiveStageIdx(idx)
                    }}
                    className={`btn-press group relative flex flex-col rounded-[4px] border p-3 text-left transition-colors duration-150 ${
                      isActive
                        ? 'border-[#047857] bg-white ring-2 ring-[#047857]/25 dark:border-emerald-400 dark:bg-[#101822] dark:ring-emerald-400/25'
                        : isCompleted
                          ? 'border-[#A7F3D0] bg-white dark:border-emerald-800/80 dark:bg-[#101822]'
                          : 'border-[#DDD9CE] bg-white/80 hover:border-[#9CA3AF] dark:border-slate-800 dark:bg-[#101822]/80 dark:hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex h-6 min-w-6 items-center justify-center rounded-md px-1.5 font-mono text-[11px] font-bold ${
                          isActive || isCompleted
                            ? 'bg-[#047857] text-white'
                            : 'bg-[#EFECE4] text-[#4B5563] dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        {node.step}
                      </span>
                      <Icon
                        className={`h-4 w-4 ${
                          isActive || isCompleted
                            ? 'text-[#047857] dark:text-emerald-400'
                            : 'text-[#4B5563] dark:text-slate-400'
                        }`}
                      />
                    </div>
                    <p className="mt-2.5 text-xs font-bold text-[#111827] dark:text-white">
                      {node.title}
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-[#4B5563] dark:text-slate-400">
                      {node.subtitle}
                    </p>
                  </button>

                  {/* Intelligent SVG Port Connector between Nodes */}
                  {idx < STAGE_META.length - 1 && (
                    <div
                      aria-hidden="true"
                      className="hidden items-center justify-center px-1 lg:flex"
                    >
                      <svg
                        width="36"
                        height="20"
                        viewBox="0 0 36 20"
                        fill="none"
                        className="overflow-visible"
                      >
                        <circle
                          cx="3"
                          cy="10"
                          r="2.5"
                          className={
                            edgeActive
                              ? 'fill-[#047857] dark:fill-emerald-400'
                              : 'fill-[#C7C1B2] dark:fill-slate-700'
                          }
                        />
                        <path
                          d="M6 10 H30"
                          strokeWidth="2"
                          strokeLinecap="round"
                          className={
                            edgeActive
                              ? 'workflow-edge-active stroke-[#047857] dark:stroke-emerald-400'
                              : 'stroke-[#C7C1B2] dark:stroke-slate-700'
                          }
                        />
                        <path
                          d="M27 6.5 L31.5 10 L27 13.5"
                          strokeWidth="1.75"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className={
                            edgeActive
                              ? 'stroke-[#047857] dark:stroke-emerald-400'
                              : 'stroke-[#C7C1B2] dark:stroke-slate-700'
                          }
                        />
                      </svg>
                    </div>
                  )}
                </div>
              )
            })}
          </div>

          {/* Branching Outcome Fork Strip */}
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div
              className={`flex items-center justify-between rounded-[2px] border px-3.5 py-2.5 text-xs transition-colors duration-150 ${
                scenario.outcomeBranch === 'AUTO_APPROVED' &&
                activeStageIdx === 4
                  ? 'border-[#047857] bg-[#ECFDF5] text-[#065F46] dark:border-emerald-500 dark:bg-emerald-950/60 dark:text-emerald-200'
                  : 'border-[#DDD9CE] bg-white text-[#4B5563] dark:border-slate-800 dark:bg-[#101822] dark:text-slate-300'
              }`}
            >
              <span className="inline-flex items-center gap-2 font-semibold">
                <CheckCircle2 className="h-4 w-4 text-[#047857] dark:text-emerald-400" />
                Branch A · Straight-Through ({autoApprovedCount} / {totalInvoices}{' '}
                bills)
              </span>
              <span className="font-mono text-[11px] font-semibold">
                AUTO_APPROVED → Table 4(A)(5)
              </span>
            </div>

            <div
              className={`flex items-center justify-between rounded-[2px] border px-3.5 py-2.5 text-xs transition-colors duration-150 ${
                scenario.outcomeBranch === 'PAUSED_CA_REVIEW' &&
                activeStageIdx === 4
                  ? 'border-[#B45309] bg-[#FFFBEB] text-[#92400E] dark:border-amber-500 dark:bg-amber-950/60 dark:text-amber-200'
                  : 'border-[#DDD9CE] bg-white text-[#4B5563] dark:border-slate-800 dark:bg-[#101822] dark:text-slate-300'
              }`}
            >
              <span className="inline-flex items-center gap-2 font-semibold">
                <ShieldAlert className="h-4 w-4 text-[#B45309] dark:text-amber-400" />
                Branch B · Honesty Gate ({caReviewCount} / {totalInvoices}{' '}
                exceptions)
              </span>
              <span className="font-mono text-[11px] font-semibold">
                PENDING_CA_REVIEW → 1-Click Revert
              </span>
            </div>
          </div>

          {/* Active Stage Contract Inspector */}
          <div
            key={`${scenario.id}-${activeStageIdx}`}
            className="animate-trace-reveal mt-4 rounded-[4px] border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-[#101012]"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFECE4] pb-3 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <span className="rounded bg-[#047857] px-2 py-0.5 font-mono text-[11px] font-bold text-white">
                  Stage {activeStageMeta.step}
                </span>
                <span className="text-sm font-bold text-[#111827] dark:text-white">
                  {activeStageMeta.title}
                </span>
                <span
                  className={`rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold ${TONE_BADGE[activeTrace.tone]}`}
                >
                  {activeTrace.badge}
                </span>
              </div>

              <button
                type="button"
                onClick={onOpenDesk}
                className="btn-press inline-flex items-center gap-1.5 text-xs font-semibold text-[#047857] hover:text-[#065F46] dark:text-emerald-400 dark:hover:text-emerald-300"
              >
                Inspect in Live Close Desk
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="mt-3 grid gap-4 text-[13px] md:grid-cols-3">
              <div>
                <p className="font-semibold text-[#4B5563] dark:text-slate-400">
                  Input Contract
                </p>
                <p className="mt-1 font-mono text-[12px] text-[#111827] dark:text-slate-200">
                  {activeTrace.inputContract}
                </p>
              </div>
              <div>
                <p className="font-semibold text-[#4B5563] dark:text-slate-400">
                  Stage Execution
                </p>
                <p className="mt-1 leading-relaxed text-[#111827] dark:text-slate-200">
                  {activeTrace.execution}
                </p>
              </div>
              <div>
                <p className="font-semibold text-[#4B5563] dark:text-slate-400">
                  Output &amp; Audit State
                </p>
                <p className="mt-1 font-mono text-[12px] font-semibold text-[#047857] dark:text-emerald-300">
                  {activeTrace.outputState}
                </p>
              </div>
            </div>
          </div>

          {/* Subtle Keyboard Hint Bar tucked inside workflow canvas */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 px-1 font-mono text-[11px] text-[#6B7280] dark:text-slate-400">
            <span className="inline-flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1">
                <kbd className="rounded border border-[#D6D1C4] bg-white px-1 py-0.5 text-[10px] font-semibold text-[#111827] dark:border-slate-700 dark:bg-[#101822] dark:text-slate-200">
                  ←/→
                </kbd>
                step
              </span>
              <span className="inline-flex items-center gap-1">
                <kbd className="rounded border border-[#D6D1C4] bg-white px-1 py-0.5 text-[10px] font-semibold text-[#111827] dark:border-slate-700 dark:bg-[#101822] dark:text-slate-200">
                  Space
                </kbd>
                play
              </span>
              <span className="inline-flex items-center gap-1">
                <kbd className="rounded border border-[#D6D1C4] bg-white px-1 py-0.5 text-[10px] font-semibold text-[#111827] dark:border-slate-700 dark:bg-[#101822] dark:text-slate-200">
                  R
                </kbd>
                reset
              </span>
            </span>
            <span>Stage {activeStageMeta.step} of 05</span>
          </div>
        </div>
      </div>
    </section>
  )
}

