import { Container, Graphics } from "pixi.js"
import { FIELD } from "@/src/sim/field"
import { FLOOR, PLATFORMS } from "../sim/arena"
import { COLORS } from "./colors"

/** It is drawn wider than the field, so that no edge shows as it shakes. */
const MARGIN = 60

const drawGear = (reach: number, teeth: number) => {
  const gear = new Graphics().circle(0, 0, reach).fill(COLORS.wallLight)
  for (let i = 0; i < teeth; i += 1) {
    const angle = (i / teeth) * Math.PI * 2
    const width = (reach * Math.PI) / teeth / 2
    const corner = (out: number, side: number) => ({
      x: Math.cos(angle) * out - Math.sin(angle) * side,
      y: Math.sin(angle) * out + Math.cos(angle) * side,
    })
    gear
      .poly([
        corner(reach - 6, -width),
        corner(reach + 24, -width * 0.7),
        corner(reach + 24, width * 0.7),
        corner(reach - 6, width),
      ])
      .fill(COLORS.wallLight)
  }
  gear.circle(0, 0, reach * 0.74).fill(COLORS.wall)
  for (let i = 0; i < 3; i += 1) {
    const angle = (i / 3) * Math.PI
    const x = Math.cos(angle) * reach * 0.78
    const y = Math.sin(angle) * reach * 0.78
    gear
      .moveTo(-x, -y)
      .lineTo(x, y)
      .stroke({ color: COLORS.wallLight, width: reach * 0.13 })
  }
  return gear.circle(0, 0, reach * 0.2).fill(COLORS.wallLight)
}

const drawWall = () => {
  const wall = new Graphics()
    .rect(-MARGIN, -MARGIN, FIELD.width + 2 * MARGIN, FLOOR + 2 * MARGIN)
    .fill(COLORS.wall)
  // Some bricks, here and there.
  for (let i = 0; i < 46; i += 1) {
    const row = (i * 7) % 15
    const x = ((i * 397) % 1300) - 20 + (row % 2) * 38
    wall.roundRect(x, 30 + row * 40, 70, 32, 4).fill(COLORS.wallDark)
  }
  return wall
}

const drawFront = () => {
  const front = new Graphics()
  for (const { x, y, width } of PLATFORMS) {
    for (const rope of [x + 16, x + width - 16]) {
      front
        .moveTo(rope, -MARGIN)
        .lineTo(rope, y + 4)
        .stroke({ color: COLORS.woodDark, width: 4 })
    }
    front
      .roundRect(x, y, width, 18, 4)
      .fill(COLORS.woodDark)
      .roundRect(x, y, width, 10, 4)
      .fill(COLORS.wood)
  }
  front
    .rect(-MARGIN, FLOOR, FIELD.width + 2 * MARGIN, 200)
    .fill(COLORS.floor)
    .rect(-MARGIN, FLOOR, FIELD.width + 2 * MARGIN, 6)
    .fill(COLORS.floorTop)
  for (let i = -1; i < 14; i += 1) {
    front
      .moveTo(i * 100 + 40, FLOOR + 6)
      .lineTo(i * 100 + 30, FLOOR + 140)
      .stroke({ color: COLORS.floorDark, width: 3 })
  }
  return front
}

/** An old mill, seen from the side. What is only behind stays dim. */
export const createArena = () => {
  const view = new Container()
  const large = drawGear(210, 18)
  large.position.set(FIELD.width * 0.33, 330)
  const small = drawGear(112, 10)
  small.position.set(FIELD.width * 0.33 + 330, 230)
  view.addChild(drawWall(), large, small, drawFront())
  return {
    view,
    draw(time: number) {
      large.rotation = time * 0.0015
      small.rotation = -time * 0.0027
    },
  }
}
