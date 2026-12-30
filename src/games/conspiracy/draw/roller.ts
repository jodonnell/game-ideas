import { Container, Graphics } from "pixi.js"
import type { Cue } from "../sim/course"
import { DARK, type Obstacle, OUTLINE } from "./obstacle"
import { mixColors } from "./palette"
import { BEAT_WIDTH, DANGER, GROUND, MET_AT } from "./place"
import { cut, mix, scatter } from "./shapes"

const RADIUS = 56
/** How far it is from the runner when it can't be missed any more. */
const GAP = RADIUS + 85
/** How fast it comes, in beat widths a beat. The runner's speed adds to that. */
const SPEED = 1

/** A round stone comes the other way. It enjoys itself more than it should. */
export const createRoller = (cue: Cue, index: number): Obstacle => {
  const container = new Container()
  const trail = new Graphics()
  const stone = new Container()
  const around = Array.from({ length: 11 }, (_, i) => {
    const angle = (i / 11) * 2 * Math.PI
    const far = RADIUS * (0.94 + 0.12 * scatter(index, i))
    return { x: Math.cos(angle) * far, y: Math.sin(angle) * far }
  })
  const rock = new Graphics()
    .poly(cut([...around, around[0]], 5, index, 40))
    .fill(0xffffff)
    .stroke({ width: OUTLINE, color: DARK, join: "round" })
  const teeth = new Graphics()
  // Teeth all around: knobs of the pale stone that hurts
  for (let i = 0; i < 8; i += 1) {
    const angle = ((i + 0.5) / 8) * 2 * Math.PI
    const at = (far: number, turn: number) => [
      Math.cos(angle + turn) * far,
      Math.sin(angle + turn) * far,
    ]
    teeth
      .poly([
        ...at(RADIUS - 8, -0.2),
        ...at(RADIUS + 20, 0),
        ...at(RADIUS - 8, 0.2),
      ])
      .fill(DANGER)
      .stroke({ width: 3.5, color: DARK, join: "round" })
  }
  const face = new Graphics()
  for (const side of [-1, 1]) {
    face
      .circle(side * 19, -10, 14)
      .fill(DANGER)
      .stroke({ width: 4, color: DARK })
      .circle(side * 19 - 4, -8, 5.5)
      .fill(DARK)
  }
  face
    .moveTo(-29, 14)
    .quadraticCurveTo(0, 22, 29, 12)
    .quadraticCurveTo(16, 44, -4, 42)
    .quadraticCurveTo(-24, 40, -29, 14)
    .fill(DARK)
    .ellipse(-2, 35, 12, 5)
    .fill(0xd8364a)
  stone.addChild(teeth, rock, face)
  container.addChild(trail, stone)
  const met = MET_AT[index]

  return {
    container,
    draw({ beat, camera, palette }) {
      const world = met * BEAT_WIDTH + GAP + SPEED * BEAT_WIDTH * (met - beat)
      container.x = world - camera
      const turned = (beat - cue.at) * SPEED * BEAT_WIDTH
      // Not quite round, so it hops.
      const hop = 11 * Math.abs(Math.sin(beat * Math.PI))
      stone.position.set(0, GROUND - RADIUS + 2 - hop)
      stone.rotation = -turned / RADIUS / 1.6
      rock.tint = mixColors(palette.middle, palette.rim, 0.5)
      trail.clear()
      for (let i = 0; i < 6; i += 1) {
        const age = (beat * 2 + i / 6) % 1
        trail
          .circle(
            RADIUS * 0.7 + 105 * age,
            GROUND - 6 - 34 * age * scatter(i, index),
            mix(9, 20, age),
          )
          .fill({ color: palette.rim, alpha: 0.4 * (1 - age) })
      }
    },
  }
}
