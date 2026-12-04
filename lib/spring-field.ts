/**
 * The spring behind the home page's name: a point of light where water rises, grains
 * of light welling up from it and swaying as they climb, slow rings spreading on the
 * water, and a few faint stars. Drawn on a canvas in the spirit of azaira.bg's
 * particles, in the colours of Glava Panega's water.
 *
 * The source sits where the canvas's parent says, in --source-x / --source-y
 * (percent). Returns a function that stops the animation.
 */

type RGB = readonly [number, number, number]

export type SpringFieldOptions = {
  dark: boolean
  /** Draw one still frame and stop. */
  still: boolean
}

type Grain = {
  x0: number
  y0: number
  born: number
  life: number
  rise: number
  sway: number
  swayRate: number
  phase: number
  drift: number
  size: number
  tone: number
}

type Star = { x: number; y: number; size: number; rate: number; phase: number }

const FRAME_MS = 33
const RING_EVERY = 3.4
const RING_LIFE = 7
const TAU = Math.PI * 2

const COLOURS: Record<'dark' | 'light', readonly RGB[]> = {
  // aqua, pale water, white light
  dark: [
    [126, 230, 220],
    [190, 240, 255],
    [255, 255, 255]
  ],
  // the deep and the bright turquoise of the pool
  light: [
    [29, 127, 122],
    [56, 158, 152],
    [29, 110, 140]
  ]
}

const rand = (min: number, max: number) => min + Math.random() * (max - min)

/** A soft round sprite of one colour: bright core, fading edge. */
function sprite([r, g, b]: RGB, dark: boolean) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 32
  const context = canvas.getContext('2d')
  if (!context) return canvas
  const gradient = context.createRadialGradient(16, 16, 0, 16, 16, 16)
  gradient.addColorStop(0, `rgba(${r},${g},${b},1)`)
  gradient.addColorStop(
    dark ? 0.25 : 0.45,
    `rgba(${r},${g},${b},${dark ? 0.5 : 0.8})`
  )
  gradient.addColorStop(1, `rgba(${r},${g},${b},0)`)
  context.fillStyle = gradient
  context.fillRect(0, 0, 32, 32)
  return canvas
}

