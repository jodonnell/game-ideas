import { describe, expect, it } from "vitest"
import { CUES, type Action, type Cue } from "@/src/games/conspiracy/sim/course"
import {
  bandOf,
  begin,
  FARCE,
  heardAt,
  IGNORED,
  MOST_LOST,
  outcome,
  REWIND_STEPS,
  SKIP_AFTER,
  step,
  type State,
  WINS_BACK,
} from "@/src/games/conspiracy/sim/rules"
import {
  BARS,
  BEATS_PER_BAR,
  MELODY,
  PARTS,
} from "@/src/games/conspiracy/sim/score"
import { beatAt, stepAt } from "@/src/games/conspiracy/sim/tempo"
import { NO_INPUT, type GameInput } from "@/src/sim/input"
import { STEPS_PER_SECOND } from "@/src/sim/pace"

const PRESSED = { isDown: true, isPressed: true, isReleased: false }
const INPUTS: Readonly<Record<Action, GameInput>> = {
  jump: { ...NO_INPUT, primary: PRESSED },
  slide: { ...NO_INPUT, secondary: PRESSED },
  strike: { ...NO_INPUT, use: PRESSED },
}
const ACTIONS = ["jump", "slide", "strike"] as const

/** The run and hearing it again, with time to spare. */
const TOO_LONG = 3 * stepAt(BARS * BEATS_PER_BAR)

/** The step in which a player acts for a cue, or null if they don't. */
type Player = (index: number) => number | null

const onTime: Player = (index) => Math.round(stepAt(CUES[index].at))
const never: Player = () => null
/** Tries, but always does it long before it would help. */
const tooEarly: Player = (index) => onTime(index)! - 30

/** Goes on until something is so, with each cue answered as the player does. */
const playUntil = (
  player: Player,
  isDone: (state: State) => boolean,
  from = begin(1),
): State => {
  const presses = new Map(CUES.map((cue, i) => [player(i), cue.action]))
  let state = from
  while (!isDone(state)) {
    if (state.steps > TOO_LONG) throw new Error("It never gets there")
    const action = presses.get(state.steps + 1)
    state = step(state, action ? INPUTS[action] : NO_INPUT)
  }
  return state
}
const hasStep = (at: number) => (state: State) => state.steps >= at
const hasEnded = (state: State) => state.end !== null
const isOver = (state: State) => outcome(state) !== null
const hits = (state: State) => state.dodges.filter(({ isHit }) => isHit)
const joined = PARTS[PARTS.length - 1].joins
const firstAfter = (beat: number) => CUES.findIndex(({ at }) => at > beat)

const isMelody = ({ voice }: { voice: string }) =>
  ACTIONS.some((action) => action === voice)

const perfect = playUntil(onTime, hasEnded)

describe("a player who is always on time", () => {
  it("is never hit, and gets out", () => {
    expect(perfect.end?.isCaught).toBe(false)
    expect(hits(perfect)).toEqual([])
    expect(perfect.dodges.length).toBe(CUES.length)
  })

  it("plays the melody right", () => {
    const written = CUES.flatMap(({ tones }) => tones)
    const played = perfect.notes.filter(
      ({ voice, isWritten }) => isWritten && isMelody({ voice }),
    )
    expect(played.map(({ pitches }) => pitches)).toEqual(
      written.map(({ pitches }) => pitches),
    )
    played.forEach(({ at }, i) => {
      expect(Math.abs(at - stepAt(written[i].at))).toBeLessThanOrEqual(1)
    })
    expect(written.length).toBeGreaterThan(0.9 * MELODY.length)
  })

  it("hears that the tune has got about, once it is quiet outside", () => {
    const { at: ended } = perfect.end!
    const after = perfect.notes.filter(({ at }) => at > ended)
    const starts = MELODY.slice(0, after.length)
    expect(after.length).toBeGreaterThan(4)
    const steps = (tones: readonly { pitches: readonly number[] }[]) =>
      tones.map(({ pitches }) => pitches[0] - tones[0].pitches[0])
    expect(steps(after)).toEqual(steps(starts))
    expect(after.every(({ voice }) => voice === "bird")).toBe(true)
  })

  it("is joined by the whole orchestra", () => {
    const voices = new Set(perfect.notes.map(({ voice }) => voice))
    for (const { name } of PARTS) expect(voices).toContain(name)
  })
})

