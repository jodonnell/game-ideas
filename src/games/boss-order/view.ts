import { Graphics, type Container } from "pixi.js"
import type { View } from "@/src/session/game"
import { FIELD } from "@/src/sim/field"
import { FLOOR, PLATFORMS } from "./sim/arena"
import { BOSS, isAngry } from "./sim/boss"
import { PLAYER } from "./sim/player"
import { COLUMN_WIDTH, COLUMNS, isMarked, STONE } from "./sim/stones"
import { WAVE } from "./sim/waves"
import type { State } from "./sim/rules"

const between = (from: number, to: number, alpha: number) =>
  from + (to - from) * alpha

const drawArena = () => {
  const arena = new Graphics()
    .rect(0, 0, FIELD.width, FIELD.height)
    .fill("#1d2233")
    .rect(0, FLOOR, FIELD.width, FIELD.height - FLOOR)
    .fill("#3a4360")
  for (const { x, y, width } of PLATFORMS) {
    arena.rect(x, y, width, 14).fill("#6b7899")
  }
  return arena
}

export const createView = (field: Container): View<State> => {
  const player = new Graphics()
    .roundRect(
      -PLAYER.width / 2,
      -PLAYER.height,
      PLAYER.width,
      PLAYER.height,
      8,
    )
    .fill("#4fd8e8")
    .rect(8, -34, 20, 8)
    .fill("#f2efe6")
  const boss = new Graphics()
    .circle(0, 0, BOSS.reach)
    .fill("#a99f8f")
    .circle(0, -40, 14)
    .fill("#1d2233")
  const bullets = new Graphics()
  const dangers = new Graphics()
  const health = new Graphics()
  field.addChild(drawArena(), boss, dangers, player, bullets, health)

  return {
    draw(before, now, alpha) {
      player.position.set(
        between(before.player.x, now.player.x, alpha),
        between(before.player.y, now.player.y, alpha),
      )
      player.scale.x = now.player.facing
      player.visible = now.player.health > 0
      player.alpha = now.player.safe % 8 < 4 ? 1 : 0.35
      boss.position.set(
        between(before.boss.x, now.boss.x, alpha),
        between(before.boss.y, now.boss.y, alpha),
      )
      boss.rotation = boss.x / BOSS.reach
      boss.tint = isAngry(now.boss) ? "#ff8a70" : "white"
      boss.visible = now.boss.health > 0
      bullets.clear()
      for (const { x, y } of now.bullets) {
        bullets.roundRect(x - 10, y - 3, 20, 6, 3).fill("#fff3b0")
      }
      dangers.clear()
      for (const { x, y } of now.waves) {
        dangers.circle(x, y, WAVE.reach).fill("#ff7a59")
      }
      for (const { x, y } of now.stones) {
        dangers.circle(x, y, STONE.reach).fill("#ff7a59")
      }
      if (now.boss.act === "sign" && now.boss.attack === "stones") {
        for (let i = 0; i < COLUMNS; i += 1) {
          if (!isMarked(now.boss, i)) continue
          dangers
            .rect(i * COLUMN_WIDTH, 0, COLUMN_WIDTH, FLOOR)
            .fill({ color: "#ff7a59", alpha: 0.2 })
        }
      }
      health
        .clear()
        .rect(340, 24, (600 * now.boss.health) / BOSS.health, 14)
        .fill("#e8a04f")
      for (let i = 0; i < now.player.health; i += 1) {
        health.rect(24 + i * 30, 24, 22, 14).fill("#4fd8e8")
      }
    },
  }
}
