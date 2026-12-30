import { describe, expect, it } from "vitest"
import { FLOOR, PLATFORMS } from "@/src/games/boss-order/sim/arena"
import {
  BOSS,
  boundMarks,
  EYE,
  eyeHeight,
  hasBounced,
  isBounding,
  hasCrashed,
  hasEntered,
  isAngry,
  LEAP_HANG_STEPS,
  peeksFor,
  ROAR_STEPS,
  signSteps,
  stepBoss,
  type Attack,
  type Boss,
} from "@/src/games/boss-order/sim/boss"
import {
  COLUMN_WIDTH,
  columnMiddle,
  COLUMNS,
  isMarked,
} from "@/src/games/boss-order/sim/stones"
import { bulletFrom } from "@/src/games/boss-order/sim/bullets"
import { PLAYER } from "@/src/games/boss-order/sim/player"
import {
  begin,
  isOver,
  step,
  STOP_STEPS,
  type State,
} from "@/src/games/boss-order/sim/rules"
import { FIELD } from "@/src/sim/field"
import { NO_INPUT, type GameInput } from "@/src/sim/input"
import { STEPS_PER_SECOND } from "@/src/sim/pace"
import { after, begun, holdJump, jump, run, shoot, tapJump } from "./helpers"

const LONG = 5 * STEPS_PER_SECOND
/** The boss as it begins to give the sign of an attack. */
const about = (
  attack: Attack,
  health: number = BOSS.health,
  seed = 1,
): State => {
  const start = begun(seed)
  // Not the first attacks, whose signs are longer.
  const boss: Boss = { ...start.boss, chosen: LONG, health, attack, facing: -1 }
  return {
    ...start,
    boss: { ...boss, act: "sign", stepsLeft: signSteps(boss) },
  }
}

/** Plays until the attack is over, and says whether the player was hurt. */
const isHurtBy = (start: State, hands: (state: State) => GameInput) => {
  let now = start
  for (let i = 0; i < LONG; i += 1) {
    if (now.boss.act === "rest" && now.stones.length === 0) break
    now = step(now, hands(now))
  }
  return now.player.health < PLAYER.health
}

describe("rolling", () => {
  it("comes only after its sign, during which the boss stays", () => {
    const start = about("roll")
    let now = start
    for (let i = 0; i < start.boss.stepsLeft; i += 1) {
      expect(now.boss.x).toBe(start.boss.x)
      now = step(now, NO_INPUT)
    }
    expect(step(now, NO_INPUT).boss.x).toBeLessThan(start.boss.x)
  })

  it("begins slowly, so that one has time to see it", () => {
    let boss = about("roll").boss
    while (boss.act === "sign") boss = stepBoss(boss, 0)
    const way = [boss.x]
    while (boss.act === "attack") {
      boss = stepBoss(boss, 0)
      way.push(boss.x)
    }
    const middle = Math.floor(way.length / 2)
    expect(way[0] - way[1]).toBeLessThan(way[middle] - way[middle + 1])
  })

  it("begins as slowly when it rolled before", () => {
    const { boss } = about("roll")
    const last = { ...boss, stepsLeft: 0 }
    const again = { ...last, speed: BOSS.reach }
    expect(stepBoss(again, 0).x).toBe(stepBoss(last, 0).x)
  })

  it("hurts whoever stays where they are", () => {
    expect(isHurtBy(about("roll"), () => NO_INPUT)).toBe(true)
  })

  it("can be jumped over", () => {
    const hands = ({ player, boss }: State) => {
      if (!player.isStanding) return holdJump
      const isNear = boss.act === "attack" && boss.x - player.x < 3 * BOSS.reach
      return isNear && boss.x > player.x ? jump : NO_INPUT
    }
    expect(isHurtBy(about("roll"), hands)).toBe(false)
  })

  it("goes under a platform", () => {
    const start = about("roll")
    const [{ x, y, width }] = PLATFORMS
    const player = { ...start.player, x: x + width / 2, y }
    expect(isHurtBy({ ...start, player }, () => NO_INPUT)).toBe(false)
  })
})