describe("getting past something", () => {
  it("works in the whole of its window, and not outside of it", () => {
    CUES.forEach(({ opens, closes }, index) => {
      const isHitAt = (at: number) => {
        const from = { ...begin(1), steps: opens - 3, next: index }
        const player: Player = (i) => (i === index ? at : null)
        const state = playUntil(player, hasStep(closes + 1), from)
        return state.dodges[0].isHit
      }
      expect(isHitAt(opens - 1), `cue ${index}`).toBe(true)
      expect(isHitAt(opens), `cue ${index}`).toBe(false)
      expect(isHitAt(closes), `cue ${index}`).toBe(false)
      expect(isHitAt(closes + 1), `cue ${index}`).toBe(true)
    })
  })

  it("takes the right action", () => {
    const [cue] = CUES
    const at = Math.round(stepAt(cue.at))
    let state = playUntil(never, hasStep(at - 1))
    state = step(state, INPUTS.strike)
    expect(playUntil(never, hasStep(cue.closes + 1), state).dodges).toEqual([
      expect.objectContaining({ isHit: true }),
    ])
  })

  it("still works right after the wrong action", () => {
    const at = Math.round(stepAt(CUES[0].at))
    let state = playUntil(never, hasStep(at - 1))
    state = step(state, INPUTS.strike)
    state = step(state, INPUTS.jump)
    expect(state.dodges).toEqual([expect.objectContaining({ isHit: false })])
  })
})

describe("the notes of an action", () => {
  const index = firstAfter(joined)
  const cue = CUES[index]
  const firstNote = (player: Player) => {
    const state = playUntil(player, hasStep(cue.closes + 1), {
      ...begin(1),
      steps: cue.opens - 3,
      next: index,
    })
    return state.notes.filter(isMelody)
  }

  it("are heard at once, even where the melody has a rest", () => {
    for (const { cue, at } of perfect.dodges) {
      const heard = perfect.notes.filter(
        ({ voice, at: from }) => voice === CUES[cue].action && from === at,
      )
      expect(heard.length, `cue ${cue}`).toBeGreaterThan(0)
    }
  })

  it("begin when the player acts, not when they are due", () => {
    expect(firstNote(() => cue.opens)[0].at).toBe(cue.opens)
    expect(firstNote(() => cue.closes)[0].at).toBe(cue.closes)
  })

  it("stay in order, and are back in time by the end of the action", () => {
    for (const at of [cue.opens, cue.closes]) {
      const notes = firstNote((i) => (i === index ? at : null))
      const times = notes.map((note) => note.at)
      expect(times).toEqual([...times].sort((a, b) => a - b))
      expect(times.at(-1)).toBeCloseTo(stepAt(cue.tones.at(-1)!.at), 9)
    }
  })

  it("are missing if the player doesn't act", () => {
    expect(firstNote(never)).toEqual([])
  })
})

describe("acting when nothing asks for it", () => {
  const quiet = hasStep(Math.floor(stepAt(1)))

  it("answers at once with something that fits, and does no harm", () => {
    for (const action of ACTIONS) {
      const before = playUntil(never, quiet)
      const state = step(before, INPUTS[action])
      const notes = state.notes.slice(before.notes.length).filter(isMelody)
      expect(notes[0]).toMatchObject({ at: state.steps, voice: action })
      expect(notes.every((note) => !note.isWritten)).toBe(true)
      expect(state.dodges).toEqual([])
    }
  })

  it("answers each press, however fast they come", () => {
    let state = playUntil(never, quiet)
    for (const action of [...ACTIONS, ...ACTIONS]) {
      const before = state.notes.filter(isMelody).length
      state = step(state, INPUTS[action])
      expect(state.notes.filter(isMelody).length).toBeGreaterThan(before)
      expect([state.body, state.flair]).toContainEqual(
        expect.objectContaining({ action, from: state.steps }),
      )
    }
  })

  it("answers a stick or a key that is held only once", () => {
    const held = { ...NO_INPUT, move: { x: 0, y: -1 } }
    const before = playUntil(never, quiet)
    const once = step(before, held)
    const twice = step(once, held)
    expect(once.body?.action).toBe("jump")
    expect(twice.body?.from).toBe(once.steps)
  })
})

