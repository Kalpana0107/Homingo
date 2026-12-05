import { type CSSProperties, type PointerEvent, useId, useRef } from 'react'

interface WordmarkRevealProps {
  text?: string
  className?: string
  style?: CSSProperties
}

const CODE_BANDS = [
  { y: 12, color: '#047857', spans: [[0, 140], [160, 120], [310, 190]] },
  { y: 34, color: '#10B981', spans: [[20, 190], [240, 130], [390, 110]] },
  { y: 56, color: '#B45309', spans: [[0, 110], [135, 175], [340, 160]] },
  { y: 78, color: '#1D4ED8', spans: [[40, 150], [215, 190], [425, 80]] },
] as const

export function WordmarkReveal({
  text = 'HOMINGO',
  className = '',
  style,
}: WordmarkRevealProps) {
  const id = useId()
  const pointsRef = useRef<DOMPoint[]>([])
  const trailRef = useRef<SVGPolylineElement>(null)
  const tipRef = useRef<SVGCircleElement>(null)

  const handleMove = (event: PointerEvent<SVGSVGElement>) => {
    if (
      event.pointerType === 'touch' ||
      !window.matchMedia(
        '(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)',
      ).matches
    ) {
      return
    }
    const matrix = event.currentTarget.getScreenCTM()
    if (!matrix) return
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(
      matrix.inverse(),
    )
    const prev = pointsRef.current.at(-1)
    if (prev) {
      const dist = Math.hypot(point.x - prev.x, point.y - prev.y)
      if (dist < 7) return
      if (dist > 70) pointsRef.current = []
    }
    pointsRef.current.push(point)
    if (pointsRef.current.length > 6) pointsRef.current.shift()
    trailRef.current?.setAttribute(
      'points',
      pointsRef.current.map((p) => `${p.x},${p.y}`).join(' '),
    )
    tipRef.current?.setAttribute('cx', String(point.x))
    tipRef.current?.setAttribute('cy', String(point.y))
    event.currentTarget.setAttribute('data-revealing', 'true')
  }

  const handleLeave = (event: PointerEvent<SVGSVGElement>) => {
    pointsRef.current = []
    event.currentTarget.removeAttribute('data-revealing')
  }

  const width = 520
  const height = 104

  return (
    <svg
      viewBox={`-10 0 ${width} ${height}`}
      role="img"
      aria-label={text}
      style={style}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      onPointerCancel={handleLeave}
      className={`q-wordmark w-full select-none ${className}`}
    >
      <defs>
        <clipPath id={`${id}-clip`}>
          <use href={`#${id}-text`} />
        </clipPath>
        <filter
          id={`${id}-blur`}
          filterUnits="userSpaceOnUse"
          x="-10"
          y="0"
          width={width}
          height={height}
        >
          <feGaussianBlur stdDeviation={7} />
        </filter>
        <mask
          id={`${id}-trail`}
          maskUnits="userSpaceOnUse"
          x="-10"
          y="0"
          width={width}
          height={height}
        >
          <g filter={`url(#${id}-blur)`}>
            <polyline
              ref={trailRef}
              fill="none"
              stroke="white"
              strokeWidth={32}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle ref={tipRef} fill="white" r={28} />
          </g>
        </mask>
      </defs>

      <text
        id={`${id}-text`}
        x="0"
        y={84}
        fontSize={96}
        fontWeight={800}
        letterSpacing="-0.04em"
        textLength={width - 20}
        lengthAdjust="spacingAndGlyphs"
        className="fill-[#111827]/10 dark:fill-white/10"
      >
        {text}
      </text>

      <g
        aria-hidden="true"
        clipPath={`url(#${id}-clip)`}
        className="q-wordmark-reveal"
      >
        <g mask={`url(#${id}-trail)`}>
          <rect
            x="-10"
            width={width}
            height={height}
            className="fill-[#111827] dark:fill-slate-900"
          />
          {CODE_BANDS.map((band) => (
            <g key={band.y} fill={band.color}>
              {band.spans.map(([x, w], idx) => (
                <rect key={idx} x={x} y={band.y} width={w} height={11} rx="2" />
              ))}
            </g>
          ))}
        </g>
      </g>
    </svg>
  )
}