/** Plays until the boss lands from its leap. */
const untilSlam = (start: State, hands: (state: State) => GameInput) => {
  let now = start
  while (now.waves.length === 0) now = step(now, hands(now))
  return now
}

describe("leaping", () => {
  it("comes down where the player was as it leapt, with a wave each way", () => {
    const start = about("leap")
    const slam = untilSlam(start, () => NO_INPUT)
    expect(slam.boss.x).toBeCloseTo(start.player.x)
    expect(slam.boss.y).toBe(FLOOR - BOSS.reach)
    expect(slam.waves.map(({ direction }) => direction)).toEqual([-1, 1])
  })

  it("shows where it will come down before it does", () => {
    const start = about("leap")
    let now = start
    while (now.boss.act === "sign") {
      now = step(now, run(1))
      expect(now.boss.target).toBe(now.player.x)
    }
    const { target } = now.boss
    expect(untilSlam(now, () => run(1)).boss.x).toBeCloseTo(target)
  })

  it("hangs over that place for a moment, and falls fast", () => {
    let { boss } = about("leap")
    while (boss.act === "sign") boss = stepBoss(boss, 0)
    const path = [boss]
    while (boss.act === "attack") {
      boss = stepBoss(boss, 0)
      path.push(boss)
    }
    const top = Math.min(...path.map(({ y }) => y))
    const hanging = path.filter(({ y }) => y < top + 5)
    expect(hanging.length).toBeGreaterThanOrEqual(LEAP_HANG_STEPS)
    expect(hanging.at(-1)?.x).toBeCloseTo(boss.target)
    const risen = path.indexOf(hanging[0])
    const fallen = path.length - path.indexOf(hanging[hanging.length - 1])
    expect(fallen).toBeLessThan(risen)
  })

  it("goes over whoever stands in between", () => {
    const start = about("leap")
    let now = start
    while (now.boss.act === "sign") now = step(now, NO_INPUT)
    const x = (now.boss.x + now.player.x) / 2
    now = { ...now, player: { ...now.player, x } }
    expect(untilSlam(now, () => NO_INPUT).player.health).toBe(PLAYER.health)
  })

  it("hurts whoever stays where they are", () => {
    expect(isHurtBy(about("leap"), () => NO_INPUT)).toBe(true)
  })

  /** Out from under it, and over the wave. */
  const dodge = (state: State) => {
    const { player, waves, boss } = state
    if (!player.isStanding) return holdJump
    const isWaveNear = waves.some(({ x }) => Math.abs(x - player.x) < 90)
    if (isWaveNear) return jump
    const isUnder = Math.abs(boss.target - player.x) < 3 * BOSS.reach
    return boss.act === "attack" && isUnder ? run(1) : NO_INPUT
  }

  it.each([BOSS.reach, FIELD.width / 4, FIELD.width / 2])(
    "can be run away from at %d, and its wave jumped over",
    (x) => {
      const start = about("leap")
      const player = { ...start.player, x }
      let now = untilSlam({ ...start, player }, dodge)
      const isPast = ({ player: { x }, waves }: State) =>
        waves.every((wave) => (wave.x - x) * wave.direction > BOSS.reach)
      while (!isPast(now)) now = step(now, dodge(now))
      expect(now.player.health).toBe(PLAYER.health)
    },
  )

  it("sends waves that even the shortest hop goes over", () => {
    let now = untilSlam(about("leap"), dodge)
    const isNear = ({ player, waves }: State) =>
      waves.some(({ x }) => Math.abs(x - player.x) < BOSS.reach)
    while (!isNear(now)) now = step(now, NO_INPUT)
    now = step(now, tapJump)
    while (now.waves.length > 0) now = step(now, NO_INPUT)
    expect(now.player.health).toBe(PLAYER.health)
  })

  it("sends waves that hurt whoever doesn't jump", () => {
    const slam = untilSlam(about("leap"), dodge)
    let now = slam
    while (now.waves.length > 0) now = step(now, NO_INPUT)
    expect(now.player.health).toBe(slam.player.health - 1)
  })
})

