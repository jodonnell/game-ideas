import { Container, Graphics } from "pixi.js"
import { CUES } from "../sim/course"
import { mixColors, type paletteAt } from "./palette"
import { WEAK } from "./place"
import { clamp, cut, mix, pulse, ramp, smooth, taper } from "./shapes"

const LEAP = CUES[CUES.length - 2]
const LAST_BLOW = CUES[CUES.length - 1]

const WHITE = 0xffffff
const SHADE = 0xcfcfda
const DARK = 0x0c0710

/**
 * The mountain itself: a face as large as the hall, that nobody would take for one
 * at first. It wakes up bar by bar.
 */
export const createKing = () => {
  const container = new Container()
  const rock = new Graphics()
    .poly(
      cut(
        [
          { x: -400, y: 420 },
          { x: -350, y: 60 },
          { x: -290, y: -130 },
          { x: -250, y: -290 },
          { x: -180, y: -215 },
          { x: -130, y: -345 },
          { x: -50, y: -250 },
          { x: 10, y: -390 },
          { x: 70, y: -250 },
          { x: 150, y: -340 },
          { x: 190, y: -210 },
          { x: 265, y: -280 },
          { x: 300, y: -120 },
          { x: 350, y: 60 },
          { x: 410, y: 420 },
        ],
        20,
        77,
        38,
      ),
    )
    .fill(WHITE)
  for (let i = 0; i < 15; i += 1) {
    const x = -300 + i * 42
    const y = 120 + 90 * Math.sin(i * 2.1)
    rock.poly([x, y, x + 9, y + 130, x + 16, y + 2])
  }
  rock.fill(SHADE)

  const jaw = new Container()
  const gap = new Graphics()
    .poly(
      cut(
        [
          { x: -190, y: -12 },
          { x: 0, y: -26 },
          { x: 190, y: -10 },
          { x: 150, y: 88 },
          { x: 0, y: 118 },
          { x: -150, y: 90 },
          { x: -190, y: -12 },
        ],
        10,
        5,
      ),
    )
    .fill(WHITE)
  const teeth = new Graphics()
  for (let i = -4; i <= 4; i += 1) {
    const high = 34 + 9 * Math.cos(i * 1.9)
    teeth.poly([i * 38 - 17, -18, i * 38 + 17, -18, i * 38 + 3, high - 14])
  }
  teeth.fill(WHITE)
  const lowTeeth = new Graphics()
  for (let i = -3; i <= 3; i += 1) {
    lowTeeth.poly([i * 40 - 15, 104, i * 40 + 15, 104, i * 40 - 4, 66])
  }
  lowTeeth.fill(WHITE)
  jaw.addChild(gap, lowTeeth, teeth)
  jaw.y = 158

  const nose = new Graphics()
    .poly(
      cut(
        [
          { x: -30, y: -90 },
          { x: -66, y: 62 },
          { x: -20, y: 98 },
          { x: 42, y: 92 },
          { x: 72, y: 50 },
          { x: 26, y: -90 },
        ],
        9,
        12,
      ),
    )
    .fill(SHADE)
  nose.y = 40

  const eyes = [-1, 1].map((side) => {
    const eye = new Container()
    const ball = new Graphics()
      .poly(
        cut(
          [
            { x: -72, y: 0 },
            { x: -36, y: -36 },
            { x: 22, y: -40 },
            { x: 74, y: -4 },
            { x: 30, y: 32 },
            { x: -34, y: 33 },
            { x: -72, y: 0 },
          ],
          7,
          side + 9,
        ),
      )
      .fill(WHITE)
    const pupil = new Graphics().ellipse(0, 0, 13, 26).fill(DARK)
    eye.addChild(ball, pupil)
    eye.position.set(side * 142, -42)
    return { eye, ball, pupil }
  })
  const brows = [-1, 1].map((side) => {
    const brow = new Graphics()
      .poly(
        cut(
          [
            { x: -112, y: -26 },
            { x: 0, y: -46 },
            { x: 112, y: -22 },
            { x: 96, y: 18 },
            { x: -96, y: 16 },
          ],
          12,
          side + 30,
        ),
      )
      .fill(SHADE)
    brow.position.set(side * 142, -90)
    return brow
  })
  /** The light on the edges of his face */
  const light = new Graphics()
  for (const edge of [
    [-250, -280, -282, -130, -338, 50],
    [-129, -334, -176, -212],
    [11, -378, -46, -248],
    [-34, -46, -64, 62],
    [-218, 42, -168, 56, -118, 60],
    [218, 42, 168, 56, 118, 60],
    [-300, 112, -268, 134, -236, 146],
  ]) {
    light.poly(taper(edge, 9))
  }
  light.fill(WHITE)
  const wounds = new Graphics()
  const cracks = [
    [4, 62, 58, 32, 70, -20, 122, -48, 136, -116, 186, -150],
    [70, -20, 104, -8, 140, 22],
    [14, 60, -44, 8, -52, -56, -98, -86, -104, -160],
    [-52, -56, -96, -46, -150, -8, -196, -14],
    [6, 66, 22, -60, 2, -120, 26, -190, 8, -260],
  ]
  for (const crack of cracks) wounds.poly(taper(crack, 30))
  wounds.fill(DARK)
  // The day shines in through them.
  for (const crack of cracks) wounds.poly(taper(crack, 17))
  wounds.fill(WEAK)
  /** Where he can be broken: on his nose */
  const weak = new Graphics()
  const small = [
    [-52, 74, -20, 52, -8, 14, 18, -8, 16, -44],
    [-20, 52, 10, 66, 38, 50],
    [-8, 14, -30, 0, -34, -22],
  ]
  for (const crack of small) weak.poly(taper(crack, 22))
  weak.fill(DARK)
  for (const crack of small) weak.poly(taper(crack, 13))
  weak.fill(WEAK)
  container.addChild(
    rock,
    light,
    jaw,
    ...eyes.map(({ eye }) => eye),
    nose,
    ...brows,
    weak,
    wounds,
  )

  return {
    container,
    draw(
      beat: number,
      palette: ReturnType<typeof paletteAt>,
      runnerX: number,
      /** The beat at which he was struck, or null. */
      struck: number | null,
    ) {
      const bar = beat / 4 + 1
      // One eye first: a crack of light that wasn't there a moment ago
      const awake = [
        mix(ramp(bar, 8, 10) * 0.3, 1, smooth(ramp(bar, 36, 50))),
        mix(ramp(bar, 21, 23) * 0.3, 1, smooth(ramp(bar, 36, 50))),
      ]
      const rage = ramp(bar, 42, 52)
      const near = smooth(ramp(bar, 1, 74))
      const beating = pulse(beat, 3)
      container.position.set(
        mix(880, 800, near) + 26 * Math.sin(beat * 0.11),
        mix(350, 236, near) + rage * 9 * beating,
      )
      container.scale.set(mix(0.72, 1.12, near))

      // In the end he comes himself, nose first.
      const comes = smooth(ramp(beat, LEAP.at, LEAP.until))
      const blow = struck ?? LAST_BLOW.at + 1
      const falls = Math.max(0, beat - blow)
      if (comes > 0) {
        const large = mix(1.12, 1.5, comes)
        container.scale.set(large)
        container.position.set(
          mix(container.x, runnerX + 212, comes) + 420 * falls ** 1.3,
          mix(container.y, 292, comes) + 130 * falls ** 2,
        )
        container.rotation = 0.16 * falls
        container.visible = falls < 3
      }
      // While he is only behind it all, he is as pale as what is far away.
      const haze = rage * (1 - comes)
      const color = mixColors(
        mixColors(palette.far, palette.middle, 0.35),
        palette.low,
        0.34 * haze,
      )
      rock.tint = color
      light.tint = mixColors(color, palette.low, 0.3)
      wounds.visible = struck !== null
      weak.visible = comes > 0 && struck === null
      nose.tint = mixColors(color, palette.low, 0.12)
      for (const brow of brows) brow.tint = mixColors(color, palette.high, 0.25)
      const isBlinking = Math.floor(beat) % 14 === 0 && rage < 1
      eyes.forEach(({ eye, ball, pupil }, i) => {
        const isOut = falls > 0
        const open = isOut
          ? 0.12
          : awake[i] * (isBlinking ? clamp(beat % 1) : 1)
        eye.scale.y = Math.max(0.02, open)
        eye.visible = awake[i] > 0.01
        ball.tint = mixColors(palette.glow, color, 0.22 * haze)
        const to = clamp((runnerX - container.x - eye.x) / 14, -40, 40)
        pupil.x = to + 6 * Math.sin(beat * 0.7) * (1 - rage)
        pupil.y = 8
      })
      brows.forEach((brow, i) => {
        const side = i === 0 ? 1 : -1
        brow.rotation = side * mix(-0.05, 0.3, rage)
        brow.y = -90 + 34 * (1 - awake[i]) + 14 * rage - 5 * beating * rage
      })
      // From the chase on, it sings along with all of its teeth.
      jaw.visible = bar > 41
      const sings = mix(0.5, 0.35 + 0.65 * beating, rage)
      const mouth = ramp(bar, 41, 50) * mix(sings, 1.25, comes)
      jaw.scale.y = Math.max(0.02, mouth)
      gap.tint = mixColors(DARK, color, 0.55 * haze)
      teeth.tint = mixColors(palette.rim, color, 0.5 * haze)
      lowTeeth.tint = teeth.tint
    },
  }
}
