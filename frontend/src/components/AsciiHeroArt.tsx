import { useEffect, useRef, useState } from 'react'
import rawAsciiArt from '../assets/ascii-art.txt?raw'

const ASCII_ROWS = rawAsciiArt
  .replace(/\r\n/g, '\n')
  .split('\n')
  .filter((line) => line.length > 0)

const SRC_ROWS = ASCII_ROWS.length
const SRC_COLS = ASCII_ROWS.reduce((max, row) => Math.max(max, row.length), 0)

// 164x62 preserves the ~1.65:1 portrait proportions while keeping every glyph crisp as readable ASCII text.
const COLS = 164
const ROWS = 62
const RAMP = ' .:-=+*#%@'

const SAMPLED_IDX = new Uint8Array(ROWS * COLS)
for (let row = 0; row < ROWS; row += 1) {
  const sy = Math.min(SRC_ROWS - 1, Math.floor((row * SRC_ROWS) / ROWS))
  const line = ASCII_ROWS[sy] ?? ''
  for (let col = 0; col < COLS; col += 1) {
    const sx = Math.min(SRC_COLS - 1, Math.floor((col * SRC_COLS) / COLS))
    const idx = RAMP.indexOf(line[sx] ?? ' ')
    SAMPLED_IDX[row * COLS + col] = idx >= 0 ? idx : 0
  }
}

const radialMaskCache = new Map<number, Float32Array>()

function getRadialMask(fadeStart: number): Float32Array {
  const clampedStart = Math.max(0, Math.min(0.98, fadeStart))
  const cached = radialMaskCache.get(clampedStart)
  if (cached) return cached

  const mask = new Float32Array(ROWS * COLS)
  const span = Math.max(0.02, 1 - clampedStart)
  for (let row = 0; row < ROWS; row += 1) {
    const ny = (row + 0.5) / ROWS - 0.48
    for (let col = 0; col < COLS; col += 1) {
      const nx = (col + 0.5) / COLS - 0.5
      const dist = Math.hypot(nx / 0.5, ny / 0.5)
      mask[row * COLS + col] = Math.max(
        0,
        Math.min(1, 1 - Math.max(0, dist - clampedStart) / span),
      )
    }
  }

  radialMaskCache.set(clampedStart, mask)
  return mask
}

// Dark mode palette & curve (locked — do not alter).
const DARK_ALPHAS = [0, 0.06, 0.12, 0.2, 0.3, 0.42, 0.68, 0.85, 0.94, 1] as const

// Dedicated light-mode gamma/contrast curve (no dark inversion) + higher ink opacity.
const LIGHT_CHAR_CURVE = [0, 2, 3, 5, 6, 7, 8, 8, 9, 9] as const
const LIGHT_ALPHAS = [0, 0.42, 0.56, 0.68, 0.78, 0.86, 0.92, 0.96, 0.99, 1] as const

function readCssVars(el: HTMLElement, theme: 'light' | 'dark') {
  const styles = getComputedStyle(el)
  const ink =
    styles.getPropertyValue('--ascii-ink').trim() ||
    (theme === 'dark' ? '#f4f4f5' : '#141414')
  const rawAlpha = Number.parseFloat(styles.getPropertyValue('--ascii-alpha'))
  const alphaScale = Number.isFinite(rawAlpha) ? Math.max(0, rawAlpha) : 1
  const rawFade = Number.parseFloat(styles.getPropertyValue('--ascii-fade'))
  const fadeStart = Number.isFinite(rawFade)
    ? rawFade
    : theme === 'dark'
      ? 0.6
      : 0.78
  return { ink, alphaScale, fadeStart }
}