/** The middles of the columns that stones don't fall in. */
const freeColumns = ({ boss }: State) =>
  Array.from({ length: COLUMNS }, (_, i) => i)
    .filter((column) => !isMarked(boss, column))
    .map(columnMiddle)

describe("bringing down stones", () => {
  it("drops one in each marked column, once its sign is over", () => {
    let now = about("stones")
    const free = freeColumns(now)
    while (now.boss.act === "sign") {
      expect(now.stones).toHaveLength(0)
      now = step(now, NO_INPUT)
    }
    expect(now.stones).toHaveLength(COLUMNS - free.length)
    for (const { x } of now.stones) expect(free).not.toContain(x)
  })

  it("lets them come loose one after the other, away from it", () => {
    let now = about("stones")
    const fallen: number[] = []
    while (now.boss.act !== "rest" || now.stones.length > 0) {
      const next = step(now, NO_INPUT)
      for (const { x } of now.stones) {
        if (next.stones.every((stone) => stone.x !== x)) fallen.push(x)
      }
      now = next
    }
    const distances = fallen.map((x) => Math.abs(x - now.boss.x))
    expect(distances.length).toBeGreaterThan(1)
    expect(distances).toEqual(distances.toSorted((a, b) => a - b))
  })

  const under = (state: State, x: number): State => ({
    ...state,
    player: { ...state.player, x },
  })

  it("hurts whoever stays in a marked column", () => {
    const start = about("stones")
    const x = freeColumns(start)[0] + COLUMN_WIDTH
    expect(isHurtBy(under(start, x), () => NO_INPUT)).toBe(true)
  })

  it("can be run away from in time, wherever one stands", () => {
    for (const marksOdd of [true, false]) {
      const sign = about("stones")
      const marked = { ...sign, boss: { ...sign.boss, marksOdd } }
      const away = BOSS.reach + PLAYER.width / 2
      for (let x = PLAYER.width; x < FIELD.width - PLAYER.width; x += 40) {
        if (Math.abs(x - marked.boss.x) < away) continue
        const start = under(marked, x)
        // They can't go through the boss.
        const free = freeColumns(start)
          .filter((each) => each < start.boss.x === x < start.boss.x)
          .filter((each) => Math.abs(each - start.boss.x) > away)
          .reduce((a, b) => (Math.abs(a - x) < Math.abs(b - x) ? a : b))
        const hands = ({ player }: State) =>
          Math.abs(player.x - free) < 10
            ? NO_INPUT
            : run(Math.sign(free - player.x))
        expect(isHurtBy(start, hands)).toBe(false)
      }
    }
  })
})

/** The attacks that the boss begins with. */
const firstAttacks = (seed: number, count: number) => {
  const attacks: Boss[] = []
  let { boss } = begun(seed)
  while (attacks.length < count) {
    const next = stepBoss(boss, FIELD.width / 2)
    if (next.act === "sign" && boss.act !== "sign") attacks.push(next)
    boss = next
  }
  return attacks.map(({ attack }) => attack)
}