export function startSpringField(
  canvas: HTMLCanvasElement,
  { dark, still }: SpringFieldOptions
): () => void {
  const maybeContext = canvas.getContext('2d')
  if (!maybeContext) return () => {}
  const ctx = maybeContext
  const palette = COLOURS[dark ? 'dark' : 'light']
  const sprites = palette.map((colour) => sprite(colour, dark))
  const [main] = palette as [RGB, ...RGB[]]

  let width = 0
  let height = 0
  let source = { x: 0, y: 0 }
  let reach = 200
  let grains: Grain[] = []
  let stars: Star[] = []
  let frame = 0
  let last = 0
  let visible = true
  let stopped = false
  const start = performance.now()

  const spawn = (now: number, spread: boolean): Grain => {
    const life = rand(4.5, 8.5)
    // mostly near the source, a few further out across the pool
    const offset = ((rand(-1, 1) + rand(-1, 1)) / 2) * reach * 0.24
    return {
      x0: source.x + offset,
      y0: source.y + rand(-2, 5),
      // already part-way up on the first frame, so the field never starts empty
      born: spread ? now - rand(0, life) : now,
      life,
      // each grain fades out before it reaches the top of the band
      rise: (rand(0.4, 1) * source.y * 0.85) / life,
      sway: rand(3, 12),
      swayRate: rand(0.35, 0.9),
      phase: rand(0, TAU),
      // opening outwards as it climbs, like water welling over a pool
      drift: (offset / (reach * 0.24)) * rand(2, 7) + rand(-2, 2),
      size: rand(0.7, 2.1),
      tone: Math.floor(rand(0, sprites.length))
    }
  }

  const resize = () => {
    const box = canvas.getBoundingClientRect()
    width = Math.max(1, box.width)
    height = Math.max(1, box.height)
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    canvas.width = Math.round(width * dpr)
    canvas.height = Math.round(height * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

    const style = getComputedStyle(canvas.parentElement ?? canvas)
    const percent = (name: string, fallback: number) => {
      const value = Number.parseFloat(style.getPropertyValue(name))
      return Number.isFinite(value) ? value / 100 : fallback
    }
    source = {
      x: width * percent('--source-x', 0.75),
      y: height * percent('--source-y', 0.6)
    }
    reach = Math.min(280, Math.max(140, width * 0.2))

    const now = (performance.now() - start) / 1000
    const count = Math.round(Math.min(70, Math.max(34, width / 22)))
    grains = Array.from({ length: count }, () => spawn(now, true))
    stars = dark
      ? Array.from({ length: Math.round(width / 48) }, () => ({
          x: rand(0, width),
          y: rand(0, height * 0.85),
          size: rand(0.4, 1.1),
          rate: rand(0.3, 0.9),
          phase: rand(0, TAU)
        }))
      : []
  }

  /** The still pool: three faint rings and the axis the water rises along. */
  const drawPool = (t: number) => {
    const [r, g, b] = main
    ctx.lineWidth = 1
    for (const k of [0.34, 0.67, 1]) {
      ctx.strokeStyle = `rgba(${r},${g},${b},${(dark ? 0.1 : 0.09) * (1.15 - k * 0.5)})`
      ctx.beginPath()
      ctx.ellipse(source.x, source.y, reach * k, reach * k * 0.26, 0, 0, TAU)
      ctx.stroke()
    }
    const top = source.y * 0.08
    const axis = ctx.createLinearGradient(0, source.y, 0, top)
    axis.addColorStop(0, `rgba(${r},${g},${b},${dark ? 0.22 : 0.16})`)
    axis.addColorStop(1, `rgba(${r},${g},${b},0)`)
    ctx.strokeStyle = axis
    ctx.beginPath()
    ctx.moveTo(source.x, source.y)
    ctx.lineTo(source.x, top)
    ctx.stroke()

    // the source itself, breathing slowly
    const breath = 0.8 + 0.2 * Math.sin(t * 1.3)
    const halo = 22 * breath
    ctx.globalAlpha = dark ? 0.9 : 0.7
    ctx.drawImage(
      sprites[0]!,
      source.x - halo,
      source.y - halo,
      halo * 2,
      halo * 2
    )
    ctx.globalAlpha = 1
    ctx.drawImage(sprites[dark ? 2 : 0]!, source.x - 3, source.y - 3, 6, 6)
  }

  const drawRings = (t: number) => {
    const [r, g, b] = main
    ctx.lineWidth = 1
    for (let n = Math.floor(t / RING_EVERY); n >= 0; n--) {
      const age = t - n * RING_EVERY
      if (age > RING_LIFE) break
      const p = age / RING_LIFE
      const eased = 1 - (1 - p) ** 2.2
      const rx = 6 + eased * reach * 1.25
      ctx.strokeStyle = `rgba(${r},${g},${b},${(dark ? 0.5 : 0.42) * (1 - p) ** 1.5})`
      ctx.beginPath()
      ctx.ellipse(source.x, source.y, rx, rx * 0.26, 0, 0, TAU)
      ctx.stroke()
    }
  }

  const drawGrains = (t: number) => {
    for (let i = 0; i < grains.length; i++) {
      let grain = grains[i]!
      let age = t - grain.born
      if (age > grain.life) {
        grain = grains[i] = spawn(t, false)
        age = 0
      }
      const p = age / grain.life
      const x =
        grain.x0 +
        grain.drift * age +
        Math.sin(age * grain.swayRate * TAU * 0.25 + grain.phase) *
          grain.sway *
          p
      const y = grain.y0 - grain.rise * age
      const alpha = Math.sin(Math.PI * p) * (dark ? 0.95 : 0.75)
      const size = grain.size * (dark ? 7 : 4.2) * (1 - p * 0.35)
      ctx.globalAlpha = alpha
      ctx.drawImage(
        sprites[grain.tone]!,
        x - size / 2,
        y - size / 2,
        size,
        size
      )
    }
    ctx.globalAlpha = 1
  }

  const drawStars = (t: number) => {
    for (const star of stars) {
      ctx.globalAlpha =
        0.25 +
        0.45 * (0.5 + 0.5 * Math.sin(t * star.rate * TAU * 0.3 + star.phase))
      ctx.fillStyle = '#e9f6ff'
      ctx.beginPath()
      ctx.arc(star.x, star.y, star.size, 0, TAU)
      ctx.fill()
    }
    ctx.globalAlpha = 1
  }

  const draw = (now: number) => {
    const t = (now - start) / 1000
    ctx.clearRect(0, 0, width, height)
    ctx.globalCompositeOperation = dark ? 'lighter' : 'source-over'
    drawStars(t)
    drawPool(t)
    drawRings(t)
    drawGrains(t)
    ctx.globalCompositeOperation = 'source-over'
  }

  const tick = (now: number) => {
    frame = 0
    if (stopped || !visible) return
    if (now - last >= FRAME_MS) {
      last = now
      draw(now)
    }
    frame = requestAnimationFrame(tick)
  }

  const resume = () => {
    if (!stopped && visible && !frame && !still)
      frame = requestAnimationFrame(tick)
  }

  resize()
  draw(performance.now() + (still ? 2600 : 0))

  const resizeObserver = new ResizeObserver(() => {
    resize()
    draw(performance.now())
  })
  resizeObserver.observe(canvas)

  if (still) {
    return () => {
      stopped = true
      resizeObserver.disconnect()
    }
  }

  const intersection = new IntersectionObserver(([entry]) => {
    visible =
      Boolean(entry?.isIntersecting) && document.visibilityState === 'visible'
    resume()
  })
  intersection.observe(canvas)
  const onVisibility = () => {
    visible = document.visibilityState === 'visible'
    resume()
  }
  document.addEventListener('visibilitychange', onVisibility)
  resume()

  return () => {
    stopped = true
    if (frame) cancelAnimationFrame(frame)
    resizeObserver.disconnect()
    intersection.disconnect()
    document.removeEventListener('visibilitychange', onVisibility)
  }
}
