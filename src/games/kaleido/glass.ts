import {
  Color,
  Container,
  GlProgram,
  Graphics,
  Mesh,
  MeshGeometry,
  RenderTexture,
  Shader,
  Sprite,
  UniformGroup,
  type Renderer,
} from "pixi.js"
import { FIELD } from "@/src/sim/field"
import { createPieces } from "./pieces"
import { LOOKS, type Look } from "./looks"
import { pointAt } from "./polar"
import {
  GLASS_FRAGMENT,
  TILINGS,
  TRAILS_FRAGMENT,
  VERTEX,
  WONDERS,
} from "./shaders"

type Stroke = Readonly<{
  /** Clockwise from the top, in radians. */
  from: number
  to: number
  radius: number
  width: number
  color: 0 | 1
}>

/** How one look becomes the next. */
type Change = "breaks" | "joins" | "spreads"

const HALF = { width: FIELD.width / 2, height: FIELD.height / 2 }
/** Trails only light whole panes, so few pixels are enough. */
const TRAILS_RESOLUTION = 0.5
/** The glass is as sharp as the screen, up to this. */
const SHARPEST = 1.5
/** How much nearer to the middle all is drawn in a step. */
const DRAWN = 0.011
/** How far a new look spreads in a step. */
const SPREADS = 20
/** Further out than the corners: the new look is everywhere. */
const ALL = 2000
/** Out here is where the rings of the beat begin. */
const RIM = 660

/** Red and green in the trails say how much there is of each of a look's paints. */
const AMOUNTS = ["#ff0000", "#00ff00"] as const

const lookAt = (stage: number): Look => LOOKS[stage % LOOKS.length]

const wholeField = () =>
  new MeshGeometry({
    positions: new Float32Array([
      0,
      0,
      FIELD.width,
      0,
      FIELD.width,
      FIELD.height,
      0,
      FIELD.height,
    ]),
    uvs: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]),
    indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
  })

const newTexture = (resolution: number, antialias = false) =>
  RenderTexture.create({ ...FIELD, resolution, antialias })

const rgb = (color: string): number[] => [...new Color(color).toRgbArray(), 1]

/** The angle that is seen at another, in a glass with so many folds. */
const foldAngle = (angle: number, tilt: number, folds: number) => {
  const part = (2 * Math.PI) / folds
  const from = (((angle - tilt) % part) + part) % part
  return tilt + Math.min(from, part - from)
}

/**
 * The living background. What moves is painted on it, and the paint is folded, drawn
 * to the middle and shines through the panes. It outlives a run, so that the next one
 * goes on in what the last one painted.
 */