describe("the order of its attacks", () => {
  it("is the same for the same seed, and another for another", () => {
    expect(firstAttacks(1, 10)).toEqual(firstAttacks(1, 10))
    expect(firstAttacks(1, 10)).not.toEqual(firstAttacks(2, 10))
  })

  it("has all three, and never one twice in a row", () => {
    for (let seed = 1; seed <= 10; seed += 1) {
      const attacks = firstAttacks(seed, 20)
      expect(new Set(attacks).size).toBe(3)
      attacks.slice(1).forEach((attack, i) => {
        expect(attack).not.toBe(attacks[i])
      })
    }
  })

  it("gives its first sign of each for longer than all later ones", () => {
    for (let seed = 1; seed <= 10; seed += 1) {
      let { boss } = begun(seed)
      const signs: Boss[] = []
      while (signs.length < 8) {
        const next = stepBoss(boss, FIELD.width / 2)
        if (next.act === "sign" && boss.act !== "sign") signs.push(next)
        boss = next
      }
      const [first, ...later] = signs
      const isFirst = ({ attack }: Boss, i: number) =>
        signs.findIndex((each) => each.attack === attack) === i
      const usual = later.at(-1)?.stepsLeft ?? 0
      expect(first.stepsLeft).toBeGreaterThan(usual)
      signs.forEach((sign, i) => {
        const steps = isFirst(sign, i) ? first.stepsLeft : usual
        expect(sign.stepsLeft).toBe(steps)
      })
    }
  })

  it("doesn't roll below whoever stands on a platform, if it can help it", () => {
    const chosen = (seed: number, isUp: boolean) => {
      let { boss } = begun(seed)
      boss = { ...boss, attack: "stones" }
      while (boss.act !== "sign") boss = stepBoss(boss, FIELD.width / 2, isUp)
      return boss.attack
    }
    const seeds = Array.from({ length: 20 }, (_, i) => i + 1)
    expect(seeds.map((seed) => chosen(seed, false))).toContain("roll")
    expect(seeds.map((seed) => chosen(seed, true))).not.toContain("roll")
  })

  it("sees whether the player is on a platform as it chooses", () => {
    const [{ x, y, width }] = PLATFORMS
    for (let seed = 1; seed <= 10; seed += 1) {
      let now = begun(seed)
      now = { ...now, player: { ...now.player, x: x + width / 2, y } }
      while (now.boss.act !== "sign") now = step(now, NO_INPUT)
      expect(now.boss.attack).not.toBe("roll")
    }
  })

  it("has each of them early on", () => {
    for (let seed = 1; seed <= 20; seed += 1) {
      expect(new Set(firstAttacks(seed, 4)).size).toBe(3)
    }
  })
})

