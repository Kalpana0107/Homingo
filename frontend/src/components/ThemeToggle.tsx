import { useId } from 'react'

interface ThemeToggleProps {
  theme: 'light' | 'dark'
  onToggle: () => void
  compact?: boolean
  className?: string
}

export function ThemeToggle({
  theme,
  onToggle,
  compact = false,
  className = '',
}: ThemeToggleProps) {
  const maskId = `${useId()}-crescent`

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
      aria-pressed={theme === 'dark'}
      className={`btn-press inline-flex items-center gap-1.5 rounded-lg border border-[#D6D1C4] bg-white px-3 py-2 text-xs font-semibold text-[#111827] hover:bg-[#EFECE4] dark:border-slate-700 dark:bg-[#141F2D] dark:text-slate-200 dark:hover:border-slate-500 dark:hover:bg-[#1C2A3B] ${className}`}
    >
      <svg
        className="q-theme-morph shrink-0 text-[#B45309] dark:text-amber-300"
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <defs>
          <mask
            id={maskId}
            maskUnits="userSpaceOnUse"
            x="0"
            y="0"
            width="24"
            height="24"
          >
            <rect width="24" height="24" fill="white" />
            <circle className="q-theme-cut" cx="25" cy="-1" r="8.5" fill="black" />
          </mask>
        </defs>
        <g>
          <circle
            className="q-theme-disc"
            cx="12"
            cy="12"
            r="5.3"
            fill="currentColor"
            mask={`url(#${maskId})`}
          />
          <g
            className="q-theme-rays"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
          >
            <path d="M12 1.8v2.3" transform="rotate(0 12 12)" />
            <path d="M12 1.8v2.3" transform="rotate(45 12 12)" />
            <path d="M12 1.8v2.3" transform="rotate(90 12 12)" />
            <path d="M12 1.8v2.3" transform="rotate(135 12 12)" />
            <path d="M12 1.8v2.3" transform="rotate(180 12 12)" />
            <path d="M12 1.8v2.3" transform="rotate(225 12 12)" />
            <path d="M12 1.8v2.3" transform="rotate(270 12 12)" />
            <path d="M12 1.8v2.3" transform="rotate(315 12 12)" />
          </g>
        </g>
      </svg>
      {!compact && (
        <span className="hidden sm:inline">
          {theme === 'dark' ? 'Light' : 'Dark'}
        </span>
      )}
    </button>
  )
}