describe("a hit", () => {
  it("sounds like what hits them", () => {
    const soundOf = (kind: Cue["kind"]) => {
      const missed = CUES.findIndex((cue) => cue.kind === kind)
      const from = { ...begin(1), steps: CUES[missed].opens, next: missed }
      const state = playUntil(never, hasStep(CUES[missed].closes + 1), from)
      return state.notes.at(-1)?.voice
    }
    expect(soundOf("mouth")).toBe("gulp")
    expect(soundOf("brow")).toBe("squash")
    expect(soundOf("pot")).toBe("crack")
    expect(soundOf("sleeper")).toBe("bounce")
    expect(soundOf("fork")).toBe("twang")
    expect(soundOf("bats")).toBe("flutter")
  })

  const index = firstAfter(joined)
  /** Misses that many from there on, and then answers again. */
  const missing =
    (count: number): Player =>
    (i) =>
      i >= index && i < index + count ? null : onTime(i)
  const afterCue = (player: Player, i: number) =>
    playUntil(player, hasStep(CUES[i].closes + 1))

  it("costs an instrument, but not the run", () => {
    const before = afterCue(onTime, index)
    const after = afterCue(missing(1), index)
    expect(bandOf(after).length).toBe(bandOf(before).length - 1)
    expect(after.end).toBeNull()
  })

  it("is made good by playing well for a while", () => {
    const player = missing(1)
    const soon = afterCue(player, index + WINS_BACK - 1)
    const later = afterCue(player, index + WINS_BACK)
    expect(bandOf(later).length).toBe(bandOf(soon).length + 1)
  })

  it("ends the run if there are too many", () => {
    expect(afterCue(missing(MOST_LOST), index + MOST_LOST).end).toBeNull()
    const caught = playUntil(missing(MOST_LOST + 1), hasEnded)
    expect(caught.end?.isCaught).toBe(true)
    expect(caught.dodges.length).toBeLessThan(CUES.length)
  })

  it("never costs more instruments than there are, so nobody is caught early", () => {
    const enough = PARTS[MOST_LOST - 1].joins
    PARTS.slice(0, MOST_LOST).forEach(({ joins }, i) => {
      const joinedNow = playUntil(
        tooEarly,
        hasStep(Math.ceil(stepAt(joins)) - 1),
      )
      expect(joinedNow.lost).toBeLessThanOrEqual(i)
    })
    const caught = playUntil(tooEarly, hasEnded)
    expect(caught.end!.at).toBeGreaterThan(stepAt(enough))
  })

  it("costs nothing while there is no orchestra yet", () => {
    const [first] = PARTS
    const state = playUntil(tooEarly, hasStep(Math.floor(stepAt(first.joins))))
    expect(hits(state).length).toBeGreaterThan(0)
    expect(state.lost).toBe(0)
  })
})

