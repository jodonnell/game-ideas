import { Container, Graphics } from "pixi.js"
import type { View } from "@/src/session/game"
import { FIELD } from "@/src/sim/field"
import type { Vector } from "@/src/sim/input"
import { createArena } from "./look/arena"
import { BREAK_STEPS, createBossLook, seesSomebody } from "./look/boss"
import { COLORS } from "./look/colors"
import { createHud } from "./look/hud"
import { SPOUT } from "./look/mill"
import { createMusic } from "./look/music"
import { createSpring, smooth } from "./look/motion"
import { show } from "./look/show"
import { createPieces } from "./look/pieces"
import { createPlayerLook } from "./look/player"
import { createSigns } from "./look/signs"
import { createSounds } from "./look/sounds"
import { createSparks } from "./look/sparks"
import { FLOOR, PLATFORMS } from "./sim/arena"
import {
  BOSS,
  damageOf,
  eyeHeight,
  hasBounced,
  hasCrashed,
  hasEntered,
  hasSlammed,
  isAngry,
  isBreaking,
  LANDED_STEPS,
  PEEK,
  peeksFor,
} from "./sim/boss"
import { FIRE_STEPS, hasJumped, hasLanded } from "./sim/player"
import { hitsOn, type State } from "./sim/rules"
import { STONE } from "./sim/stones"
import { WAVE_SPEED } from "./sim/waves"

/** A bit of the boss breaks off each time it lost this much, or a large one. */
const CHIP_HEALTH = BOSS.health / 12
const SLAB_HEALTH = BOSS.health / 4

const UP = -Math.PI / 2
const PLAYER_MIDDLE = 36
/** How far they run from one footstep to the next that is heard. */
const FOOTSTEP = 64
/** Higher up than this, jumping over a shockwave is nothing special. */
const NEAR_WAVE = 160
/** The same for the boss, from its edge. */
const NEAR_BOSS = 110

/** Once the morning has come. */
const BIRDS_AT: readonly number[] = [170, 210, 236]
/** How much closer one is to the boss just before it breaks. */
const CLOSER = 0.45
/** In so many steps after that, one is back where one was. */
const BACK_STEPS = 14

/** How dark the room is once the boss is about to break. */
const DUSK = 0.22

/** Whether something is in the flour that runs out of the spout. */
const isInFlour = ({ x, y }: Vector) =>
  Math.abs(x - SPOUT.x) < 30 && y > SPOUT.y

/** What the boss looks at: the player, or the next of its stones to land. */
const lookedAt = ({ boss, player, stones }: State): Vector => {
  const isWaiting = boss.attack === "stones" && boss.act === "attack"
  const [lowest] = stones.toSorted((a, b) => b.y - a.y)
  if (isWaiting && lowest) return lowest
  // Once the player is beaten, that is their cap.
  return { x: player.x, y: player.y - PLAYER_MIDDLE }
}

