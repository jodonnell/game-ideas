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
  }>

export type AttackName = "light" | "heavy" | "kick" | "throw"

export const ATTACKS: Readonly<Record<AttackName, Attack>> = {
  light: {
    windUp: 4,
    active: 3,
    recover: 16,
    reach: 82,
    low: 30,
    high: 80,
    damage: 5,
    stun: 20,
    push: 3,
    lift: 0,
    stop: 4,
  },
  heavy: {
    windUp: 16,
    active: 4,
    recover: 20,
    reach: 108,
    low: 10,
    high: 110,
    damage: 14,
    stun: 0,
    push: 11,
    lift: 7,
    stop: 9,
  },
  // It hits until they land.
  kick: {
    windUp: 4,
    active: 60,
    recover: 0,
    reach: 62,
    low: -10,
    high: 50,
    damage: 7,
    stun: 24,
    push: 4,
    lift: 0,
    stop: 5,
  },
  // It grabs whom it reaches. The blow is for when they are let go.
  throw: {
    windUp: 5,
    active: 4,
    recover: 22,
    reach: 66,
    low: 20,
    high: 80,
    damage: 10,
    stun: 0,
    push: 15,
    lift: 5,
    stop: 5,
  },
}

/** What somebody who flies does to those in their way, and to themselves. */
export const BODY: Blow = { damage: 12, stun: 0, push: 9, lift: 8, stop: 12 }

/** How many light ones can follow each other. */
export const MOST_LIGHTS = 3