function buildGlyphAtlas(
  color: string,
  cellW: number,
  cellH: number,
  atlasCellW: number,
  atlasCellH: number,
): HTMLCanvasElement {
  const atlas = document.createElement('canvas')
  atlas.width = atlasCellW * RAMP.length
  atlas.height = atlasCellH
  const ctx = atlas.getContext('2d')
  if (!ctx) return atlas

  const fontPx = Math.max(6.5, cellH * 1.08)
  ctx.font = `600 ${fontPx.toFixed(1)}px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = color

  for (let i = 1; i < RAMP.length; i += 1) {
    ctx.fillText(RAMP[i], i * atlasCellW + atlasCellW * 0.5, atlasCellH * 0.5, cellW * 1.35)
  }

  return atlas
}

function renderBitmapFromAtlas(
  atlas: HTMLCanvasElement,
  widthPx: number,
  heightPx: number,
  atlasCellW: number,
  atlasCellH: number,
  theme: 'light' | 'dark',
  alphaScale: number,
  fadeStart: number,
  boostHover: boolean,
): HTMLCanvasElement {
  const out = document.createElement('canvas')
  out.width = widthPx
  out.height = heightPx
  const ctx = out.getContext('2d')
  if (!ctx) return out

  const cellW = widthPx / COLS
  const cellH = heightPx / ROWS
  const offsetX = (atlasCellW - cellW) * 0.5
  const offsetY = (atlasCellH - cellH) * 0.5
  const radialMask = getRadialMask(fadeStart)
  const alphas = theme === 'dark' ? DARK_ALPHAS : LIGHT_ALPHAS

  for (let row = 0; row < ROWS; row += 1) {
    const rowOffset = row * COLS
    const dy = row * cellH - offsetY
    for (let col = 0; col < COLS; col += 1) {
      const cellIdx = rowOffset + col
      const rawIdx = SAMPLED_IDX[cellIdx]
      if (rawIdx === 0) continue

      const mask = radialMask[cellIdx]
      if (mask <= 0.015) continue

      const mappedIdx = theme === 'light' ? LIGHT_CHAR_CURVE[rawIdx] : rawIdx
      const baseAlpha = boostHover
        ? Math.min(1, Math.max(alphas[mappedIdx], 0.42 + (mappedIdx / 9) * 0.58))
        : alphas[mappedIdx]
      const alpha = Math.min(1, baseAlpha * alphaScale * mask)
      if (alpha <= 0.015) continue

      const glyphIdx = boostHover
        ? Math.min(RAMP.length - 1, mappedIdx + (mappedIdx >= 3 && mappedIdx <= 7 ? 1 : 0))
        : mappedIdx

      ctx.globalAlpha = alpha
      ctx.drawImage(
        atlas,
        glyphIdx * atlasCellW,
        0,
        atlasCellW,
        atlasCellH,
        col * cellW - offsetX,
        dy,
        atlasCellW,
        atlasCellH,
      )
    }
  }

  ctx.globalAlpha = 1
  return out
}

function buildRadialLensMask(sizePx: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = sizePx
  canvas.height = sizePx
  const ctx = canvas.getContext('2d')
  if (!ctx) return canvas

  const half = sizePx * 0.5
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half)
  grad.addColorStop(0, 'rgba(0, 0, 0, 1)')
  grad.addColorStop(0.45, 'rgba(0, 0, 0, 0.82)')
  grad.addColorStop(0.75, 'rgba(0, 0, 0, 0.28)')
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, sizePx, sizePx)
  return canvas
}

interface BuiltBuffers {
  widthPx: number
  heightPx: number
  dpr: number
  theme: 'light' | 'dark'
  ink: string
  alphaScale: number
  fadeStart: number
  base: HTMLCanvasElement
  hover: HTMLCanvasElement
  mask: HTMLCanvasElement
  lens: HTMLCanvasElement
  radiusPx: number
}

interface AsciiHeroArtProps {
  theme: 'light' | 'dark'
  className?: string
}

export function AsciiHeroArt({ theme, className = '' }: AsciiHeroArtProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const buffersRef = useRef<BuiltBuffers | null>(null)

  const [isVisible, setIsVisible] = useState(true)

  const pointerRef = useRef({
    active: false,
    targetX: 0,
    targetY: 0,
    currentX: 0,
    currentY: 0,
    alpha: 0,
  })
  const rafRef = useRef<number | null>(null)
  const resizeTimerRef = useRef<number | null>(null)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const observer = new IntersectionObserver(
      ([entry]) => setIsVisible(entry.isIntersecting),
      { threshold: 0.05 },
    )
    observer.observe(container)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    const container = containerRef.current
    if (!canvas || !container) return

    const ensureBuffers = () => {
      const rect = container.getBoundingClientRect()
      const cssW = Math.max(1, Math.round(rect.width))
      const cssH = Math.max(1, Math.round(rect.height))
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
      const widthPx = Math.round(cssW * dpr)
      const heightPx = Math.round(cssH * dpr)
      const { ink, alphaScale, fadeStart } = readCssVars(container, theme)

      const existing = buffersRef.current
      if (
        existing &&
        existing.widthPx === widthPx &&
        existing.heightPx === heightPx &&
        existing.theme === theme &&
        existing.ink === ink &&
        existing.alphaScale === alphaScale &&
        existing.fadeStart === fadeStart
      ) {
        return
      }

      canvas.width = widthPx
      canvas.height = heightPx

      const cellW = widthPx / COLS
      const cellH = heightPx / ROWS
      const atlasCellW = Math.ceil(cellW * 1.5)
      const atlasCellH = Math.ceil(cellH * 1.4)
      const hoverColor = theme === 'dark' ? '#34D399' : '#047857'

      const baseAtlas = buildGlyphAtlas(ink, cellW, cellH, atlasCellW, atlasCellH)
      const hoverAtlas = buildGlyphAtlas(hoverColor, cellW, cellH, atlasCellW, atlasCellH)

      const base = renderBitmapFromAtlas(
        baseAtlas,
        widthPx,
        heightPx,
        atlasCellW,
        atlasCellH,
        theme,
        alphaScale,
        fadeStart,
        false,
      )
      const hover = renderBitmapFromAtlas(
        hoverAtlas,
        widthPx,
        heightPx,
        atlasCellW,
        atlasCellH,
        theme,
        alphaScale,
        fadeStart,
        true,
      )

      const radiusPx = Math.round(Math.max(82, Math.min(cssW * 0.21, 136)) * dpr)
      const mask = buildRadialLensMask(radiusPx * 2)
      const lens = document.createElement('canvas')
      lens.width = radiusPx * 2
      lens.height = radiusPx * 2

      buffersRef.current = {
        widthPx,
        heightPx,
        dpr,
        theme,
        ink,
        alphaScale,
        fadeStart,
        base,
        hover,
        mask,
        lens,
        radiusPx,
      }
    }

    const drawFrame = () => {
      const ctx = canvas.getContext('2d')
      const buf = buffersRef.current
      if (!ctx || !buf) return

      const { widthPx, heightPx, dpr, base, hover, mask, lens, radiusPx } = buf

      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.globalCompositeOperation = 'source-over'
      ctx.globalAlpha = 1
      ctx.clearRect(0, 0, widthPx, heightPx)
      ctx.drawImage(base, 0, 0)

      const pointer = pointerRef.current
      if (pointer.alpha > 0.01) {
        const lx = pointer.currentX * dpr
        const ly = pointer.currentY * dpr
        const dPx = radiusPx * 2
        const dx = lx - radiusPx
        const dy = ly - radiusPx

        const lctx = lens.getContext('2d')
        if (lctx) {
          lctx.globalCompositeOperation = 'source-over'
          lctx.globalAlpha = 1
          lctx.clearRect(0, 0, dPx, dPx)
          lctx.drawImage(hover, -dx, -dy)
          lctx.globalCompositeOperation = 'destination-in'
          lctx.globalAlpha = pointer.alpha
          lctx.drawImage(mask, 0, 0)

          ctx.globalCompositeOperation = 'destination-out'
          ctx.globalAlpha = pointer.alpha
          ctx.drawImage(mask, dx, dy)
          ctx.globalCompositeOperation = 'source-over'
          ctx.globalAlpha = 1
          ctx.drawImage(lens, dx, dy)
        }
      }
    }

    const stepAnimation = () => {
      rafRef.current = null
      const pointer = pointerRef.current
      const targetAlpha = pointer.active && isVisible ? 1 : 0
      pointer.alpha += (targetAlpha - pointer.alpha) * 0.18
      pointer.currentX += (pointer.targetX - pointer.currentX) * 0.28
      pointer.currentY += (pointer.targetY - pointer.currentY) * 0.28

      drawFrame()

      const stillSettling =
        Math.abs(targetAlpha - pointer.alpha) > 0.01 ||
        Math.abs(pointer.targetX - pointer.currentX) > 0.35 ||
        Math.abs(pointer.targetY - pointer.currentY) > 0.35

      if (stillSettling && isVisible) {
        rafRef.current = requestAnimationFrame(stepAnimation)
      } else {
        pointer.alpha = targetAlpha
        pointer.currentX = pointer.targetX
        pointer.currentY = pointer.targetY
        drawFrame()
      }
    }

    const scheduleAnimation = () => {
      if (
        !isVisible ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ) {
        return
      }
      if (rafRef.current === null) {
        rafRef.current = requestAnimationFrame(stepAnimation)
      }
    }

    ensureBuffers()
    drawFrame()

    // Re-sync CSS variables immediately after html.dark class toggles on <html>.
    const classObserver = new MutationObserver(() => {
      ensureBuffers()
      drawFrame()
    })
    classObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    })

    const resizeObserver = new ResizeObserver(() => {
      if (resizeTimerRef.current !== null) {
        window.clearTimeout(resizeTimerRef.current)
      }
      resizeTimerRef.current = window.setTimeout(() => {
        resizeTimerRef.current = null
        ensureBuffers()
        drawFrame()
      }, 90)
    })
    resizeObserver.observe(container)

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return
      const rect = container.getBoundingClientRect()
      const x = event.clientX - rect.left
      const y = event.clientY - rect.top
      const pointer = pointerRef.current
      if (!pointer.active) {
        pointer.currentX = x
        pointer.currentY = y
      }
      pointer.active = true
      pointer.targetX = x
      pointer.targetY = y
      scheduleAnimation()
    }

    const onPointerLeave = () => {
      pointerRef.current.active = false
      scheduleAnimation()
    }

    container.addEventListener('pointermove', onPointerMove, { passive: true })
    container.addEventListener('pointerleave', onPointerLeave, { passive: true })

    return () => {
      classObserver.disconnect()
      resizeObserver.disconnect()
      if (resizeTimerRef.current !== null) {
        window.clearTimeout(resizeTimerRef.current)
        resizeTimerRef.current = null
      }
      container.removeEventListener('pointermove', onPointerMove)
      container.removeEventListener('pointerleave', onPointerLeave)
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current)
        rafRef.current = null
      }
    }
  }, [isVisible, theme])

  return (
    <div
      ref={containerRef}
      role="img"
      aria-label="ASCII text portrait of Lady Justice holding balanced scales"
      className={`relative aspect-[164/99] w-full select-none bg-transparent ${className}`}
    >
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="block h-full w-full"
      />
    </div>
  )
}
