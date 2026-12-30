import { Container, Graphics } from "pixi.js"
import { attackOf, BODIES, isSteady, type Fighter } from "../sim/fighter"
import { drawHero, heroPose } from "./hero"
import { drawKnight, knightPose } from "./knight"
import { drawMage, magePose } from "./mage"
import { createPen, type Pen } from "./pen"
import { mix, STAND, type Mood, type Pose } from "./pose"
import { BLOCK_IT } from "./signs"
import { drawSlime, slimePose } from "./slime"

/** How long somebody is drawn white after a blow. Then their pose is to be seen. */
const FLASH_STEPS = 3

/** One fighter on the screen, who goes smoothly from pose to pose. */
export type Figure = Readonly<{
  /** Follows a step. While all is stopped, only who was hit trembles. */
  step: (now: Fighter, mood: Omit<Mood, "walked">, isStopped: boolean) => void
  /** They were hit in this step. */
  flash: () => void
  /** `ink` is the one colour that all of them is drawn in, if it isn't null. */
  draw: (
    /** As they are in between two steps */
    now: Fighter,
    alpha: number,
    clock: number,
    ink: string | null,
    /** While the others fight on, the beaten ones fade away. */
    isFading: boolean,
  ) => void
  destroy: () => void
}>

const POSES = {
  player: heroPose,
  slime: slimePose,
  knight: knightPose,
  mage: magePose,
} as const

const drawBody = (pen: Pen, pose: Pose, fighter: Fighter, clock: number) => {
  if (fighter.kind === "slime") drawSlime(pen, pose, fighter)
  else if (fighter.kind === "knight") drawKnight(pen, pose, fighter)
  else if (fighter.kind === "mage") drawMage(pen, pose, fighter, clock)
  else drawHero(pen, pose, fighter, clock)
}

/** How much nearer to its pose a body gets in a step. A blow snaps. */
const quicknessOf = (fighter: Fighter): number => {
  const attack = attackOf(fighter)
  // All stops as a blow lands, so it has to be nearly there in its first step.
  if (attack && fighter.since === attack.windUp) return 0.83
  if (attack) return fighter.since > attack.windUp ? 0.7 : 0.4
  return fighter.act === "stunned" || fighter.act === "guard" ? 0.6 : 0.3
}

export const createFigure = (parent: Container, first: Fighter): Figure => {
  const g = new Graphics()
  const turning = new Container()
  turning.addChild(g)
  parent.addChild(turning)
  // The small ones are in front of the tall ones, and the player of them all.
  const depth = first.kind === "player" ? 1000 : 500 - BODIES[first.kind].tall
  const middle = BODIES[first.kind].tall / 2

  let goal: Pose = STAND
  let poses: Readonly<{ before: Pose; now: Pose }> = {
    before: STAND,
    now: STAND,
  }
  let walked = 0
  let flashing = 0
  let tremble = 0
  let isStruck = false
  /** They were hit by the blow that all else is dark for. */
  let isLit = false

  return {
    step(now, mood, isStopped) {
      // They tremble for as long as all is stopped.
      tremble = isStopped && isStruck ? -Math.sign(tremble || 1) * 4 : 0
      if (!isStopped) isStruck = false
      flashing = Math.max(0, flashing - 1)
      if (isStopped) {
        poses = { before: poses.now, now: poses.now }
        return
      }
      if (now.act === "free") walked += Math.abs(now.vx)
      goal = POSES[now.kind](now, { ...mood, walked })
      poses = {
        before: poses.now,
        now: mix(poses.now, goal, quicknessOf(now)),
      }
    },
    flash() {
      flashing = FLASH_STEPS
      isStruck = true
      isLit = true
      poses = { before: poses.now, now: goal }
    },
    draw(now, alpha, clock, ink, isFading) {
      const pose = mix(poses.before, poses.now, alpha)
      if (ink === null) isLit = flashing > 0
      turning.position.set(now.x + tremble, -now.height - middle)
      turning.rotation = -pose.roll * now.facing
      const lying = Math.min(1, Math.abs(pose.roll) / 1.5)
      // Lying down, their back is on the floor, and nearly so as they fall.
      const isFalling = now.act === "flung" || now.act === "down"
      const low = isFalling ? Math.max(0, 1 - now.height / 60) : 0
      turning.y += (middle - 34) * lying * low
      turning.scale.set(now.facing / Math.sqrt(pose.stretch), pose.stretch)
      if (now.kind === "slime") turning.scale.set(now.facing, 1)
      else turning.y += middle * (1 - pose.stretch) * (1 - lying)
      g.y = middle
      g.clear()
      // Nothing stops them now: that is to be seen on all of them.
      const edge = isSteady(now) ? BLOCK_IT : undefined
      // White too while the others are dark, so that the blow is to be seen
      const isWhite = flashing > 0 || (ink !== null && isLit)
      const flash = isWhite ? "#ffffff" : ink
      drawBody(createPen(g, flash, edge), pose, now, clock)
      const isBeaten = now.health === 0 && now.act === "down"
      // Whoever hits just now is in front, but for the mage: it is his shot that hits.
      // Before and after, the player is, to see what they do themselves.
      const attack = now.kind === "mage" ? null : attackOf(now)
      const since = attack ? now.since - attack.windUp : -1
      const isHitting = attack !== null && since >= 0 && since < attack.active
      turning.zIndex = isBeaten ? 0 : isHitting ? 2000 : depth
      const isBlinking =
        now.kind === "player" && now.grace > 0 && now.act !== "letGo" && !ink
      turning.tint =
        isBlinking && Math.floor(clock / 4) % 2 === 0 ? "#b9a8ff" : "#ffffff"
      // Whoever is beaten is soon out of the way of the others.
      if (isBeaten && (isFading || turning.alpha < 1)) {
        turning.alpha = Math.max(0, 1 - Math.max(0, now.since - 26) / 22)
      }
    },
    destroy: () => turning.destroy({ children: true }),
  }
}
