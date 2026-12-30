import type { Graphics } from "pixi.js"
import { DAZED, SHOT, STEADY } from "../sim/attacks"
import { attackOf, BODIES, isSteady, type Fighter } from "../sim/fighter"
import type { State } from "../sim/rules"

const isEnemyWinding = (fighter: Fighter): boolean => {
  const attack = attackOf(fighter)
  return !!attack && fighter.since < attack.windUp
}

export const drawShadows = (g: Graphics, fighters: readonly Fighter[]) => {
  for (const { x, height, kind, health, act } of fighters) {
    if (health === 0 && act === "down") continue
    const size = BODIES[kind].half * 1.35 * Math.max(0.4, 1 - height / 320)
    g.ellipse(x, 4, size, size * 0.22).fill({ color: "#15121f", alpha: 0.5 })
  }
}

/** Where the attack that is wound up will hit, and a mark over who does it. */
export const drawSigns = (
  floor: Graphics,
  over: Graphics,
  { enemies }: State,
  clock: number,
) => {
  for (const enemy of enemies) {
    if (enemy.act === "stunned" && enemy.stun === DAZED) drawDaze(over, enemy)
    const attack = attackOf(enemy)
    if (!attack || !isEnemyWinding(enemy)) continue
    const { x, facing, since, height, kind } = enemy
    const share = since / attack.windUp
    if (enemy.act !== "cast") {
      const far = attack.reach + attack.dash * attack.active
      const from = facing > 0 ? x : x - far
      const filled = far * share
      floor
        .roundRect(from, -4, far, 15, 7)
        .fill({ color: "#ff4f5e", alpha: 0.28 })
        .roundRect(facing > 0 ? x : x - filled, -4, filled, 15, 7)
        .fill({ color: isSteady(enemy) ? "#ff7a3d" : "#ffcf5c", alpha: 0.8 })
    }
    const jumped = isSteady(enemy) ? since - (attack.windUp - STEADY) : since
    const pop = 1 + Math.max(0, 1 - jumped / 8) * 0.9
    const above = kind === "mage" ? 80 : 62
    const y = -height - BODIES[kind].tall - above + Math.sin(clock * 0.5) * 2
    // Red from when light blows don't stop it any more, with another jump
    const isLate = isSteady(enemy)
    const color = isLate ? "#ff4f5e" : "#ffcf5c"
    over
      .roundRect(x - 8 * pop, y - 18 * pop, 16 * pop, 42 * pop, 7)
      .fill("#15121f")
      .roundRect(x - 4 * pop, y - 14 * pop, 8 * pop, 20 * pop, 4)
      .fill(color)
      .circle(x, y + 15 * pop, 5 * pop)
      .fill(color)
  }
}

/** Stars around whoever is dazed: now is the time to hit them. */
const drawDaze = (g: Graphics, { x, height, kind, since }: Fighter) => {
  for (let i = 0; i < 3; i += 1) {
    const angle = since * 0.16 + (i * Math.PI * 2) / 3
    const y = -height - BODIES[kind].tall - 2 + Math.sin(angle) * 7
    g.star(x + Math.cos(angle) * 34, y, 5, 10, 5, angle)
      .fill("#ffe45c")
      .stroke({ width: 3, color: "#15121f" })
  }
}

/** The health of each enemy, over their head. */
export const drawBars = (g: Graphics, { enemies }: State) => {
  for (const { x, height, kind, health, act } of enemies) {
    if (health <= 0 || act === "held") continue
    const { tall, health: full } = BODIES[kind]
    const y = -height - tall - (kind === "mage" ? 34 : 24)
    g.roundRect(x - 29, y - 3, 58, 12, 5)
      .fill("#15121f")
      .rect(x - 26, y, 52, 6)
      .fill("#3b3350")
      .rect(x - 26, y, (52 * health) / full, 6)
      .fill("#8df06a")
  }
}

export const drawShots = (
  g: Graphics,
  before: State,
  { shots }: State,
  alpha: number,
  clock: number,
) => {
  const isStopped = before.stop > 0
  for (const { x, way } of shots) {
    const at = isStopped ? x : x - way * SHOT.speed * (1 - alpha)
    const y = -SHOT.height
    const pulse = Math.sin(clock * 0.8) * 2
    for (const [far, size] of [
      [54, 5],
      [38, 8],
      [22, 11],
    ]) {
      g.circle(at - way * far, y + Math.sin(clock * 0.5 + far) * 4, size).fill({
        color: "#ff6fd0",
        alpha: 0.5,
      })
    }
    g.circle(at, y, SHOT.radius + 7 + pulse)
      .fill("#15121f")
      .circle(at, y, SHOT.radius + 3 + pulse)
      .fill("#ff6fd0")
      .circle(at + way * 2, y, SHOT.radius - 6)
      .fill("#ffffff")
  }
}