export const createView = (field: Container): View<State> => {
  const world = new Container()
  const arena = createArena()
  const boss = createBossLook()
  const pieces = createPieces()
  const signs = createSigns()
  const player = createPlayerLook()
  const sparks = createSparks()
  const sounds = createSounds()
  const music = createMusic()
  const hud = createHud()
  const flash = new Graphics()
    .rect(0, 0, FIELD.width, FIELD.height)
    .fill(COLORS.white)
  show(flash, 0)
  /** Where the player was just hit. */
  const blow = new Graphics()
    .star(0, 0, 9, 92, 46)
    .fill(COLORS.danger)
    .star(0, 0, 9, 64, 32)
    .fill(COLORS.dangerLight)
  blow.scale.set(0)
  /** Where a shot just hit. */
  const splash = new Graphics()
    .star(0, 0, 6, 26, 10)
    .fill(COLORS.white)
    .stroke({ color: COLORS.player, width: 5, join: "round" })
  splash.scale.set(0)
  /** All goes dark behind the boss as it breaks. */
  const dark = new Graphics()
    .rect(-60, -60, FIELD.width + 120, FIELD.height + 120)
    .fill(COLORS.outline)
  world.addChild(
    arena.view,
    dark,
    signs.warnings,
    pieces.view,
    // Behind the boss, so that nothing flies in front of its face.
    sparks.view,
    boss.view,
    splash,
    blow,
    signs.view,
    player.view,
  )
  field.addChild(world, flash, hud.view)

  /** How far the player goes down with a platform. */
  const ride = createSpring(0)

  /** The steps in which things moved. */
  let time = 0
  /** All steps, also those in which everything stood still. */
  let steps = 0
  /** From 0 to 1. */
  let shake = 0
  let dusk = 0
  const shakeBy = (amount: number) => {
    shake = Math.min(1, Math.max(shake, amount))
  }

  const dust = (
    x: number,
    y: number,
    count: number,
    angle: number,
    speed: number,
  ) =>
    sparks.burst({
      x,
      y,
      count,
      angle,
      spread: 0.9,
      speed,
      size: 11,
      life: 34,
      gravity: 0.05,
      color: COLORS.floorTop,
    })
  const chips = (x: number, y: number, count: number, speed: number) =>
    sparks.burst({
      x,
      y,
      count,
      speed,
      size: 13,
      life: 60,
      color: COLORS.stone,
    })

  /** Which way the player ran in the last step, or 0. */
  let ranTo = 0
  /** How far they ran since the last footstep. */
  let ran = 0
  const showShots = (before: State, now: State) => {
    if (now.player.untilShot === FIRE_STEPS) {
      sounds.play("shoot")
    }
    if (now.boss.health === before.boss.health) return
    const hits = hitsOn(now.boss, before.bullets)
    // A shot in the eye takes more than one, if there is more than one left.
    const isInEye =
      before.boss.health - now.boss.health > hits.length ||
      (now.boss.health === 0 &&
        hits.some((bullet) => damageOf(bullet, now.boss) > 1))
    for (const bullet of hits) {
      const { x, y, direction } = bullet
      sounds.play(isInEye ? "eyeHit" : "hit")
      if (isInEye) {
        const eye = { x: now.boss.x, y: eyeHeight(before.boss) }
        shakeBy(0.55)
        sparks.burst({
          ...eye,
          count: 26,
          speed: 21,
          size: 14,
          life: 34,
          color: COLORS.playerLight,
        })
        sparks.ring({
          ...eye,
          life: 14,
          size: 215,
          color: COLORS.player,
          width: 22,
        })
      }
      const angle = direction > 0 ? Math.PI : 0
      splash.position.set(x, y)
      splash.rotation = steps
      splash.scale.set(1)
      boss.push(direction, isInEye ? 16 : 8)
      const hasLost = (part: number) =>
        Math.ceil(now.boss.health / part) < Math.ceil(before.boss.health / part)
      if (hasLost(CHIP_HEALTH)) {
        const size = hasLost(SLAB_HEALTH) ? "large" : "small"
        boss.chip({ x: x - now.boss.x, y: y - now.boss.y }, size)
        pieces.breakOff({ x, y }, direction, size)
        chips(x, y, 10, 10)
        // As it gets angry or breaks, that is loud enough.
        if (before.stopped === now.stopped) {
          sounds.play(size === "large" ? "crash" : "chip")
        }
        if (size === "large") {
          shakeBy(0.6)
          chips(x, y, 24, 16)
        }
      }
      sparks.burst({
        x,
        y,
        count: 7,
        angle,
        spread: 1.3,
        speed: 13,
        size: 10,
        life: 20,
        color: COLORS.player,
      })
    }
  }

  const showPlayer = (before: State, now: State) => {
    const { x, y } = now.player
    if (now.player.health < before.player.health) {
      if (now.player.health === 0) {
        sounds.play("lost")
        sparks.burst({
          x,
          y: y - PLAYER_MIDDLE,
          count: 50,
          speed: 17,
          size: 13,
          life: 80,
          color: COLORS.player,
        })
      }
      sounds.play("hurt")
      blow.position.set(x, y - PLAYER_MIDDLE)
      blow.rotation = steps
      blow.scale.set(1)
      sounds.play("laugh")
      boss.gloat()
      shakeBy(0.75)
      sparks.burst({
        x,
        y: y - PLAYER_MIDDLE,
        count: 10,
        speed: 12,
        size: 11,
        life: 40,
        color: COLORS.player,
      })
    }
    const way = Math.sign(x - before.player.x)
    const isMoving = way !== 0 || y !== before.player.y
    const middle = { x, y: y - PLAYER_MIDDLE }
    if (isMoving && isInFlour(middle) && now.boss.health > 0) {
      sparks.burst({
        ...middle,
        count: 3,
        angle: way < 0 ? Math.PI + 0.5 : -0.5,
        spread: 1.1,
        speed: 6,
        size: 9,
        life: 40,
        gravity: 0.1,
        color: COLORS.moon,
      })
    }
    if (isMoving) arena.brush(middle, way)
    if (now.player.isStanding && way !== 0 && way !== ranTo) {
      // They push off as they set out or turn round.
      dust(x - way * 14, y, 4, way > 0 ? Math.PI + 0.4 : -0.4, 5)
    }
    ranTo = way
    ran =
      now.player.isStanding && way !== 0
        ? ran + Math.abs(x - before.player.x)
        : 0
    if (ran > FOOTSTEP) {
      ran = 0
      sounds.play("foot")
      dust(x - way * 12, y, 1, way > 0 ? Math.PI + 0.5 : -0.5, 2.5)
    }
    if (hasJumped(before.player, now.player)) {
      sounds.play("jump")
      dust(x, y, 5, UP, 3)
    }
    if (now.player.health > 0 && hasLanded(before.player, now.player)) {
      arena.land(now.player)
      sounds.play("land")
      if (y < FLOOR) {
        // The boards creak, and flour falls through them.
        sounds.play("creak")
        sparks.burst({
          x,
          y: y + 34,
          count: 14,
          angle: -UP,
          spread: 1.3,
          speed: 2.5,
          size: 8,
          life: 46,
          gravity: 0.08,
          color: COLORS.moon,
        })
      }
      dust(x - 8, y, 4, Math.PI, 3)
      dust(x + 8, y, 4, 0, 3)
    }
  }

  /** Something dangerous has just gone past the player, close by. */
  const showDodge = (before: State, now: State) => {
    const { x, y, safe, health, isStanding } = now.player
    if (safe > 0 || health === 0 || now.boss.health === 0) return
    // To stand on a platform is safe, but nothing special.
    if (isStanding && y !== FLOOR) return
    const hasPassed = (from: number, to: number) =>
      from !== to && before.player.x < from !== x < to
    const { boss } = now
    const isRollingBy =
      boss.act === "attack" &&
      boss.attack === "roll" &&
      Math.abs(boss.y - y + PLAYER_MIDDLE) < BOSS.reach + NEAR_BOSS
    const isWaveNear = y > FLOOR - NEAR_WAVE
    const isDodged =
      (isRollingBy && hasPassed(before.boss.x, boss.x)) ||
      (isWaveNear &&
        now.waves.some((wave) =>
          hasPassed(wave.x - wave.direction * WAVE_SPEED, wave.x),
        ))
    if (!isDodged) return
    sounds.play("dodge")
    sparks.ring({
      x,
      y: y - PLAYER_MIDDLE,
      life: 16,
      size: 74,
      color: COLORS.player,
      width: 9,
    })
    sparks.burst({
      x,
      y: y - PLAYER_MIDDLE,
      count: 9,
      speed: 8,
      size: 9,
      life: 26,
      gravity: 0,
      color: COLORS.playerLight,
    })
  }

  const slam = (x: number, amount: number) => {
    sounds.play("slam")
    shakeBy(amount)
    pieces.shakeUp()
    arena.shakeUp(amount)
    arena.crack(x, amount)
    // Along the floor, to both sides.
    dust(x - 60, FLOOR, 30, Math.PI + 0.1, 24)
    dust(x + 60, FLOOR, 30, -0.1, 24)
    chips(x, FLOOR, 12, 11)
    sparks.ring({
      x,
      y: FLOOR,
      life: 24,
      size: 280,
      color: COLORS.floorTop,
      width: 16,
    })
  }

  const showBoss = (before: State, now: State) => {
    const { boss: last } = before
    const { boss: next } = now
    const { x, y, facing } = next
    if (last.health > 0 && next.health === 0) {
      sounds.play("slam")
      show(flash, 0.25)
      shakeBy(1)
      return
    }
    if (next.health === 0) {
      const { stepsOver } = now
      if (stepsOver === 1) {
        sounds.hush()
        sounds.play("breaking")
      }
      if (stepsOver < BREAK_STEPS) {
        shakeBy(0.15 + (0.5 * stepsOver) / BREAK_STEPS)
        if (stepsOver % 6 === 0) chips(x, y, 5, 12)
      }
      if (BIRDS_AT.includes(stepsOver)) sounds.play("bird")
      if (stepsOver === BREAK_STEPS) {
        sounds.play("broken")
        sounds.play("won")
        show(flash, 0.75)
        shakeBy(1)
        pieces.breakUp(next)
        chips(x, y, 90, 24)
        sparks.burst({
          x,
          y,
          count: 60,
          speed: 20,
          size: 12,
          life: 70,
          color: COLORS.dangerLight,
        })
        sparks.ring({
          x,
          y,
          life: 45,
          size: 900,
          color: COLORS.dangerLight,
          width: 60,
        })
        sparks.ring({
          x,
          y,
          life: 30,
          size: 420,
          color: COLORS.white,
          width: 40,
        })
      }
      return
    }
    if (hasEntered(last, next)) slam(x, 1)
    if (peeksFor(next) > 0) {
      if (peeksFor(next) === PEEK.steps - PEEK.comes) sounds.play("peek")
      if (seesSomebody(next) && !seesSomebody(last)) sounds.play("sees")
    } else if (next.act === "enter" && next.stepsLeft > LANDED_STEPS) {
      // Something heavy is above.
      if (next.stepsLeft === LANDED_STEPS + 33) sounds.play("coming")
      if (time % 3 === 0) {
        dust(x + (Math.random() * 2 - 1) * BOSS.reach, 0, 2, -UP, 7)
      }
    }
    if (next.act === "enter" && next.stepsLeft === 38) sounds.play("roar")
    if (hasSlammed(last, next)) slam(x, 0.8)
    if (hasBounced(last)) slam(x, 0.55)
    if (isAngry(next) && !isAngry(last)) {
      sounds.play("roar")
      shakeBy(0.9)
      chips(x, y, 40, 15)
      sparks.ring({
        x,
        y,
        life: 24,
        size: 420,
        color: COLORS.white,
        width: 10,
      })
    }
    if (hasCrashed(last, next)) {
      if (!hasBounced(last)) sounds.play("crash")
      shakeBy(0.7)
      chips(x + last.facing * BOSS.reach, y, 16, 10)
      // The wall is full of old flour.
      sparks.burst({
        x: x + last.facing * BOSS.reach,
        y: y - 20,
        count: 22,
        speed: 7,
        size: 17,
        life: 60,
        gravity: 0.02,
        color: COLORS.moon,
      })
    }
    if (next.act === "sign" && last.act !== "sign") {
      if (next.attack === "roll") {
        sounds.play(next.isAgain ? "leapSign" : "roll")
      }
      if (next.attack === "leap") sounds.play("leapSign")
      if (next.attack === "stones") sounds.play("stones")
    }
    if (
      next.attack === "leap" &&
      next.act === "attack" &&
      last.act === "sign"
    ) {
      sounds.play("leap")
      dust(x, FLOOR, 14, UP, 8)
    }
    if (next.attack === "roll" && !next.isAgain && next.act !== "rest") {
      const isLate = next.act === "attack" || next.stepsLeft < 26
      if (isLate && time % 2 === 0) {
        const back = facing > 0 ? Math.PI + 0.5 : -0.5
        dust(x - facing * 30, FLOOR, 2, back, 10)
        // Stone grinds on stone.
        sparks.burst({
          x: x - facing * 12,
          y: FLOOR - 4,
          count: 2,
          angle: back,
          spread: 0.5,
          speed: 16,
          size: 6,
          life: 18,
          color: COLORS.eye,
        })
      }
    }
    if (isAngry(next) && time % 5 === 0) {
      sparks.burst({
        x: x + (Math.random() * 2 - 1) * 50,
        y: y - 30,
        count: 1,
        speed: 2,
        spread: 0.4,
        size: 9,
        life: 50,
        gravity: -0.04,
        color: COLORS.danger,
      })
    }
  }

  const showStones = (before: State, now: State) => {
    if (now.boss.health === 0) {
      for (const { x, y } of before.waves) dust(x, y, 12, UP, 8)
    }
    for (const { x, y } of now.stones) {
      for (const platform of PLATFORMS) {
        const isOver = x > platform.x && x < platform.x + platform.width
        const last = before.stones.find((each) => each.x === x)
        if (!isOver || !last) continue
        const isThrough = last.y < platform.y && y >= platform.y
        if (!isThrough) continue
        sparks.burst({
          x,
          y: platform.y,
          count: 9,
          speed: 8,
          size: 10,
          life: 40,
          color: COLORS.wood,
        })
        sounds.play("land")
      }
    }
    if (now.stones.length >= before.stones.length) return
    for (const { x, y } of before.stones) {
      if (now.stones.some((each) => each.x === x)) continue
      chips(x, y + STONE.reach / 2, 8, 8)
      if (now.boss.health > 0) dust(x, FLOOR, 5, UP, 5)
    }
    sounds.play("stoneBreaks")
    boss.jolt()
    shakeBy(0.4)
  }

  return {
    onStep(before, now) {
      steps += 1
      shake = Math.max(0, shake - 0.035)
      show(flash, flash.alpha * 0.86)
      sounds.step()
      music.step(now)
      hud.onStep(now)
      if (before.stopped > 0) return
      splash.scale.set(Math.max(0, splash.scale.x - 0.2))
      blow.scale.set(Math.max(0, blow.scale.x - 0.12))
      showShots(before, now)
      showPlayer(before, now)
      showDodge(before, now)
      showBoss(before, now)
      showStones(before, now)
      time += 1
      const hasBroken = now.boss.health === 0 && now.stepsOver >= BREAK_STEPS
      player.onStep(before.player, now.player, hasBroken)
      boss.onStep(
        before.boss,
        now.boss,
        lookedAt(now),
        now.player.health === 0,
        time,
      )
      arena.onStep(now.boss, hasBroken)
      const stands = now.player.isStanding && now.player.health > 0
      ride.goTo(stands ? arena.sunkAt(now.player) : 0, stands ? 0.7 : 0.15)
      if (isBreaking(now.boss)) dusk = Math.min(DUSK, dusk + 0.02)
      pieces.step(now.player)
      sparks.step()
    },
    draw(before, now, alpha) {
      const at = before.stopped > 0 ? time : time - 1 + alpha
      const part = before.stopped > 0 ? 1 : alpha
      const breaking =
        now.boss.health === 0
          ? Math.min(1, (now.stepsOver + part) / BREAK_STEPS)
          : 0
      arena.draw(part, at)
      const lost =
        now.player.health === 0 ? Math.min(1, (now.stepsOver + part) / 60) : 0
      const darkness =
        breaking < 1
          ? Math.max(Math.min(0.8, 2.4 * breaking), 0.55 * lost, dusk)
          : 0
      show(dark, darkness)
      boss.draw(before.boss, now.boss, part, at, breaking)
      pieces.draw(now.player, part)
      signs.draw(before, now, part, at)
      player.draw(before.player, now.player, part, at)
      player.view.y = ride.at(part)
      sparks.draw(part)
      hud.draw(now, at)
      const shaken = shake ** 2 * 22
      const shaking = steps + alpha
      // One comes closer to what is about to break, and is thrown back.
      const since = Math.max(0, now.stepsOver + part - BREAK_STEPS)
      const near =
        now.boss.health > 0
          ? 0
          : smooth(breaking) * Math.max(0, 1 - since / BACK_STEPS)
      const size = 1 + CLOSER * near
      // With that in the middle, but never past the edges of the field.
      const seen = (middle: number, whole: number) =>
        Math.max(whole * (1 - size), Math.min(0, whole / 2 - middle * size))
      world.scale.set(size)
      world.position.set(
        seen(now.boss.x, FIELD.width) + Math.sin(shaking * 1.9) * shaken,
        seen(now.boss.y, FIELD.height) + Math.sin(shaking * 2.7 + 1) * shaken,
      )
    },
  }
}
