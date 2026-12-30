/** What a blow does to whoever it lands on. */
export type Blow = Readonly<{
  damage: number
  /** How long they can do nothing. */
  stun: number
  /** How fast they are driven back. */
  push: number
  /** How fast they go up, off their feet. With 0, they stay standing. */
  lift: number
  /** How long everything stops as it lands. */
  stop: number
}>

/** It is wound up, then it hits for a moment, then they recover from it. */
type Attack = Blow &
  Readonly<{
    windUp: number
    active: number
    recover: number
    /** How far it hits, from the middle of whoever does it. */
    reach: number
    /** Between which heights it hits, from their feet. */
    low: number
    high: number
    /** How fast they step into it as it begins. */
    into: number
    /** How far they go in a step while it hits. */
    dash: number
    /** How fast they leave the floor for it. With 0, they stay on it. */
    leap: number
  }>

/** Most are done standing. */
const STANDING = { into: 0, dash: 0, leap: 0 }

export type AttackName =
  "light" | "heavy" | "kick" | "throw" | "lunge" | "swing" | "cast"

export const ATTACKS: Readonly<Record<AttackName, Attack>> = {
  light: {
    ...STANDING,
    into: 4.5,
    windUp: 4,
    active: 3,
    recover: 23,
    reach: 82,
    low: 30,
    high: 80,
    damage: 5,
    stun: 16,
    push: 4,
    lift: 0,
    stop: 4,
  },
  heavy: {
    ...STANDING,
    into: 6,
    windUp: 14,
    active: 4,
    recover: 14,
    reach: 108,
    low: 10,
    high: 110,
    damage: 15,
    stun: 0,
    push: 9,
    lift: 7,
    stop: 9,
  },
  // It hits until they land.
  kick: {
    ...STANDING,
    windUp: 4,
    active: 60,
    recover: 0,
    reach: 62,
    low: -10,
    high: 50,
    damage: 4,
    stun: 24,
    push: 4,
    lift: 0,
    stop: 5,
  },
  // It grabs whom it reaches. The blow is for when they are let go.
  throw: {
    ...STANDING,
    into: 4,
    windUp: 7,
    active: 4,
    recover: 22,
    reach: 66,
    low: 20,
    high: 80,
    damage: 12,
    stun: 0,
    push: 17,
    lift: 1,
    stop: 5,
  },
  // It hits until they land.
  lunge: {
    windUp: 34,
    active: 23,
    recover: 36,
    reach: 36,
    low: 0,
    high: 50,
    damage: 16,
    stun: 22,
    push: 8,
    lift: 0,
    stop: 7,
    into: 0,
    dash: 14,
    leap: 9,
  },
  swing: {
    ...STANDING,
    windUp: 40,
    active: 5,
    recover: 36,
    reach: 112,
    low: 0,
    high: 90,
    damage: 24,
    stun: 0,
    push: 8,
    lift: 7,
    stop: 10,
  },
  // It lets a shot go. The blow is what that does.
  cast: {
    ...STANDING,
    windUp: 46,
    active: 1,
    recover: 34,
    reach: 0,
    low: 0,
    high: 0,
    damage: 13,
    stun: 18,
    push: 5,
    lift: 0,
    stop: 6,
  },
}

export const SHOT = { speed: 8, radius: 14, height: 60 } as const

/** For how long everything stops as a blow is blocked. */
export const BLOCK_STOP = 6
/** For how long a slime is dazed that ran into a block. */
export const DAZED = 46

/** What somebody who flies does to those in their way, and to themselves. */
export const BODY: Blow = { damage: 16, stun: 0, push: 9, lift: 8, stop: 12 }

/** This long before their attack hits, only somebody who flies into an enemy stops them. */
export const STEADY = 22

/** How many light ones can follow each other. */
export const MOST_LIGHTS = 3