describe("the boss below half its health", () => {
  const low = BOSS.health / 2 - 1

  /** The boss as it begins each sign, until it rests. */
  const signs = (start: State) => {
    let now = start.boss
    const found = [now]
    while (now.act !== "rest") {
      const next = stepBoss(now, FIELD.width / 4)
      if (next.act === "sign" && now.act !== "sign") found.push(next)
      now = next
    }
    return found
  }

  const ATTACKS = ["roll", "leap", "stones"] as const

  /** The same as `about`, with a seed by which another attack follows it. */
  const aboutPair = (first: Attack, second: Attack): State => {
    for (let seed = 1; ; seed += 1) {
      const start = about(first, low, seed)
      if (signs(start)[1]?.attack === second) return start
      if (seed > 100) throw new Error(`${second} never follows ${first}`)
    }
  }

  it.each(ATTACKS)("does two before it rests, after its %s any", (first) => {
    expect(signs(about(first))).toHaveLength(1)
    for (const second of ATTACKS) {
      if (first === "stones" && second === first) continue
      const both = signs(aboutPair(first, second))
      expect(both.map((each) => each.attack)).toEqual([first, second])
      expect(both[1].stepsLeft).toBeGreaterThan(0)
    }
  })

  it("rolls at the player as it follows another attack with that", () => {
    const start = aboutPair("stones", "roll")
    const boss: Boss = { ...start.boss, facing: 1 }
    const [, second] = signs({ ...start, boss })
    expect(second.facing).toBe(-1)
    expect(isBounding(second)).toBe(false)
  })

  describe("coming back from a roll", () => {
    /** The boss at the wall that it rolled to, as it gives its second sign. */
    const back = (): State => {
      let now = aboutPair("roll", "roll")
      now = { ...now, player: { ...now.player, safe: LONG * 2 } }
      while (!now.boss.isAgain) now = step(now, NO_INPUT)
      return { ...now, player: { ...now.player, safe: 0 } }
    }
    const standing = (x: number): State => {
      const start = back()
      return { ...start, player: { ...start.player, x, y: FLOOR } }
    }

    it("goes the other way, to the other wall", () => {
      let { boss } = back()
      expect(boss.x).toBe(BOSS.reach)
      while (boss.act !== "rest") boss = stepBoss(boss, 0)
      expect(boss.x).toBe(FIELD.width - BOSS.reach)
      expect(boss.y).toBeCloseTo(FLOOR - BOSS.reach)
    })

    it("never rolls into that wall next, even at whoever is behind it", () => {
      let { boss } = back()
      while (boss.act !== "rest") boss = stepBoss(boss, 0)
      boss = { ...boss, attack: "leap", toCome: ["roll"] }
      while (boss.act !== "sign") boss = stepBoss(boss, FIELD.width)
      expect(boss.facing).toBe(-1)
    })

    it("bounds, and comes down only where it was marked", () => {
      let { boss } = back()
      const marks = boundMarks(boss)
      const landings: number[] = []
      while (boss.act !== "rest") {
        boss = stepBoss(boss, 0)
        const isDown = boss.y > FLOOR - BOSS.reach - 1
        if (boss.act !== "sign" && isDown) landings.push(boss.x)
      }
      expect(landings).toHaveLength(marks.length)
      landings.forEach((x, i) => expect(x).toBeCloseTo(marks[i]))
    })

    it("is seen to crash into each wall, and to touch the floor", () => {
      let { boss } = aboutPair("roll", "roll")
      const crashes: number[] = []
      let bounces = 0
      while (boss.act !== "rest") {
        const next = stepBoss(boss, 0)
        if (hasCrashed(boss, next)) crashes.push(next.x)
        if (hasBounced(boss)) bounces += 1
        boss = next
      }
      expect(crashes).toEqual([BOSS.reach, FIELD.width - BOSS.reach])
      expect(bounces).toBe(boundMarks(boss).length)
    })

    it("goes over whoever stays between two marks", () => {
      const [one, two] = boundMarks(back().boss)
      const start = standing((one + two) / 2)
      expect(isHurtBy(start, () => NO_INPUT)).toBe(false)
    })

    it("hurts whoever stays on a mark", () => {
      const [mark] = boundMarks(back().boss)
      expect(isHurtBy(standing(mark), () => NO_INPUT)).toBe(true)
    })

    it("can be got away from on a platform, too", () => {
      const start = back()
      const [{ x, y, width }] = PLATFORMS
      const player = { ...start.player, x: x + width / 2, y }
      const down = { ...NO_INPUT, move: { x: 0, y: 1 } }
      expect(isHurtBy({ ...start, player }, () => NO_INPUT)).toBe(true)
      expect(isHurtBy({ ...start, player }, () => down)).toBe(false)
    })
  })

  it("gives its next sign while stones still fall, but only near its end", () => {
    const falling = (health: number) => {
      let now = aboutPair("stones", "roll")
      now = { ...now, boss: { ...now.boss, health } }
      while (!now.boss.isSecond) now = step(now, NO_INPUT)
      return now.stones.length
    }
    expect(falling(low)).toBe(0)
    expect(falling(BOSS.health / 4)).toBe(COLUMNS / 2)
  })

  it("never lets stones follow stones", () => {
    for (let seed = 1; seed <= 20; seed += 1) {
      const [, second] = signs(about("stones", low, seed))
      expect(second.attack).not.toBe("stones")
    }
  })

  it("is shorter between its attacks", () => {
    const restOf = (health: number) => {
      let { boss } = about("roll", health)
      while (boss.act !== "rest") boss = stepBoss(boss, 0)
      return boss.stepsLeft
    }
    expect(restOf(low)).toBeLessThan(restOf(BOSS.health))
  })

  it("stops everything for a moment as it begins", () => {
    const start = begun()
    const boss = { ...start.boss, health: BOSS.health / 2 + 1 }
    let now = step({ ...start, boss }, shoot)
    while (now.boss.health > BOSS.health / 2) now = step(now, NO_INPUT)
    expect(isAngry(now.boss)).toBe(true)
    expect(now.stopped).toBe(STOP_STEPS.angry)
  })
})

