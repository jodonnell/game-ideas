import { Container, Graphics } from "pixi.js"
import { FIELD } from "@/src/sim/field"

const WIDE = 1700
const HIGH = 760
const TORCHES = [-232, 232]
const TORCH_HIGH = 262
/** From the largest and faintest ring of light to the smallest */
const RINGS = 14

const drawBricks = (wall: Graphics) => {
  for (let row = 0; row < 15; row += 1) {
    const y = -HIGH + 10 + row * 50
    for (let i = -10; i < 10; i += 1) {
      const x = i * 92 + (row % 2) * 46
      // Each brick is a little different, and always the same.
      const chance = Math.abs(Math.sin(row * 12.9 + i * 78.2) * 437.5) % 1
      wall
        .roundRect(x + 2, y + 2, 88, 46, 5)
        .fill(chance > 0.72 ? "#2a2540" : chance > 0.3 ? "#272239" : "#241f35")
    }
  }
}

/** A gate that leads on, deeper down */
const drawGate = (wall: Graphics) => {
  wall
    .moveTo(-128, 0)
    .lineTo(-128, -190)
    .arc(0, -190, 128, Math.PI, 0)
    .lineTo(128, 0)
    .fill("#3a3255")
    .moveTo(-104, 0)
    .lineTo(-104, -190)
    .arc(0, -190, 104, Math.PI, 0)
    .lineTo(104, 0)
    .fill("#120f1c")
  for (let i = 0; i <= 8; i += 1) {
    const angle = Math.PI + (i / 8) * Math.PI
    wall
      .moveTo(Math.cos(angle) * 106, -190 + Math.sin(angle) * 106)
      .lineTo(Math.cos(angle) * 126, -190 + Math.sin(angle) * 126)
      .stroke({ width: 3, color: "#241f35" })
  }
  for (const x of [-70, -35, 0, 35, 70]) {
    const top = -190 - Math.sqrt(104 * 104 - x * x)
    wall.rect(x - 4, top, 8, -top).fill("#262138")
  }
  for (const y of [-70, -160]) wall.rect(-104, y, 208, 8).fill("#262138")
}

const drawPillar = (wall: Graphics, x: number) => {
  wall
    .rect(x - 38, -HIGH, 76, HIGH)
    .fill("#322b4a")
    .rect(x - 38, -HIGH, 14, HIGH)
    .fill("#3e3659")
    .rect(x + 24, -HIGH, 14, HIGH)
    .fill("#262039")
    .rect(x - 50, -30, 100, 30)
    .fill("#3a3255")
    .rect(x - 50, -30, 100, 6)
    .fill("#4a4169")
}

/** The dungeon behind the fight. The floor is at y 0. Its torches flicker. */
export const createRoom = (parent: Container) => {
  const wall = new Graphics().rect(-WIDE / 2, -HIGH, WIDE, HIGH).fill("#1c182a")
  drawBricks(wall)
  drawGate(wall)
  for (const x of [...TORCHES, -560, 560]) drawPillar(wall, x)

  const floor = new Graphics()
    .rect(-WIDE / 2, 0, WIDE, 300)
    .fill("#4a3f5e")
    .rect(-WIDE / 2, 0, WIDE, 6)
    .fill("#74668f")
  for (let i = -9; i <= 9; i += 1) {
    floor
      .moveTo(i * 96, 6)
      .lineTo(i * 158, 200)
      .stroke({ width: 3, color: "#3c334e" })
  }
  floor
    .rect(-WIDE / 2, 30, WIDE, 3)
    .fill("#3c334e")
    .rect(-WIDE / 2, 76, WIDE, 4)
    .fill("#3c334e")

  const glows = TORCHES.map((x) => {
    const glow = new Graphics()
    for (let i = 0; i < RINGS; i += 1) {
      const radius = 230 * (1 - i / RINGS)
      glow.circle(0, 0, radius).fill({ color: "#ff9a3c", alpha: 0.014 })
    }
    glow.position.set(x, -TORCH_HIGH)
    return glow
  })
  // One picture is quicker to draw than hundreds of bricks. It is as sharp as the
  // picture is when it is closest.
  const back = new Container()
  back.addChild(wall, floor)
  back.cacheAsTexture({ resolution: 2, antialias: true })
  for (const glow of glows) glow.cacheAsTexture(true)

  const torches = new Graphics()
  const room = new Container()
  room.x = FIELD.width / 2
  room.addChild(back, ...glows, torches)
  parent.addChild(room)

  return {
    draw(clock: number) {
      torches.clear()
      TORCHES.forEach((x, i) => {
        const flicker =
          Math.sin(clock * 0.21 + x) * 3 + Math.sin(clock * 0.37 + x * 2) * 2
        const y = -TORCH_HIGH
        glows[i].alpha = 0.9 + flicker / 40
        torches
          .roundRect(x - 5, y + 14, 10, 40, 4)
          .fill("#15121f")
          .rect(x - 12, y + 10, 24, 8)
          .fill("#15121f")
          .moveTo(x - 10, y + 10)
          .quadraticCurveTo(x - 14, y - 8, x + flicker, y - 24 - flicker)
          .quadraticCurveTo(x + 14, y - 8, x + 10, y + 10)
          .fill("#d97a30")
          .ellipse(x, y + 2, 5, 8 + flicker / 2)
          .fill("#f0bd6a")
      })
    },
  }
}