describe("doing nothing at all", () => {
  const isFetched = ({ fetched }: State) => fetched !== null
  const isBack = ({ fetched }: State) => fetched === null
  const fetched = playUntil(never, isFetched)
  const back = playUntil(never, isBack, fetched)

  it("gets nobody anywhere: they are carried back to where they began", () => {
    expect(fetched.dodges.length).toBe(IGNORED)
    expect(back.steps).toBeLessThan(CUES[0].opens)
    expect(back.next).toBe(0)
    expect(back.dodges).toEqual([])
    expect(back.notes.every(({ at }) => at < back.steps)).toBe(true)
  })

  it("is shown once how it is done", () => {
    const shown = playUntil(never, hasStep(CUES[0].closes + 1), back)
    expect(shown.dodges).toEqual([expect.objectContaining({ isHit: false })])
    expect(shown.notes.some(isMelody)).toBe(true)
  })

  it("costs the spoon after that", () => {
    const { end, dodges } = playUntil(never, hasEnded, back)
    expect(end?.isCaught).toBe(true)
    expect(dodges.length).toBe(2)
  })

  it("is over as soon as they act: the run goes on from there as ever", () => {
    const player: Player = (i) => (i > 0 ? onTime(i) : null)
    const on = playUntil(player, hasStep(CUES[4].closes + 1), back)
    expect(on.end).toBeNull()
    expect(hits(on)).toEqual([])
    const again = playUntil(never, isFetched, on)
    expect(again.dodges.length).toBe(on.dodges.length + IGNORED)
    // It goes back no further than to what they ignored.
    expect(playUntil(never, isBack, again).dodges).toEqual(on.dodges)
  })

  it("isn't what someone does who tries and is too early", () => {
    const state = playUntil(
      tooEarly,
      (each) => isFetched(each) || hasEnded(each),
    )
    expect(state.fetched).toBeNull()
  })

  it("is answered while they are carried, and needs no showing then", () => {
    const pressed = step(fetched, INPUTS.jump)
    expect(pressed.notes.length).toBeGreaterThan(fetched.notes.length)
    const down = playUntil(never, isBack, pressed)
    const on = playUntil(never, hasStep(CUES[0].closes + 1), down)
    expect(hits(on).length).toBe(1)
    expect(on.end).toBeNull()
  })

  /** Just before the first instrument joins, and just after the second did */
  const last = firstAfter(PARTS[0].joins - 1)
  const later = firstAfter(PARTS[1].joins) + 1
  const ignores = (from: number): Player => {
    return (i) => (i < from || i >= from + IGNORED ? onTime(i) : null)
  }

  it("is nothing that an instrument joins, while they are carried", () => {
    const player = ignores(last - IGNORED)
    let state = playUntil(player, isFetched)
    while (state.fetched) {
      expect(bandOf(state)).toEqual([])
      state = step(state, NO_INPUT)
    }
  })

  it("costs no instrument once they are carried back", () => {
    const from = later - IGNORED
    const there = playUntil(ignores(from), isFetched)
    const down = playUntil(never, isBack, there)
    expect(there.lost).toBeGreaterThan(0)
    expect(down.lost).toBe(0)
    expect(bandOf(down)).toEqual(bandOf({ ...perfect, steps: down.steps }))
  })

  it("leaves no gap in the melody, wherever that was", () => {
    const melody = (state: State, until: number) =>
      state.notes
        .filter((note) => isMelody(note) && note.at < until)
        .map(({ pitches }) => pitches)
    for (let from = 1; from + IGNORED <= last; from += 1) {
      const there = playUntil(ignores(from), isFetched)
      const back = playUntil(never, isBack, step(there, NO_INPUT))
      const until = CUES[from + IGNORED].opens
      const on = playUntil(onTime, hasStep(until), back)
      expect(melody(on, until)).toEqual(melody(perfect, until))
    }
  })

  it("forgives only what they ignored", () => {
    const from = later - IGNORED
    const player: Player = (i) => (i === from - 2 ? null : ignores(from)(i))
    const down = playUntil(never, isBack, playUntil(player, isFetched))
    expect(down.lost).toBe(1)
    expect(down.streak).toBe(1)
  })

  it("plays the orchestra again from there", () => {
    const heard = (state: State) =>
      state.notes.filter(({ voice }) => voice === "step").length
    const first = playUntil(onTime, hasStep(CUES[0].closes + 1))
    const again = playUntil(onTime, hasStep(CUES[0].closes + 1), back)
    expect(heard(again)).toBe(heard(first))
  })
})