describe("its eye", () => {
  /** How much one shot takes from it that flies at some height. */
  const damageAt = (boss: Boss, y: number) => {
    const shot = { x: boss.x - EYE.reach, y, direction: 1 as const }
    const start: State = { ...begun(), boss, bullets: [shot] }
    return boss.health - step(start, NO_INPUT).boss.health
  }
  const midSign = (attack: Attack): Boss => {
    const { boss } = about(attack)
    return { ...boss, stepsLeft: Math.floor(boss.stepsLeft / 2) }
  }

  it("is a weak spot while it gives a sign, but not otherwise", () => {
    const boss = midSign("stones")
    const eye = eyeHeight(boss)
    const elsewhere = damageAt(boss, eye + EYE.reach + 10)
    expect(damageAt(boss, eye)).toBeGreaterThan(elsewhere)
    expect(damageAt({ ...boss, act: "rest" }, eye)).toBe(elsewhere)
  })

  it("ends the fight, also if less was left than such a shot takes", () => {
    const boss = { ...midSign("stones"), health: 1 }
    const bullet = { x: boss.x, y: eyeHeight(boss), direction: 1 as const }
    const now = step({ ...begun(), boss, bullets: [bullet] }, NO_INPUT)
    expect(isOver(now)).toBe(true)
  })

  it("comes down with it as it crouches to leap", () => {
    const boss = midSign("leap")
    expect(eyeHeight(boss)).toBeGreaterThan(eyeHeight(midSign("stones")))
    expect(damageAt(boss, eyeHeight(boss))).toBeGreaterThan(1)
  })

  it.each(["roll", "leap", "stones"] as const)(
    "is above the shots of who stands on the floor, in the sign of a %s",
    (attack) => {
      const boss = midSign(attack)
      expect(damageAt(boss, bulletFrom(begun().player).y)).toBe(1)
    },
  )
})

