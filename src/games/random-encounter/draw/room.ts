import { Container, Graphics } from "pixi.js"
import { FIELD } from "@/src/sim/field"

const WIDE = 1700
const HIGH = 760

/** The dungeon behind the fight. The floor is at y 0. Its torches flicker. */
export const createRoom = (parent: Container) => {
  const wall = new Graphics().rect(-WIDE / 2, -HIGH, WIDE, HIGH).fill("#262138")
  for (let row = 0; row < 11; row += 1) {
    const y = -HIGH + 46 + row * 56
    for (let i = -10; i < 10; i += 1) {
      // Each brick is a little different, and always the same.
      const chance = Math.abs(Math.sin(row * 12.9 + i * 78.2) * 437.5) % 1
      const x = i * 104 + (row % 2) * 52
      if (chance < 0.42) continue
      wall
        .roundRect(x + 4, y + 4, 96, 48, 6)
        .fill(chance > 0.8 ? "#322b49" : "#2c2641")
    }
  }
  for (const x of [-560, -190, 190, 560]) {
    wall.rect(x - 34, -HIGH, 68, HIGH).fill("#1d192c")
    wall.rect(x - 46, -34, 92, 34).fill("#1d192c")
    wall.rect(x - 24, -HIGH, 8, HIGH - 40).fill("#2a2440")
  }
  const floor = new Graphics()
    .rect(-WIDE / 2, 0, WIDE, 300)
    .fill("#3b3350")
    .rect(-WIDE / 2, 0, WIDE, 7)
    .fill("#584c74")
  for (let i = -9; i <= 9; i += 1) {
    floor
      .moveTo(i * 90, 8)
      .lineTo(i * 150, 200)
      .stroke({ width: 3, color: "#302a43" })
  }
  floor.rect(-WIDE / 2, 44, WIDE, 3).fill("#302a43")

  const glow = new Graphics()
  const torches = new Graphics()
  const room = new Container()
  room.x = FIELD.width / 2
  room.addChild(wall, glow, torches, floor)
  parent.addChild(room)

  return {
    draw(clock: number) {
      glow.clear()
      torches.clear()
      for (const x of [-375, 0, 375]) {
        const flicker =
          Math.sin(clock * 0.21 + x) * 3 + Math.sin(clock * 0.37 + x * 2) * 2
        const y = -330
        for (const [radius, alpha] of [
          [190, 0.05],
          [130, 0.07],
          [76, 0.1],
        ]) {
          glow
            .circle(x, y, radius + flicker * 2)
            .fill({ color: "#ffb14a", alpha })
        }
        torches.roundRect(x - 6, y + 14, 12, 46, 4).fill("#5a4632")
        torches.rect(x - 13, y + 10, 26, 9).fill("#7a6248")
        torches
          .moveTo(x - 12, y + 10)
          .quadraticCurveTo(x - 16, y - 12, x + flicker, y - 32 - flicker)
          .quadraticCurveTo(x + 16, y - 10, x + 12, y + 10)
          .fill("#ff9838")
        torches.ellipse(x, y, 6, 10 + flicker / 2).fill("#ffe08a")
      }
    },
  }
}