describe("being caught", () => {
  const caught = playUntil(tooEarly, hasEnded)
  const heardAgain = playUntil(never, ({ replay }) => replay !== null, caught)

  it("is something to listen to, before the run is heard again", () => {
    const farce = caught.notes.filter(({ at }) => at > caught.end!.at)
    expect(farce.length).toBeGreaterThan(FARCE.shakes.length)
    for (const { at, steps, isWritten } of farce) {
      expect(isWritten).toBe(false)
      expect(at + steps).toBeLessThan(heardAgain.replay!)
    }
  })

  it("goes on in order, and is over before that", () => {
    const { grabs, lifts, shakes, drops, lands, shows, flicks, closes, until } =
      FARCE
    const times: number[] = [
      grabs,
      lifts,
      ...shakes,
      drops,
      lands,
      shows,
      flicks,
      closes,
      until,
    ]
    expect(times).toEqual([...times].sort((a, b) => a - b))
    expect(heardAgain.replay! - caught.end!.at).toBe(until + REWIND_STEPS)
  })
})

describe("the end", () => {
  it("comes with the name of the piece, once it has been heard again", () => {
    const listening = playUntil(
      never,
      (state) => state.replay !== null,
      perfect,
    )
    expect(outcome(listening)).toBeNull()
    const state = playUntil(never, isOver, listening)
    expect(heardAt(state)).toBeGreaterThan(perfect.steps)
    expect(outcome(state)).toContain("Grieg")
  })

  it("lets them look for a while before it says anything", () => {
    const state = playUntil(never, ({ overAt }) => overAt !== null, perfect)
    expect(outcome(state)).toBeNull()
    const named = playUntil(never, isOver, state)
    expect(named.steps - state.steps).toBeLessThan(5 * STEPS_PER_SECOND)
  })

  it("lets the music begin again within a second", () => {
    const again = playUntil(never, (each) => each.replay !== null, perfect)
    const first = perfect.notes.find(isMelody)!
    const waits = first.at - heardAt(again)!
    expect(waits).toBeGreaterThan(0)
    expect(waits).toBeLessThan(STEPS_PER_SECOND)
  })

  it.each([
    ["got out", onTime],
    ["was caught", (i: number) => (i < 40 ? onTime(i) : null)],
  ])("goes back to the beginning first, for who %s", (_, player) => {
    const ended = playUntil(player, hasEnded)
    const again = playUntil(never, (each) => each.replay !== null, ended)
    const turns = again.replay! - REWIND_STEPS
    const farce = ended.notes.map(({ at, steps }) => at + steps)
    expect(turns).toBeGreaterThan(Math.max(...farce.slice(-1)))
    // Their own notes run by, the last one first.
    const own = ended.notes.filter((note) => note.isWritten && isMelody(note))
    const back = again.notes.filter(({ at }) => at >= turns)
    const from = back.map(({ pitches }) =>
      own.findLastIndex((note) => note.pitches === pitches),
    )
    expect(back.length).toBeGreaterThan(5)
    expect(from).toEqual(from.toSorted((a, b) => b - a))
    expect(from).not.toContain(-1)
  })

  it("lets the player skip that, but not by accident", () => {
    let state = playUntil(never, (each) => each.replay !== null, perfect)
    state = step(state, INPUTS.jump)
    expect(outcome(state)).toBeNull()
    state = playUntil(never, hasStep(state.steps + SKIP_AFTER), state)
    const skipped = step(state, INPUTS.jump)
    expect(skipped.overAt).toBe(skipped.steps)
    expect(outcome(playUntil(never, isOver, skipped))).toContain("Grieg")
  })

  it("doesn't name the piece to a player who was caught", () => {
    const state = playUntil(never, isOver)
    expect(outcome(state)).not.toMatch(/Grieg|King/)
  })
})

describe("the footsteps", () => {
  it("fall silent while the player is in the air", () => {
    const { at, until } = CUES[0]
    const steps = perfect.notes
      .filter(({ voice }) => voice === "step")
      .map((note) => Math.round(beatAt(note.at)))
    expect(steps).toContain(at)
    expect(steps).toContain(until)
    expect(steps).not.toContain(at + 1)
  })
})