describe("coming in", () => {
  it("falls from above onto the floor, and hurts nobody at a distance", () => {
    let now = begin(1)
    expect(now.boss.y).toBeLessThan(-BOSS.reach)
    let height = now.boss.y
    const entered: number[] = []
    while (now.boss.act === "enter") {
      const before = now.boss
      now = step(now, NO_INPUT)
      if (hasEntered(before, now.boss)) entered.push(now.boss.y)
      expect(now.boss.y).toBeGreaterThanOrEqual(height)
      height = now.boss.y
    }
    expect(entered).toEqual([FLOOR - BOSS.reach])
    expect(now.player.health).toBe(PLAYER.health)
  })

  it("looks in from above first, if one never met it, and goes out again", () => {
    let now = begin(1, true)
    const isSeen = ({ boss }: State) => boss.y + BOSS.reach > 0
    const seen = [isSeen(now)]
    while (now.boss.act === "enter") {
      now = step(now, shoot)
      if (isSeen(now) !== seen.at(-1)) seen.push(isSeen(now))
    }
    expect(seen).toEqual([false, true, false, true])
    expect(now.boss.y).toBe(FLOOR - BOSS.reach)
  })

  it("looks in where nobody can get to it", () => {
    let now = begin(1, true)
    while (peeksFor(now.boss) > 0) {
      now = step(now, run(1))
      const isIn = now.boss.y + BOSS.reach > 0
      if (isIn) expect(now.player.x).toBeLessThan(now.boss.x - BOSS.reach)
    }
  })

  it("then waits until the player has done anything", () => {
    const waiting = after(begin(1, true), NO_INPUT, LONG)
    expect(waiting.boss.act).toBe("enter")
    expect(waiting.boss.y + BOSS.reach).toBeLessThan(0)
    for (const input of [run(1), tapJump, shoot]) {
      const later = after(step(waiting, input), NO_INPUT, LONG)
      expect(later.boss.act).not.toBe("enter")
    }
  })

  it("doesn't wait for who has done something already, or met it", () => {
    for (const start of [step(begin(1, true), run(1)), begin(1)]) {
      expect(after(start, NO_INPUT, LONG).boss.act).not.toBe("enter")
    }
  })

  it("does the same in the fight, whether one met it or not", () => {
    const awake = (now: State): State =>
      now.boss.act === "enter" ? awake(step(now, run(-1))) : now
    expect(awake(begin(1, true)).boss).toEqual(awake(begin(1)).boss)
  })

  it("doesn't count for the time of the fight", () => {
    let now = begin(1, true)
    while (now.boss.act === "enter") now = step(now, shoot)
    expect(now.steps).toBe(0)
    expect(step(now, NO_INPUT).steps).toBe(1)
  })

  it("is there for a moment before it attacks", () => {
    let boss = begin(1).boss
    while (boss.y < FLOOR - BOSS.reach) boss = stepBoss(boss, 0)
    let steps = 0
    for (; boss.act !== "sign"; steps += 1) boss = stepBoss(boss, 0)
    expect(steps).toBeGreaterThan(STEPS_PER_SECOND / 2)
  })
})

describe("getting angry", () => {
  /** One shot before half of its health, with the shot about to hit. */
  const almost = (act: Boss["act"], attack: Attack): State => {
    const { boss } = about(attack)
    const shot = { x: boss.x - BOSS.reach, y: boss.y, direction: 1 as const }
    const health = BOSS.health / 2 + 1
    return {
      ...begun(),
      boss: { ...boss, act, health, stepsLeft: 5 },
      bullets: [shot],
    }
  }

  it("breaks off what it does, and gives a moment to see it", () => {
    for (const act of ["sign", "rest", "attack"] as const) {
      const { boss } = step(almost(act, "stones"), NO_INPUT)
      expect(isAngry(boss)).toBe(true)
      expect(boss.act).toBe("rest")
      expect(boss.stepsLeft).toBe(ROAR_STEPS)
    }
  })

  it("stops everything for as long if it hurts the player just then", () => {
    const start = almost("rest", "roll")
    const { x } = start.boss
    const now = step({ ...start, player: { ...start.player, x } }, NO_INPUT)
    expect(isAngry(now.boss)).toBe(true)
    expect(now.player.health).toBe(PLAYER.health - 1)
    expect(now.stopped).toBe(STOP_STEPS.angry)
  })

  it("doesn't break off a roll that is on its way", () => {
    const { boss } = step(almost("attack", "roll"), NO_INPUT)
    expect(isAngry(boss)).toBe(true)
    expect(boss.act).toBe("attack")
  })
})

describe("the boss", () => {
  it("turns to the player for a roll, unless a wall is in the way", () => {
    const next = (x: number, playerX: number) => {
      let boss: Boss = { ...begun().boss, x }
      while (boss.act !== "sign") boss = stepBoss(boss, playerX)
      return boss.facing
    }
    const middle = FIELD.width / 2
    expect(next(middle, middle - 200)).toBe(-1)
    expect(next(middle, middle + 200)).toBe(1)
    expect(next(BOSS.reach, 0)).toBe(1)
    expect(next(FIELD.width - BOSS.reach, FIELD.width)).toBe(-1)
  })
})
