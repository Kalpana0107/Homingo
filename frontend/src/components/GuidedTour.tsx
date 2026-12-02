import {
  ChevronLeft,
  ChevronRight,
  Compass,
  Sparkles,
  X,
} from 'lucide-react'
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

const POPOVER_WIDTH = 360
const POPOVER_ESTIMATED_HEIGHT = 270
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

  // Switch tab and wait briefly for target DOM node to mount, then scroll + measure
  useEffect(() => {
    if (!isOpen || !currentStep) {
      setTargetRect(null)
      return
    }

    onTabChange(currentStep.tab)

    let attempts = 0
    let rafId = 0
    let timerId = 0

    const locateAndScroll = () => {
      const el = document.querySelector(currentStep.selector)
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' })
        // Re-measure after smooth scroll settles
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

  // Keep spotlight synced on resize / scroll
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

  // Keyboard navigation: Escape to close, Left/Right arrows to step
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

  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800
  const cardWidth = Math.min(POPOVER_WIDTH, vw - VIEWPORT_MARGIN * 2)

  let popoverTop = Math.max(VIEWPORT_MARGIN, (vh - POPOVER_ESTIMATED_HEIGHT) / 2)
  let popoverLeft = Math.max(VIEWPORT_MARGIN, (vw - cardWidth) / 2)

  if (targetRect) {
    const canPlaceRight =
      targetRect.left < 120 &&
      targetRect.left + targetRect.width + cardWidth + 32 <= vw

    if (canPlaceRight) {
      popoverLeft = targetRect.left + targetRect.width + 18
      popoverTop = Math.min(
        Math.max(VIEWPORT_MARGIN, targetRect.top),
        vh - POPOVER_ESTIMATED_HEIGHT - VIEWPORT_MARGIN,
      )
    } else {
      const spaceBelow = vh - (targetRect.top + targetRect.height)
      const spaceAbove = targetRect.top

      if (spaceBelow >= POPOVER_ESTIMATED_HEIGHT + 20) {
        popoverTop = targetRect.top + targetRect.height + 14
      } else if (spaceAbove >= POPOVER_ESTIMATED_HEIGHT + 20) {
        popoverTop = Math.max(
          VIEWPORT_MARGIN,
          targetRect.top - POPOVER_ESTIMATED_HEIGHT - 14,
        )
      } else {
        // Target fills viewport vertically: anchor cleanly near bottom-right
        popoverTop = Math.max(
          VIEWPORT_MARGIN,
          vh - POPOVER_ESTIMATED_HEIGHT - VIEWPORT_MARGIN,
        )
      }

      popoverLeft = Math.min(
        Math.max(VIEWPORT_MARGIN, targetRect.left),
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
      {/* Clickable backdrop when target rect is unavailable */}
      {!targetRect && (
        <div
          onClick={onClose}
          className="fixed inset-0 bg-black/90 transition-opacity"
        />
      )}

      {/* Blackout Backdrop with White-Framed Spotlight Cutout */}
      {targetRect && (
        <>
          <div
            onClick={onClose}
            className="fixed inset-0 bg-transparent"
            aria-hidden="true"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none fixed rounded-xl transition-all duration-300 ease-out"
            style={{
              top: `${Math.max(4, targetRect.top - 6)}px`,
              left: `${Math.max(4, targetRect.left - 6)}px`,
              width: `${targetRect.width + 12}px`,
              height: `${targetRect.height + 12}px`,
              boxShadow: '0 0 0 3px #ffffff, 0 0 0 9999px rgba(0, 0, 0, 0.88)',
            }}
          />
        </>
      )}

      {/* Popover Guide Card */}
      <div
        style={{
          top: `${popoverTop}px`,
          left: `${popoverLeft}px`,
          width: `${cardWidth}px`,
        }}
        className="fixed z-50 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl transition-all duration-300 ease-out"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
            <Compass className="h-3 w-3" />
            {currentStep.badge}
          </span>
          <div className="flex items-center gap-2">
            <span className="font-mono text-[11px] font-medium text-slate-500">
              {stepIndex + 1} / {steps.length}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close guide"
              className="rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <h3
          id="guided-tour-title"
          className="mt-3 text-base font-semibold text-slate-900"
        >
          {currentStep.title}
        </h3>
        <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
          {currentStep.description}
        </p>

        {currentStep.highlights.length > 0 && (
          <ul className="mt-3 space-y-1.5 rounded-lg border border-slate-100 bg-slate-50 p-3 text-xs text-slate-700">
            {currentStep.highlights.map((item) => (
              <li key={item} className="flex items-start gap-2">
                <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-600" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        )}

        {/* Step Progress Dots */}
        <div className="mt-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            {steps.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => onStepChange(idx)}
                className={`h-1.5 rounded-full transition-all ${
                  idx === stepIndex
                    ? 'w-5 bg-indigo-600'
                    : 'w-1.5 bg-slate-200 hover:bg-slate-300'
                }`}
                title={`Jump to step ${idx + 1}`}
              />
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            {!isFirst && (
              <button
                type="button"
                onClick={() => onStepChange(stepIndex - 1)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Back
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-700"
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
              className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white shadow-xs transition hover:bg-slate-800"
            >
              {isLast ? 'Finish' : 'Next'}
              {!isLast && <ChevronRight className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>

        <p className="mt-2.5 text-[10px] text-slate-400">
          Tip: Use ← / → arrow keys to navigate or Esc to dismiss.
        </p>
      </div>
    </div>
  )
}