const createGlass = () => {
  let trails = newTexture(TRAILS_RESOLUTION)
  let nextTrails = newTexture(TRAILS_RESOLUTION)
  const fresh = newTexture(TRAILS_RESOLUTION, true)
  const glass = newTexture(1)
  const brush = new Graphics()
  const brushes = new Container({ children: [brush] })
  brush.position.set(HALF.width, HALF.height)

  const trailUniforms = new UniformGroup({
    uFold: { value: new Float32Array([5, 0]), type: "vec2<f32>" },
    uZoom: { value: 1, type: "f32" },
    uSwirl: { value: 0, type: "f32" },
    uKeep: { value: 0.991, type: "f32" },
  })
  const trailShader = new Shader({
    glProgram: GlProgram.from({ vertex: VERTEX, fragment: TRAILS_FRAGMENT }),
    resources: {
      uTrails: trails.source,
      uFresh: fresh.source,
      trailUniforms,
    },
  })
  const trailMesh = new Mesh({ geometry: wholeField(), shader: trailShader })

  const glassUniforms = new UniformGroup({
    uPaints: { value: new Float32Array(16), type: "vec4<f32>", size: 4 },
    uPanes: { value: new Float32Array(32), type: "vec4<f32>", size: 8 },
    // For the old look and the new: folds, tilt, tiling and size
    uCut: { value: new Float32Array(8), type: "vec4<f32>", size: 2 },
    // For both as well: how far it has flowed inward and along
    uFlow: { value: new Float32Array(8), type: "vec4<f32>", size: 2 },
    // For both: how far it bends, how often, how many ripples a pane has, and its wonder
    uLife: { value: new Float32Array(8), type: "vec4<f32>", size: 2 },
    uWave: { value: 0, type: "f32" },
    uLight: { value: 1, type: "f32" },
    uBeat: { value: 0, type: "f32" },
    uSlip: { value: new Float32Array(4), type: "vec4<f32>" },
  })
  const glassShader = new Shader({
    glProgram: GlProgram.from({ vertex: VERTEX, fragment: GLASS_FRAGMENT }),
    resources: { uTrails: trails.source, glassUniforms },
  })
  /** What the pieces show: the last picture before a crack, or the next one. */
  const old = newTexture(1)
  const kept = new Sprite(glass)
  const pieces = createPieces(old)

  const glassMesh = new Mesh({ geometry: wholeField(), shader: glassShader })

  let look = lookAt(0)
  let tilt = 0
  /** How far the look has spread from the middle since it changed. */
  let wave = ALL
  let change: Change = "spreads"
  /** How much of the time is over in which pieces are to be seen, from 0 to 1. */
  let changed = 1
  let changeSteps = 1
  /** Whether the old picture is still to be kept, for its pieces. */
  let isToKeep = false
  let isWarm = false
  let light = 1
  let flowedBefore = { inward: 0, along: 0 }
  let flowed = flowedBefore

  const setCut = (which: 0 | 1, of: Look, tilted: number) => {
    const { uCut, uPanes, uPaints, uLife } = glassUniforms.uniforms
    uCut.set([of.folds, tilted, TILINGS.indexOf(of.tiling), of.size], which * 4)
    uLife.set(
      [of.bend.far, of.bend.often, of.ripples, WONDERS.indexOf(of.wonder)],
      which * 4,
    )
    uPanes.set(of.panes.flatMap(rgb), which * 16)
    uPaints.set(of.paint.flatMap(rgb), which * 8)
  }
  setCut(0, look, 0)
  setCut(1, look, 0)

  return {
    texture: glass,
    /**
     * Changes the look, in so many steps, with a mirror at `toTilt`. The old picture
     * breaks into pieces, or the new one is joined from them, or it only spreads from
     * the middle.
     */
    change(
      stage: number,
      toTilt: number,
      { how, steps }: { how: Change; steps: number },
    ) {
      setCut(0, look, tilt)
      glassUniforms.uniforms.uFlow.copyWithin(0, 4, 8)
      look = lookAt(stage)
      tilt = toTilt
      setCut(1, look, tilt)
      wave = how === "spreads" ? 0 : ALL
      change = how
      changed = how === "spreads" ? 1 : 0
      changeSteps = steps
      isToKeep = how === "breaks"
      if (how !== "spreads") pieces.breakAlong(toTilt)
    },
    /** The glass slips along the cracks at these angles. */
    slip(angles: readonly number[], far: number) {
      const [first = 0, second = 0] = angles
      const other = angles.length > 1 ? -far : 0
      glassUniforms.uniforms.uSlip.set([first, far, second, other])
    },
    /** Paints from one angle to another, in one of this look's two colours. */
    paint({ from, to, radius, width, color }: Stroke) {
      const start = pointAt(foldAngle(from, tilt, look.folds), radius)
      const end = pointAt(foldAngle(to, tilt, look.folds), radius)
      brush
        .moveTo(start.x, start.y)
        .lineTo(end.x, end.y + 0.01)
        .stroke({ width, color: AMOUNTS[color], cap: "round" })
    },
    /**
     * Paints a ring at the rim. It is drawn in with everything else, and gets to a
     * radius after a whole number of beats, so it is there just on a beat.
     */
    paintRing(radius: number, inwardInABeat: number) {
      const part = Math.exp(DRAWN * look.flow.inward * inwardInABeat)
      let from = radius
      while (from < RIM) from *= part
      brush
        .circle(0, 0, from)
        .stroke({ width: from * 0.035, color: AMOUNTS[1], alpha: 0.75 })
    },
    /** One step: the trails flow on, with what was painted since the last one. */
    step(renderer: Renderer, pace: number, brightness: number) {
      renderer.render({ container: brushes, target: fresh, clear: true })
      brush.clear()
      const { uniforms } = trailUniforms
      uniforms.uFold.set([look.folds, tilt])
      uniforms.uZoom = 1 + DRAWN * look.flow.inward * pace
      uniforms.uSwirl = look.swirl * pace
      trailShader.resources.uTrails = trails.source
      renderer.render({ container: trailMesh, target: nextTrails })
      ;[trails, nextTrails] = [nextTrails, trails]
      flowedBefore = flowed
      flowed = {
        inward: flowed.inward + DRAWN * look.flow.inward * pace,
        along: flowed.along + DRAWN * look.flow.along * pace,
      }
      wave += SPREADS
      changed = Math.min(1, changed + 1 / changeSteps)
      light += (brightness - light) * 0.1
    },
    /**
     * `beat` is how much of the beat is over, from 0 to 1. With null, the glass doesn't
     * breathe or turn.
     */
    draw(renderer: Renderer, alpha: number, beat: number | null) {
      const sharp = Math.min(
        SHARPEST,
        Math.max(1, (renderer.height * renderer.resolution) / FIELD.height),
      )
      if (!isWarm) {
        isWarm = true
        // The graphics card gets ready for each way of drawing as it is first used,
        // which takes a while. So all of them are used before a run gets going, and
        // not in the middle of the first crack.
        renderer.render({ container: brushes, target: fresh })
        renderer.render({ container: trailMesh, target: nextTrails })
        renderer.render({ container: glassMesh, target: glass })
        renderer.render({ container: kept, target: old })
        pieces.show(0)
        renderer.render({
          container: pieces.element,
          target: glass,
          clear: false,
        })
      }
      const isJoining = change === "joins" && changed < 1
      if (isToKeep) renderer.render({ container: kept, target: old })
      isToKeep = false
      if (glass.source.resolution !== sharp) {
        glass.resize(FIELD.width, FIELD.height, sharp)
      }
      // Resizing empties it, and while a picture breaks it can't be drawn again.
      const isFree = isJoining || changed === 1
      if (isFree && old.source.resolution !== sharp) {
        old.resize(FIELD.width, FIELD.height, sharp)
      }
      const { uniforms } = glassUniforms
      const { inward, along } = flowedBefore
      uniforms.uFlow.set(
        [
          inward + (flowed.inward - inward) * alpha,
          along + (flowed.along - along) * alpha,
        ],
        4,
      )
      uniforms.uWave = wave - SPREADS * (1 - alpha)
      uniforms.uLight = light
      uniforms.uBeat = beat ?? -1
      glassShader.resources.uTrails = trails.source
      if (isJoining) {
        // The pieces show the new picture as it is now, before the old one.
        renderer.render({ container: glassMesh, target: old })
        uniforms.uWave = -ALL
      }
      renderer.render({ container: glassMesh, target: glass })
      if (changed === 1) return
      const part = changed + (alpha - 1) / changeSteps
      pieces.show(Math.max(0, isJoining ? 1 - part : part))
      renderer.render({
        container: pieces.element,
        target: glass,
        clear: false,
      })
    },
  }
}

let shared: ReturnType<typeof createGlass> | null = null

/** The one glass there is, on a new sprite. */
export const theGlass = () => {
  shared ??= createGlass()
  return { glass: shared, sprite: new Sprite(shared.texture) }
}
