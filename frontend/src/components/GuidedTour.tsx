import { Check, ChevronLeft, ChevronRight, Compass, X } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'

export type TourTab = 'intake' | 'ca_queue' | 'dossier'

export interface TourStep {
  id: string
  tab: TourTab
  selector: string
  badge: string
  title: string
  description: string
  highlights: string[]
}

interface GuidedTourProps {
  steps: TourStep[]
  isOpen: boolean
  stepIndex: number
  onStepChange: (nextIndex: number) => void
  onTabChange: (tab: TourTab) => void
  onClose: () => void
}

interface SpotlightRect {
  top: number
  left: number
  width: number
  height: number
}

const POPOVER_WIDTH = 368
const POPOVER_ESTIMATED_HEIGHT = 276
const VIEWPORT_MARGIN = 16

export function GuidedTour({
  steps,
  isOpen,
  stepIndex,
  onStepChange,
  onTabChange,
  onClose,
}: GuidedTourProps) {
  const [targetRect, setTargetRect] = useState<SpotlightRect | null>(null)

  const currentStep = steps[stepIndex]

  const measureTarget = useCallback(() => {
    if (!isOpen || !currentStep) return false
    const el = document.querySelector(currentStep.selector)
    if (!el) return false

    const rect = el.getBoundingClientRect()
    if (rect.width === 0 && rect.height === 0) return false

    setTargetRect({
      top: rect.top,
      left: rect.left,
      width: rect.width,
      height: rect.height,
    })
    return true
  }, [isOpen, currentStep])

  useEffect(() => {
    if (!isOpen || !currentStep) {
      return
    }

    onTabChange(currentStep.tab)

    let attempts = 0
    let rafId = 0
    let timerId = 0

    const locateAndScroll = () => {
      const el = document.querySelector(currentStep.selector)
      if (el) {
        el.scrollIntoView({
          behavior: 'smooth',
          block: 'center',
          inline: 'nearest',
        })
        timerId = window.setTimeout(() => {
          measureTarget()
        }, 220)
        measureTarget()
        return
      }
      attempts += 1
      if (attempts < 20) {
        rafId = window.requestAnimationFrame(locateAndScroll)
      } else {
        setTargetRect(null)
      }
    }

    rafId = window.requestAnimationFrame(locateAndScroll)

    return () => {
      window.cancelAnimationFrame(rafId)
      window.clearTimeout(timerId)
    }
  }, [isOpen, currentStep, onTabChange, measureTarget])

  useEffect(() => {
    if (!isOpen) return
    const handleSync = () => {
      measureTarget()
    }
    window.addEventListener('resize', handleSync)
    window.addEventListener('scroll', handleSync, true)
    return () => {
      window.removeEventListener('resize', handleSync)
      window.removeEventListener('scroll', handleSync, true)
    }
  }, [isOpen, measureTarget])

  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
      } else if (e.key === 'ArrowRight') {
        e.preventDefault()
        if (stepIndex < steps.length - 1) {
          onStepChange(stepIndex + 1)
        } else {
          onClose()
        }
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        if (stepIndex > 0) {
          onStepChange(stepIndex - 1)
        }
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, stepIndex, steps.length, onStepChange, onClose])

  if (!isOpen || !currentStep) return null

  const activeTargetRect = targetRect
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800
  const cardWidth = Math.min(POPOVER_WIDTH, vw - VIEWPORT_MARGIN * 2)

  let popoverTop = Math.max(VIEWPORT_MARGIN, (vh - POPOVER_ESTIMATED_HEIGHT) / 2)
  let popoverLeft = Math.max(VIEWPORT_MARGIN, (vw - cardWidth) / 2)

  if (activeTargetRect) {
    const canPlaceRight =
      activeTargetRect.left < 120 &&
      activeTargetRect.left + activeTargetRect.width + cardWidth + 32 <= vw

    if (canPlaceRight) {
      popoverLeft = activeTargetRect.left + activeTargetRect.width + 18
      popoverTop = Math.min(
        Math.max(VIEWPORT_MARGIN, activeTargetRect.top),
        vh - POPOVER_ESTIMATED_HEIGHT - VIEWPORT_MARGIN,
      )
    } else {
      const spaceBelow = vh - (activeTargetRect.top + activeTargetRect.height)
      const spaceAbove = activeTargetRect.top

      if (spaceBelow >= POPOVER_ESTIMATED_HEIGHT + 20) {
        popoverTop = activeTargetRect.top + activeTargetRect.height + 14
      } else if (spaceAbove >= POPOVER_ESTIMATED_HEIGHT + 20) {
        popoverTop = Math.max(
          VIEWPORT_MARGIN,
          activeTargetRect.top - POPOVER_ESTIMATED_HEIGHT - 14,
        )
      } else {
        popoverTop = Math.max(
          VIEWPORT_MARGIN,
          vh - POPOVER_ESTIMATED_HEIGHT - VIEWPORT_MARGIN,
        )
      }

      popoverLeft = Math.min(
        Math.max(VIEWPORT_MARGIN, activeTargetRect.left),
        vw - cardWidth - VIEWPORT_MARGIN,
      )
    }
  }

  const isFirst = stepIndex === 0
  const isLast = stepIndex === steps.length - 1

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="guided-tour-title"
      aria-live="polite"
      className="fixed inset-0 z-50"
    >
      {!activeTargetRect && (
        <div
          onClick={onClose}
          className="fixed inset-0 bg-[#0B1219]/85 transition-opacity"
        />
      )}

      {activeTargetRect && (
        <>
          <div
            onClick={onClose}
            className="fixed inset-0 bg-transparent"
            aria-hidden="true"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none fixed rounded-xl transition-all duration-200 ease-out"
            style={{
              top: `${Math.max(4, activeTargetRect.top - 6)}px`,
              left: `${Math.max(4, activeTargetRect.left - 6)}px`,
              width: `${activeTargetRect.width + 12}px`,
              height: `${activeTargetRect.height + 12}px`,
              boxShadow:
                '0 0 0 2px #10B981, 0 0 0 9999px rgba(11, 18, 25, 0.84)',
            }}
          />
        </>
      )}

      {/* Popover Guide Card */}
      <div
        key={currentStep.id}
        style={{
          top: `${popoverTop}px`,
          left: `${popoverLeft}px`,
          width: `${cardWidth}px`,
        }}
        className="animate-panel-enter fixed z-50 rounded-xl border border-[#DDD9CE] bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-[#101822]"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-semibold text-[#065F46] dark:border-emerald-800/80 dark:bg-emerald-950/70 dark:text-emerald-300">
            <Compass className="h-3 w-3" />
            {currentStep.badge}
          </span>
          <div className="flex items-center gap-2">
            <span className="font-mono text-[11px] font-semibold text-[#4B5563] tabular-nums dark:text-slate-300">
              {stepIndex + 1} / {steps.length}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close guide"
              className="btn-press rounded-md p-1 text-[#4B5563] hover:bg-[#EFECE4] hover:text-[#111827] dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <h3
          id="guided-tour-title"
          className="mt-3 text-base font-bold text-[#111827] dark:text-white"
        >
          {currentStep.title}
        </h3>
        <p className="mt-1.5 text-xs leading-relaxed text-[#4B5563] dark:text-slate-300">
          {currentStep.description}
        </p>

        {currentStep.highlights.length > 0 && (
          <ul className="mt-3 space-y-1.5 rounded-xl border border-[#DDD9CE] bg-[#F7F5F0] p-3 text-xs text-[#111827] dark:border-slate-800 dark:bg-[#0B1219] dark:text-slate-200">
            {currentStep.highlights.map((item) => (
              <li key={item} className="flex items-start gap-2">
                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#047857] dark:text-emerald-400" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        )}

        {/* Step Progress Dots */}
        <div className="mt-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            {steps.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                aria-label={`Jump to step ${idx + 1}: ${s.title}`}
                onClick={() => onStepChange(idx)}
                className={`h-1.5 rounded-full transition-all duration-150 ${
                  idx === stepIndex
                    ? 'w-5 bg-[#047857] dark:bg-emerald-400'
                    : 'w-1.5 bg-[#D6D1C4] hover:bg-[#9CA3AF] dark:bg-slate-700 dark:hover:bg-slate-500'
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            {!isFirst && (
              <button
                type="button"
                onClick={() => onStepChange(stepIndex - 1)}
                className="btn-press inline-flex items-center gap-1 rounded-lg border border-[#D6D1C4] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#111827] hover:bg-[#EFECE4] dark:border-slate-700 dark:bg-[#141F2D] dark:text-slate-200 dark:hover:bg-[#1C2A3B]"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Back
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="btn-press rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#4B5563] hover:bg-[#EFECE4] hover:text-[#111827] dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              Skip
            </button>
            <button
              type="button"
              onClick={() => {
                if (isLast) {
                  onClose()
                } else {
                  onStepChange(stepIndex + 1)
                }
              }}
              className="btn-press inline-flex items-center gap-1 rounded-lg bg-[#047857] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#065F46] dark:hover:bg-[#059669]"
            >
              {isLast ? 'Finish' : 'Next'}
              {!isLast && <ChevronRight className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>

        <p className="mt-2.5 text-[11px] text-[#4B5563] dark:text-slate-400">
          Tip: Use Left / Right arrow keys to step or Esc to close.
        </p>
      </div>
    </div>
  )
}
