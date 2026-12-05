import { type CSSProperties, type PointerEvent, useRef } from 'react'

interface SplitBrandMarkProps {
  className?: string
  style?: CSSProperties
}

export function SplitBrandMark({ className = '', style }: SplitBrandMarkProps) {
  const upperRef = useRef<SVGGElement>(null)
  const lowerRef = useRef<SVGGElement>(null)

  const applyShift = (n: number) => {
    upperRef.current?.style.setProperty('--q-shift', `${n}px`)
    lowerRef.current?.style.setProperty('--q-shift', `${-n}px`)
  }

  const handleMove = (event: PointerEvent<SVGSVGElement>) => {
    if (
      event.pointerType === 'touch' ||
      !window.matchMedia(
        '(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)',
      ).matches
    ) {
      return
    }
    const rect = event.currentTarget.getBoundingClientRect()
    const normalized = Math.max(
      -1,
      Math.min(1, ((event.clientX - rect.left) / rect.width) * 2 - 1),
    )
    applyShift(normalized * 2.2)
  }

  return (
    <svg
      viewBox="0 0 36 36"
      role="img"
      aria-label="Homingo GST Firm"
      style={style}
      onPointerMove={handleMove}
      onPointerLeave={() => applyShift(0)}
      onPointerCancel={() => applyShift(0)}
      className={`q-split h-9 w-9 rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] p-1 text-[#047857] dark:border-emerald-500/30 dark:bg-[#101B26] dark:text-emerald-400 ${className}`}
    >
      <rect width="36" height="36" fill="transparent" />
      <g ref={lowerRef} className="q-split-layer">
        <rect
          x="7"
          y="9"
          width="18"
          height="21"
          rx="3"
          fill="currentColor"
          fillOpacity="0.18"
          stroke="currentColor"
          strokeWidth="1.5"
        />
      </g>
      <g ref={upperRef} className="q-split-layer">
        <rect
          x="11"
          y="6"
          width="18"
          height="21"
          rx="3"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
        />
        <path
          d="M15 13h10M15 17h6M15.5 21.5l2 2 4.5-4.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  )
}
