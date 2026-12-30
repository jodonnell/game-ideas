import type { Graphics } from "pixi.js"
import { DAZED, SHOT, STEADY } from "../sim/attacks"
import { attackOf, BODIES, isSteady, type Fighter } from "../sim/fighter"
import type { Shot } from "../sim/shots"

/**
 * The colour of all blocks, and of attacks that no blow stops any more: they have
 * to be blocked. Red would say that they can't be.
 */
export const BLOCK_IT = "#38c6ff"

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
  fighters: readonly Fighter[],
  alpha: number,
  clock: number,
) => {
  const player = fighters.find(({ kind }) => kind === "player")
  // Over all others, those that have to be blocked now
  const inTurn = fighters.toSorted(
    (one, other) => Number(isSteady(one)) - Number(isSteady(other)),
  )
  for (const enemy of inTurn) {
    if (enemy.kind === "player") continue
    if (enemy.act === "stunned" && enemy.stun === DAZED) drawDaze(over, enemy)
    const attack = attackOf(enemy)
    if (!attack || enemy.since >= attack.windUp) continue
    const { x, facing, since, slow, height, kind } = enemy
    const isLate = isSteady(enemy)
    const color = isLate ? BLOCK_IT : "#ffcf5c"
    const share = Math.min(1, (since + alpha + slow) / (attack.windUp + slow))
    // As far as somebody can stand and still be hit
    const { half } = BODIES.player
    const far =
      enemy.act === "cast"
        ? Math.abs((player?.x ?? 0) - x)
        : attack.reach + half + attack.dash * attack.active
    const arrow = (length: number) =>
      floor.poly([
        x,
        -6,
        x + facing * (length - 14),
        -6,
        x + facing * length,
        6,
        x + facing * (length - 14),
        18,
        x,
        18,
      ])
    arrow(far).fill({ color: "#15121f", alpha: 0.45 })
    arrow(Math.max(14, far * share)).fill({
      color,
      alpha: 0.85,
    })
    // With another jump from when no blow stops it any more
    const jumped = isLate ? since - (attack.windUp - STEADY) : since + slow
    const pop = 1 + Math.max(0, 1 - jumped / 8) * 0.9
    const above = kind === "mage" ? 96 : 62
    const y = -height - BODIES[kind].tall - above + Math.sin(clock * 0.5) * 2
    over
      .roundRect(x - 8 * pop, y - 18 * pop, 16 * pop, 42 * pop, 7)
      .fill("#15121f")
      .roundRect(x - 4 * pop, y - 14 * pop, 8 * pop, 20 * pop, 4)
      .fill(color)
      .circle(x, y + 15 * pop, 5 * pop)
      .fill(color)
  }
}

/** Whoever is held goes this way, or the other one if that is pushed. */
export const drawAim = (floor: Graphics, { act, x, facing }: Fighter) => {
  if (act !== "hold") return
  for (const [width, color] of [
    [16, "#15121f"],
    [8, "#ff7a3d"],
  ] as const) {
    for (const far of [60, 92, 124]) {
      floor
        .moveTo(x + facing * far, -12)
        .lineTo(x + facing * (far + 20), 6)
        .lineTo(x + facing * far, 24)
    }
    floor.stroke({ width, color, cap: "round", join: "round" })
  }
}

/** A block is seen as an edge of light on the side that it covers. */
export const drawGuard = (g: Graphics, fighters: readonly Fighter[]) => {
  const guard = fighters.find(({ act }) => act === "guard")
  if (!guard) return
  const { x, facing, since } = guard
  const middle = facing > 0 ? 0 : Math.PI
  const grown = Math.min(1, since / 3)
  for (const [width, color] of [
    [13, "#15121f"],
    [7, BLOCK_IT],
  ] as const) {
    const wide = 0.95 * grown
    g.moveTo(
      x + Math.cos(middle - wide) * 48,
      -54 + Math.sin(middle - wide) * 66,
    )
    for (let i = -4; i <= 5; i += 1) {
      const angle = middle + (i / 5) * wide
      g.lineTo(x + Math.cos(angle) * 48, -54 + Math.sin(angle) * 66)
    }
    g.stroke({ width, color, cap: "round" })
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

/** The health of each enemy who has lost some, over their head. */
export const drawBars = (g: Graphics, fighters: readonly Fighter[]) => {
  for (const { x, height, kind, health, act } of fighters) {
    if (kind === "player" || health <= 0) continue
    // Nobody can hit them now, and they are among others.
    if (act === "held" || act === "down") continue
    const { tall, health: full } = BODIES[kind]
    if (health === full) continue
    const y = -height - tall - (kind === "mage" ? 60 : 28)
    g.roundRect(x - 31, y - 4, 62, 16, 6)
      .fill("#15121f")
      .rect(x - 27, y, 54, 8)
      .fill("#3b3350")
      .rect(x - 27, y, (54 * health) / full, 8)
      .fill("#8df06a")
  }
}

export const drawShots = (
  g: Graphics,
  shots: readonly Shot[],
  alpha: number,
  clock: number,
) => {
  for (const { x, way } of shots) {
    const at = x - way * SHOT.speed * (1 - alpha)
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
