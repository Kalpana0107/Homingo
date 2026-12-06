import { useEffect, useRef, useState } from 'react'
import rawAsciiArt from '../assets/ascii-art-hero.txt?raw'

const ALL_LINES = rawAsciiArt.replace(/\r\n/g, '\n').split('\n')

// Extract the clean isolated cutout panel (rows 47..97, cols 212..381) directly from ascii-art (1).txt
// at 1:1 native character resolution with zero background noise.
const CROP_ROWS = ALL_LINES.slice(47, 98).map((line) => line.slice(212, 382))
const ROWS = CROP_ROWS.length
const COLS = CROP_ROWS.reduce((max, row) => Math.max(max, row.length), 0)

const RAMP = ' .:-=+*#%'
const SAMPLED_IDX = new Uint8Array(ROWS * COLS)
for (let row = 0; row < ROWS; row += 1) {
  const line = CROP_ROWS[row] ?? ''
  for (let col = 0; col < COLS; col += 1) {
    const idx = RAMP.indexOf(line[col] ?? ' ')
    SAMPLED_IDX[row * COLS + col] = idx >= 0 ? idx : 0
  }
}

// Progressive tonal opacity per character rank so inner shading reads crisply while background stays 100% empty.
const DARK_ALPHAS = [0, 0.36, 0.48, 0.58, 0.68, 0.78, 0.86, 0.94, 1] as const
const LIGHT_ALPHAS = [0, 0.42, 0.56, 0.66, 0.76, 0.84, 0.9, 0.96, 1] as const

// Pre-bake 4 stepped shimmer frames (zero per-frame glyph loops at runtime).
const FRAME_COUNT = 4
const STEP_INTERVAL_MS = 280

function readCssVars(el: HTMLElement, theme: 'light' | 'dark') {
  const styles = getComputedStyle(el)
  const ink =
    styles.getPropertyValue('--ascii-ink').trim() ||
    (theme === 'dark' ? '#f4f4f5' : '#111111')
  const rawAlpha = Number.parseFloat(styles.getPropertyValue('--ascii-alpha'))
  const alphaScale = Number.isFinite(rawAlpha) ? Math.max(0, rawAlpha) : 1
  return { ink, alphaScale }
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

  const fontPx = Math.max(7, cellH * 1.06)
  ctx.font = `600 ${fontPx.toFixed(1)}px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = color

  for (let i = 1; i < RAMP.length; i += 1) {
    ctx.fillText(RAMP[i], i * atlasCellW + atlasCellW * 0.5, atlasCellH * 0.5, cellW * 1.45)
  }

  return atlas
}

// Deterministic hash shimmer inspired by stepped noise grain — restrained to +/-1 rank on ~24% of active cells
// so the sculpture breathes quietly without turning into static.
function lowKeyHashDelta(col: number, row: number, framePhase: number): number {
  const n = Math.sin(col * 127.1 + row * 311.7 + framePhase * 0.7) * 43758.5453
  const frac = Math.abs(n) % 1
  if (frac < 0.12) return -1
  if (frac > 0.88) return 1
  return 0
}

function renderBitmapFromAtlas(
  atlas: HTMLCanvasElement,
  widthPx: number,
  heightPx: number,
  atlasCellW: number,
  atlasCellH: number,
  theme: 'light' | 'dark',
  alphaScale: number,
  framePhase: number,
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
  const alphas = theme === 'dark' ? DARK_ALPHAS : LIGHT_ALPHAS

  for (let row = 0; row < ROWS; row += 1) {
    const rowOffset = row * COLS
    const dy = row * cellH - offsetY
    for (let col = 0; col < COLS; col += 1) {
      const idx = SAMPLED_IDX[rowOffset + col]
      if (idx === 0) continue

      const delta = framePhase >= 0 ? lowKeyHashDelta(col, row, framePhase) : 0
      const shifted = Math.max(1, Math.min(RAMP.length - 1, idx + delta))

      const baseAlpha = boostHover
        ? Math.min(1, Math.max(alphas[shifted], 0.52 + (shifted / 8) * 0.48))
        : alphas[shifted]
      const alpha = Math.min(1, baseAlpha * alphaScale)
      if (alpha <= 0.01) continue

      const glyphIdx = boostHover
        ? Math.min(RAMP.length - 1, shifted + (shifted >= 2 && shifted <= 6 ? 1 : 0))
        : shifted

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
  baseFrames: HTMLCanvasElement[]
  hoverFrames: HTMLCanvasElement[]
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
  const frameIdxRef = useRef(0)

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
      const { ink, alphaScale } = readCssVars(container, theme)

      const existing = buffersRef.current
      if (
        existing &&
        existing.widthPx === widthPx &&
        existing.heightPx === heightPx &&
        existing.theme === theme &&
        existing.ink === ink &&
        existing.alphaScale === alphaScale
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

      const baseFrames = Array.from({ length: FRAME_COUNT }, (_, f) =>
        renderBitmapFromAtlas(
          baseAtlas,
          widthPx,
          heightPx,
          atlasCellW,
          atlasCellH,
          theme,
          alphaScale,
          f,
          false,
        ),
      )
      const hoverFrames = Array.from({ length: FRAME_COUNT }, (_, f) =>
        renderBitmapFromAtlas(
          hoverAtlas,
          widthPx,
          heightPx,
          atlasCellW,
          atlasCellH,
          theme,
          alphaScale,
          f,
          true,
        ),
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
        baseFrames,
        hoverFrames,
        mask,
        lens,
        radiusPx,
      }
    }

    const drawFrame = () => {
      const ctx = canvas.getContext('2d')
      const buf = buffersRef.current
      if (!ctx || !buf) return

      const { widthPx, heightPx, dpr, baseFrames, hoverFrames, mask, lens, radiusPx } = buf
      const idx = frameIdxRef.current % FRAME_COUNT
      const base = baseFrames[idx]
      const hover = hoverFrames[idx]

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

    const stepPointerAnimation = () => {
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
        rafRef.current = requestAnimationFrame(stepPointerAnimation)
      } else {
        pointer.alpha = targetAlpha
        pointer.currentX = pointer.targetX
        pointer.currentY = pointer.targetY
        drawFrame()
      }
    }

    const schedulePointerAnimation = () => {
      if (
        !isVisible ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ) {
        return
      }
      if (rafRef.current === null) {
        rafRef.current = requestAnimationFrame(stepPointerAnimation)
      }
    }

    ensureBuffers()
    drawFrame()

    // Calm ~3.5 Hz stepped grain tick; only runs while visible and reduced-motion is off.
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const tickTimer =
      isVisible && !reducedMotion
        ? window.setInterval(() => {
            frameIdxRef.current = (frameIdxRef.current + 1) % FRAME_COUNT
            if (rafRef.current === null) {
              drawFrame()
            }
          }, STEP_INTERVAL_MS)
        : null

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
      schedulePointerAnimation()
    }

    const onPointerLeave = () => {
      pointerRef.current.active = false
      schedulePointerAnimation()
    }

    container.addEventListener('pointermove', onPointerMove, { passive: true })
    container.addEventListener('pointerleave', onPointerLeave, { passive: true })

    return () => {
      if (tickTimer !== null) {
        window.clearInterval(tickTimer)
      }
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
      aria-label="ASCII text silhouette of Lady Justice holding balanced scales"
      className={`relative aspect-[170/108] w-full select-none bg-transparent ${className}`}
    >
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="block h-full w-full"
      />
    </div>
  )
}
