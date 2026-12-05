import { useId, useState } from 'react'
import { formatINR } from '../utils/formatters'

export interface BreakdownSlice {
  id: string
  label: string
  paise: number
  colorClass: string
  swatchHex: string
  description: string
}

interface ITCBreakdownProps {
  slices: readonly BreakdownSlice[]
  title?: string
}

export function ITCBreakdown({
  slices,
  title = 'GSTR-3B Table 4 ITC Proportion',
}: ITCBreakdownProps) {
  const uid = useId()
  const [pressedId, setPressedId] = useState<string | null>(null)
  const [hoverId, setHoverId] = useState<string | null>(null)
  const [focusId, setFocusId] = useState<string | null>(null)

  const data = slices.filter((item) => Number.isFinite(item.paise) && item.paise > 0)
  const totalPaise = data.reduce((sum, item) => sum + item.paise, 0)
  const activeId = hoverId ?? focusId ?? pressedId
  const selected = data.find((item) => item.id === activeId) ?? null

  if (data.length === 0 || totalPaise <= 0) {
    return null
  }

  return (
    <div
      aria-label={title}
      className="rounded-xl border border-[#DDD9CE] bg-white p-4 dark:border-slate-800 dark:bg-[#101822]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-bold text-[#111827] dark:text-white">
          {title}
        </p>
        <p className="font-mono text-xs text-[#4B5563] tabular-nums dark:text-slate-300">
          {selected
            ? `${selected.label}: ${formatINR(selected.paise)} (${Math.round((selected.paise / totalPaise) * 100)}%) — ${selected.description}`
            : `Total Processed ITC Pool: ${formatINR(totalPaise)}`}
        </p>
      </div>

      {/* Stacked Interactive Bar */}
      <div
        aria-hidden="true"
        onMouseLeave={() => setHoverId(null)}
        className="mt-3 flex h-3 w-full overflow-hidden rounded-full bg-[#EFECE4] dark:bg-slate-800"
      >
        {data.map((slice) => {
          const pct = (slice.paise / totalPaise) * 100
          const dimmed = selected !== null && selected.id !== slice.id
          return (
            <span
              key={slice.id}
              onMouseEnter={() => setHoverId(slice.id)}
              style={{
                width: `${pct}%`,
                backgroundColor: slice.swatchHex,
                opacity: dimmed ? 0.3 : 1,
              }}
              className="h-full transition-opacity duration-150 first:rounded-l-full last:rounded-r-full"
            />
          )
        })}
      </div>

      {/* Interactive Legend Chips */}
      <ul
        onMouseLeave={() => setHoverId(null)}
        className="mt-3 flex flex-wrap gap-2"
      >
        {data.map((slice) => {
          const isPressed = pressedId === slice.id
          const isActive = selected?.id === slice.id
          const dimmed = selected !== null && !isActive
          return (
            <li key={slice.id}>
              <button
                type="button"
                aria-pressed={isPressed}
                aria-describedby={`${uid}-${slice.id}`}
                onMouseEnter={() => setHoverId(slice.id)}
                onFocus={() => setFocusId(slice.id)}
                onBlur={() => setFocusId(null)}
                onClick={() =>
                  setPressedId((prev) => (prev === slice.id ? null : slice.id))
                }
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setPressedId(null)
                    setHoverId(null)
                    setFocusId(null)
                  }
                }}
                style={{ opacity: dimmed ? 0.55 : 1 }}
                className={`btn-press inline-flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs transition-all duration-150 ${
                  isPressed || isActive
                    ? 'border-[#111827] bg-[#F7F5F0] dark:border-slate-500 dark:bg-[#162130]'
                    : 'border-[#DDD9CE] bg-white hover:bg-[#F7F5F0] dark:border-slate-800 dark:bg-[#0B1219] dark:hover:bg-[#162130]'
                }`}
              >
                <span
                  aria-hidden="true"
                  style={{ backgroundColor: slice.swatchHex }}
                  className="h-2.5 w-2.5 rounded-full"
                />
                <span className="font-semibold text-[#111827] dark:text-slate-200">
                  {slice.label}
                </span>
                <span
                  className={`font-mono font-bold tabular-nums ${slice.colorClass}`}
                >
                  {formatINR(slice.paise)}
                </span>
              </button>
              <span id={`${uid}-${slice.id}`} className="sr-only">
                {slice.description}
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
