import { ATTACKS, BODY, MOST_LIGHTS } from "../sim/attacks"
import { attackOf, BODIES, isSteady, type Fighter } from "../sim/fighter"
import type { Landing } from "../sim/hits"
import { LAST_FIGHT } from "../sim/fights"
import { AFTERWARDS, LAST_STOP, type State } from "../sim/rules"
import type { Backdrop } from "./backdrop"
import { INTO, type Camera } from "./camera"
import { isBouncing } from "./gloat"
import { STARTLED } from "./saying"
import type { Effects } from "./effects"
import type { Numbers } from "./numbers"
import { SOUNDS } from "./sounds"

/** After a while, the winners are only to be seen. */
const QUIET = 330
/** The calm that is left as one sees the health that was given back */
const GIVEN_AT = 22

/** What is seen and heard of what happened in a step. */
export const createReactions = (
  effects: Effects,
  camera: Camera,
  backdrop: Backdrop,
  numbers: Numbers,
) => {
  /** How much health was given back for this fight */
  let given = 0

  /** What is heard of all blows in one step: each sound once, or it would be loud. */
  const heard = new Set<() => void>()

  const onLanding = (
    { how, on, x, height, way, isBlocked }: Landing,
    struck: Fighter | undefined,
  ) => {
    const y = -height
    if (isBlocked) {
      effects.ring(x, y, 62, "#9fe8ff")
      effects.sparks(x, y, -way, 9, "#9fe8ff")
      camera.jolt(0.35, way)
      heard.add(SOUNDS.block)
      return
    }
    if (how === "body") {
      effects.star(x, y, 120, "#ffffff")
      effects.ring(x, y, 190, "#ffcf5c")
      effects.ring(x, y, 110, "#ff7a3d")
      effects.sparks(x, y, way, 34, "#ffcf5c")
      camera.jolt(1.5, way)
      camera.closeUp(0.24, x, y)
      backdrop.show({
        at: { x, y },
        color: "#5a2f86",
        ray: "#ffcf5c",
        steps: BODY.stop + 6,
      })
      heard.add(SOUNDS.crash)
      return
    }
    if (struck && isSteady(struck)) {
      // It did nothing to stop them, and must not look as if it had.
      effects.sparks(x, y, -way, 5, "#8d80ac")
      heard.add(SOUNDS.shrug)
      return
    }
    const isBig = ATTACKS[how].lift > 0
    const color = on === 0 ? "#ff4f5e" : how === "cast" ? "#ff6fd0" : "#ffcf5c"
    // A kick has the weight of the body behind it, but nobody flies from it.
    const isKick = how === "kick"
    const size = isBig ? 1 : isKick ? 0.76 : 0.54
    effects.star(x, y, 88 * size, "#ffffff")
    effects.star(x, y, 58 * size, color)
    effects.sparks(x, y, way, isBig ? 22 : isKick ? 14 : 9, color)
    if (isBig) {
      effects.ring(x, y, 120, color)
      camera.closeUp(0.07, x, y)
    }
    camera.jolt(isBig ? 1 : isKick ? 0.6 : 0.3, way)
    if (on === 0) {
      heard.add(SOUNDS.hurt)
      camera.jolt(isBig ? 1.1 : 0.7, way)
    }
    if (isBig) heard.add(SOUNDS.heavy)
    else if (isKick) heard.add(SOUNDS.kick)
    else if (on !== 0) heard.add(SOUNDS.light)
  }

  const onAttack = (fighter: Fighter, lights: number) => {
    const attack = attackOf(fighter)
    if (!attack) return
    const { act, since, x, facing, height } = fighter
    const isQuick = act === "light" || act === "kick" || act === "throw"
    if (isQuick && since === attack.windUp - 3) SOUNDS.whoosh()
    if ((act === "heavy" || act === "swing") && since === attack.windUp - 6) {
      SOUNDS.bigWhoosh()
    }
    if (since !== attack.windUp) return
    const y = -height
    if (act === "light") {
      if (lights === MOST_LIGHTS) {
        effects.swoosh(
          x + facing * 14,
          y - 70,
          facing,
          66,
          -1.2,
          0.9,
          "#fff3d6",
        )
      }
    }
    if (act === "heavy") {
      effects.swoosh(x, y - 60, facing, 116, 2.6, -0.25, "#ffb27a")
      effects.dust(x - facing * 20, 5)
    }
    if (act === "swing") {
      effects.swoosh(x + facing * 10, y - 62, facing, 124, 2.1, -0.5, "#eef4ff")
      effects.dust(x + facing * 96, 10)
      camera.jolt(0.5, 0)
    }
    if (act === "lunge") {
      SOUNDS.jump()
      effects.dust(x - facing * 20, 8)
    }
    if (act === "cast") SOUNDS.shoot()
  }

  const onChange = (was: Fighter, now: Fighter) => {
    const lost = was.health - now.health
    // The blow that beats somebody takes only what was left: that needs no number.
    if (lost > 0 && now.health > 0) {
      const y = -now.height - BODIES[now.kind].tall
      const color = now.kind === "player" ? "#ff6b78" : "#fff3d6"
      const isShrugged = isSteady(now)
      // Aside, on the way the blow went, so that no mark is hidden by it
      const way = isShrugged ? -now.facing : Math.sign(now.vx) || -now.facing
      const x = now.x + way * 62
      // It didn't stop them, so it isn't celebrated with the row it ends.
      if (isShrugged) {
        numbers.say(String(lost), x, y, "#b3a9cc", 0.65)
      } else numbers.lost(now.id, lost, x, y, color)
    }
    if (was.height > 0 && now.height === 0) {
      const isFall = now.act === "down"
      effects.dust(now.x, isFall ? 14 : 5)
      if (isFall) {
        SOUNDS.land()
        camera.jolt(0.45, 0)
      }
    }
    if (now.act === "flung" && now.kind !== "player") {
      const y = -now.height - BODIES[now.kind].tall / 2
      effects.streak(now.x, y - 16, now.vx, -now.rise, "#fff3d6")
      effects.streak(now.x, y + 18, now.vx, -now.rise, "#ffcf5c")
    }
    if (was.hasShield && !now.hasShield) {
      effects.shield(now.x, -now.height - 60, -Math.sign(now.vx))
      SOUNDS.clang()
    }
    if (was.act === now.act) return
    if (now.act === "lunge" || now.act === "swing" || now.act === "cast") {
      SOUNDS.warn[now.act]()
    }
    if (now.act === "hold") SOUNDS.grab()
    if (now.act === "letGo") {
      SOUNDS.letGo()
      camera.jolt(0.6, now.facing)
    }
    if (was.height === 0 && now.height > 0 && now.act === "free") SOUNDS.jump()
  }

  return (before: State, now: State, isNew: boolean) => {
    if (isNew) {
      given = now.player.health - before.player.health
      SOUNDS.begin()
      return
    }
    if (now.calm === GIVEN_AT && before.calm !== GIVEN_AT && given > 0) {
      const y = -BODIES.player.tall - 20
      numbers.say(`+${given}`, now.player.x, y, "#8df06a", 1)
    }
    heard.clear()
    now.landed.forEach((landing) =>
      onLanding(
        landing,
        now.enemies.find(({ id }) => id === landing.on),
      ),
    )
    // One big blow at a time is loud enough.
    if (heard.has(SOUNDS.crash)) {
      heard.delete(SOUNDS.heavy)
      heard.delete(SOUNDS.block)
    }
    // The last blow has a sound of its own, and with both it would be too loud.
    if (now.decided !== 1) heard.forEach((play) => play())
    if (before.stop > 0) return
    const was = [before.player, ...before.enemies]
    const are = [now.player, ...now.enemies]
    are.forEach((each, i) => {
      onAttack(each, now.hands.lights)
      onChange(was[i], each)
    })
    if (now.decided === 1) {
      const [last] = now.landed
      const at = { x: last?.x ?? now.player.x, y: -(last?.height ?? 60) }
      camera.closeUp(0.45, at.x, at.y)
      const isWon = now.player.health > 0
      SOUNDS.lastBlow()
      numbers.clear()
      backdrop.show({
        at,
        color: isWon ? "#ff7a3d" : "#a3203a",
        ray: isWon ? "#ffcf5c" : "#ff4f5e",
        steps: LAST_STOP + 8,
      })
    }
    // Once the picture moves again: both at once would be too loud.
    if (now.decided === 2 && now.player.health === 0) SOUNDS.beaten()
    const isLost = now.player.health === 0
    // The mage has fireworks for such an evening, and a slime its fun.
    if (isLost && now.decided > 60) {
      const mage = now.enemies.find(
        ({ kind, health }) => kind === "mage" && health > 0,
      )
      if (mage && now.decided % 42 === 0) {
        const [x, y] = [mage.x + Math.sin(now.decided) * 90, -176]
        const color = now.decided % 84 === 0 ? "#ff6fd0" : "#ffcf5c"
        effects.ring(x, y, 62, color)
        effects.sparks(x, y, 1, 9, color)
        effects.sparks(x, y, -1, 9, color)
      }
      const slime = now.enemies.find(({ kind }) => kind === "slime")
      if (slime && isBouncing(slime, now.decided)) {
        effects.dust(now.player.x, 4)
        if (now.decided < QUIET) SOUNDS.jump()
      }
    }
    const isLast = now.fight === LAST_FIGHT
    if (now.decided > 0 && now.player.health > 0) {
      SOUNDS.fanfare(now.decided, isLast)
      if (isLast) return
      if (now.decided === STARTLED) {
        const y = -BODIES.player.tall - 60
        numbers.say("!", now.player.x, y, "#ffffff", 1.8)
        SOUNDS.startled()
      }
      if (now.decided === AFTERWARDS - INTO) SOUNDS.intoBattle()
    }
  }
}
