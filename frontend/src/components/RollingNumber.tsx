interface RollingNumberProps {
  value: number
  format?: (value: number) => string
  className?: string
}

const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'] as const

export function RollingNumber({
  value,
  format = (n) => String(n),
  className = '',
}: RollingNumberProps) {
  const formatted = format(value)
  const chars = Array.from(formatted).map((char, idx) => {
    const remainingDigits = formatted.slice(idx + 1).replace(/\D/g, '').length
    return {
      char,
      key: /^[0-9]$/.test(char)
        ? `digit-${remainingDigits}`
        : `sep-${idx}-${char}`,
    }
  })

  return (
    <span aria-label={formatted} className={`inline-flex items-baseline tabular-nums ${className}`}>
      <span aria-hidden="true" className="inline-flex items-baseline overflow-hidden">
        {chars.map(({ char, key }) =>
          /^[0-9]$/.test(char) ? (
            <span
              key={key}
              className="relative inline-block h-[1.15em] w-[0.62em] overflow-hidden align-baseline"
            >
              <span
                style={{ transform: `translateY(-${Number(char) * 10}%)` }}
                className="rolling-digit-strip flex flex-col leading-[1.15em]"
              >
                {DIGITS.map((d) => (
                  <span key={d} className="block h-[1.15em] text-center">
                    {d}
                  </span>
                ))}
              </span>
            </span>
          ) : (
            <span key={key} className="inline-block">
              {char}
            </span>
          ),
        )}
      </span>
    </span>
  )
}
