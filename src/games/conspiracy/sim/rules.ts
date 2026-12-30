import type { GameInput } from "@/src/sim/input"
import { CUES, type Action, type Cue, type Kind } from "./course"
import {
  BARS,
  BEATS_PER_BAR,
  FOOTSTEPS,
  harmonyAt,
  loudnessAt,
  MELODY,
  ORCHESTRA,
  PARTS,
  type Part,
  type Tone,
} from "./score"
import { beatAt, stepAt } from "./tempo"

/** What it sounds like to be hit, by what it was. */
const MISHAPS = {
  mouth: "gulp",
  sleeper: "bounce",
  hand: "bounce",
  roller: "squash",
  chasm: "gulp",
  brow: "squash",
  fist: "squash",
  bats: "flutter",
  fork: "twang",
  wall: "crack",
  pot: "crack",
  boulder: "crack",
  king: "crack",
} as const satisfies Readonly<Record<Kind, string>>

/** Who or what makes a sound. A clash is the noise of a strike that hits. */
type Voice =
  Action | Part | "call" | "step" | "clash" | "bird" | (typeof MISHAPS)[Kind]

/** Something that is heard. Its time is in steps, and may lie ahead. */
export type Note = Readonly<{
  at: number
  steps: number
  pitches: readonly number[]
  /** From 0 to 1. */
  force: number
  voice: Voice
  /** It is what the score asks for, and not something in between. */
  isWritten: boolean
}>

/** What the runner is doing, and until when. */
type Move = Readonly<{
  action: Action
  from: number
  until: number
  /** What it gets past, or null if there was nothing. */
  cue: number | null
}>

type Dodge = Readonly<{ cue: number; at: number; isHit: boolean }>

export type State = Readonly<{
  steps: number
  seed: number
  /** The last jump or slide. */
  body: Move | null
  /** The last strike, or a trick in the middle of a jump or a slide. */
  flair: Move | null
  /** The first cue that hasn't been met yet. */
  next: number
  /** How each cue before that went. */
  dodges: readonly Dodge[]
  /** How many instruments have dropped out. */
  lost: number
  /** How many cues went well since the last one that made a difference. */
  streak: number
  /** All that was heard, or will be in a moment. */
  notes: readonly Note[]
  /** How far the feet and the orchestra have been written down in `notes`. */
  written: Readonly<{ feet: number; orchestra: number }>
  /** The ways that were already pushed in the step before. */
  pushed: readonly Action[]
  /** How many cues in a row hit them without them doing anything at all. */
  ignored: number
  /** They are carried back to a step before what they ignored, from a cue on. */
  fetched: Readonly<{ at: number; to: number; cue: number }> | null
  /** The cue at which somebody shows them how it is done. */
  shown: number | null
  end: Readonly<{ at: number; isCaught: boolean }> | null
  /** The step at which the run began to be heard again. */
  replay: number | null
  /** The step at which all of it had been heard, or they had heard enough. */
  overAt: number | null
}>

/** As many instruments can drop out. One more hit, and the run is over. */
export const MOST_LOST = 3
/** So many good dodges in a row win one back. */
export const WINS_BACK = 2
/** Who ignores so many in a row is taken back to the first of them. */
export const IGNORED = 3
/**
 * How that goes, in steps from then on: a hand takes hold of them, lifts them, and
 * sets them down so long before the first of what they ignored.
 */
export const FETCH = { grabs: 44, lifts: 58, sets: 168, until: 184 } as const
const LEAD_IN = 62
/** The orchestra is written down this much ahead, to be played in time. */
const AHEAD = 6
/** How long an action takes that nothing asked for. */
const IDLE_STEPS = { jump: 22, slide: 20, strike: 14 } as const
/** For how long the feet stop after a hit. */
const STUMBLE_STEPS = 18
/** The step at which the last chord is over, and they are out */
const FINISH = Math.ceil(stepAt(BARS * BEATS_PER_BAR))
/** From getting out until it goes back to the beginning, to be heard again. */
export const PAUSE_STEPS = 170
/** How soon a bird is heard in between, and how fast it sings */
const BIRD = { waits: 66, notes: 7, beat: 18 } as const
/** How long it takes to get back there. */
export const REWIND_STEPS = 156
/** How many of their notes run by meanwhile, one so long after the other */
const RUNS_BY = { notes: 19, apart: 8 } as const
/** How long the last of it may ring, when it was heard again. */
const RINGS_STEPS = 100
/**
 * What happens to someone who is caught, in steps from then on: the mountain takes
 * hold of the spoon, lifts it, shakes off who hangs on to it, and they fall and lie
 * flat. Then they turn out to have a fork as well, and are flicked away. The curtain
 * closes, and the run is heard again.
 */
export const FARCE = {
  grabs: 58,
  lifts: 70,
  shakes: [112, 128, 144],
  drops: 162,
  lands: 180,
  shows: 226,
  flicks: 268,
  closes: 300,
  until: 372,
} as const
/** At first a press may still be meant for the run. */
export const SKIP_AFTER = 45
const PUSHED = 0.5
/** What was before the first note of the tune isn't heard again. */
export const HEARD_FROM = Math.floor(stepAt(CUES[0].at)) - 30

export const begin = (seed: number): State => ({
  steps: 0,
  seed,
  body: null,
  flair: null,
  next: 0,
  dodges: [],
  lost: 0,
  streak: 0,
  notes: [],
  written: { feet: 0, orchestra: 0 },
  pushed: [],
  ignored: 0,
  fetched: null,
  shown: null,
  end: null,
  replay: null,
  overAt: null,
})

const joinedAt = (beat: number) => PARTS.filter(({ joins }) => joins <= beat)

/** The instruments that play along now, in the order in which they joined. */
export const bandOf = ({ steps, lost, fetched }: State): readonly Part[] => {
  // Nobody joins while they are carried.
  const joined = joinedAt(beatAt(fetched ? fetched.at : steps))
  return joined
    .slice(0, Math.max(0, joined.length - lost))
    .map(({ name }) => name)
}

type Tally = Readonly<Pick<State, "lost" | "streak">>

/** What a dodge costs or wins. */
const tally = ({ lost, streak }: Tally, { at, isHit }: Dodge): Tally => {
  if (isHit) {
    // Who isn't there yet can't drop out either.
    const most = Math.min(MOST_LOST, joinedAt(beatAt(at)).length)
    return { lost: Math.min(most, lost + 1), streak: 0 }
  }
  const isWonBack = lost > 0 && streak + 1 >= WINS_BACK
  return isWonBack
    ? { lost: lost - 1, streak: 0 }
    : { lost, streak: streak + 1 }
}

const pushedWays = ({ move }: GameInput): readonly Action[] => [
  ...(move.y < -PUSHED ? (["jump"] as const) : []),
  ...(move.y > PUSHED ? (["slide"] as const) : []),
  ...(move.x > PUSHED ? (["strike"] as const) : []),
]

/** How hard a note is played: the accents most, and what is off the beat least. */
const forceOf = ({ at, isAccented }: Tone) =>
  loudnessAt(at) * (isAccented ? 1 : Number.isInteger(at) ? 0.78 : 0.68)

const noteOf = (tone: Tone, voice: Voice, at = stepAt(tone.at)): Note => ({
  at,
  steps: stepAt(tone.at + tone.beats) - stepAt(tone.at),
  pitches: tone.pitches,
  force: forceOf(tone),
  voice,
  isWritten: true,
})

/**
 * The notes of a cue, from the moment at which the player acts. If that isn't the
 * right one, the first is as early or late, and the others make up for it.
 */
const playCue = ({ at, until, action, tones }: Cue, now: number): Note[] => {
  const from = stepAt(at)
  const to = stepAt(Math.max(until, at + 1))
  return tones.map((tone) => {
    const due = stepAt(tone.at)
    const share = Math.min(1, (due - from) / (to - from))
    return noteOf(tone, action, due + (1 - share) * (now - from))
  })
}

/** The bassoon plays all that the player does. */
const asBassoon = (note: Note): Note => ({ ...note, voice: "bassoon" })

const clash = ({ at }: Cue, now: number): Note => ({
  at: now,
  steps: IDLE_STEPS.strike,
  pitches: [],
  force: loudnessAt(at),
  voice: "clash",
  isWritten: true,
})

/** All that is written, for a player who is on time and never hit. */
export const SCORE: readonly Note[] = [
  ...CUES.flatMap((cue) => [
    ...playCue(cue, stepAt(cue.at)),
    ...(cue.action === "strike" ? [clash(cue, stepAt(cue.at))] : []),
    ...playCue(cue, stepAt(cue.at)).map(asBassoon),
  ]),
  ...FOOTSTEPS.map((tone) => noteOf(tone, "step")),
  ...ORCHESTRA.map((tone) => noteOf(tone, tone.part)),
].sort((a, b) => a.at - b.at)

/** Something that fits in, for an action that nothing asked for. */
const playIdle = (action: Action, now: number): Note[] => {
  const beat = beatAt(now)
  const [low, middle, high] = harmonyAt(beat)
  const pitches = {
    jump: [low, middle, high],
    slide: [high, middle, low],
    strike: [middle],
  }[action]
  const steps = IDLE_STEPS[action] / pitches.length
  return pitches.map((pitch, i) => ({
    at: now + i * steps,
    steps,
    pitches: [pitch],
    force: 0.6 * loudnessAt(beat),
    voice: action,
    isWritten: false,
  }))
}

const withBassoon = (state: State, notes: readonly Note[]): readonly Note[] =>
  bandOf(state).includes("bassoon")
    ? [...notes, ...notes.map(asBassoon)]
    : notes

const isBusy = ({ body }: State, now: number) =>
  body !== null && body.cue !== null && body.until > now

/** Whoever acts, whatever it is, needs nobody to show them. */
const press = (state: State, action: Action): State =>
  answer({ ...state, ignored: 0, shown: null }, action)

const answer = (state: State, action: Action): State => {
  const now = state.steps
  const cue = CUES[state.next]
  const isRight =
    cue?.action === action && now >= cue.opens && now <= cue.closes
  if (!isRight) {
    const move: Move = {
      action,
      from: now,
      until: now + IDLE_STEPS[action],
      cue: null,
    }
    const isTrick = action === "strike" || isBusy(state, now)
    return {
      ...state,
      ...(isTrick ? { flair: move } : { body: move }),
      notes: [...state.notes, ...playIdle(action, now)],
    }
  }
  const move: Move = {
    action,
    from: now,
    until: action === "strike" ? now + IDLE_STEPS.strike : stepAt(cue.until),
    cue: state.next,
  }
  const dodge: Dodge = { cue: state.next, at: now, isHit: false }
  return {
    ...state,
    ...tally(state, dodge),
    ...(action === "strike" ? { flair: move } : { body: move }),
    next: state.next + 1,
    dodges: [...state.dodges, dodge],
    notes: [
      ...state.notes,
      // Where the melody has a rest, there is still something to be heard.
      ...(cue.tones.length === 0 ? playIdle(action, now) : []),
      ...withBassoon(state, playCue(cue, now)),
      ...(action === "strike" ? [clash(cue, now)] : []),
    ],
  }
}

/** The noises of the farce, in the harmony in which they were caught. */
const playFarce = (now: number): Note[] => {
  const [low, middle, high] = harmonyAt(beatAt(now))
  const note = (at: number, pitch: number, voice: Voice, steps = 14): Note => ({
    at: now + at,
    steps,
    pitches: [pitch],
    force: 0.55,
    voice,
    isWritten: false,
  })
  const { grabs, lifts, shakes, drops, lands, shows, flicks, closes } = FARCE
  return [
    note(grabs, high + 12, "strike"),
    ...[low, middle, high, low + 12].map((pitch, i) =>
      note(lifts + 9 * i, pitch, "slide", 9),
    ),
    ...shakes.map((at, i) => note(at, [high, middle, high][i] + 12, "strike")),
    ...[high, middle, low].map((pitch, i) =>
      note(drops + 5 * i, pitch, "jump", 5),
    ),
    note(lands, low - 12, "squash", 30),
    note(shows, high + 12, "plucks"),
    note(shows + 8, low + 24, "plucks"),
    note(flicks, low - 12, "twang", 26),
    note(closes, low, "bassoon", 16),
    note(closes + 20, low - 1, "bassoon", 16),
    note(closes + 40, low - 12, "bassoon", 28),
  ]
}

const playHit = ({ kind, until }: Cue, now: number): Note => ({
  at: now,
  steps: Math.max(STUMBLE_STEPS, stepAt(until) - now),
  pitches: [harmonyAt(beatAt(now))[0] - 12],
  force: 0.35 + 0.6 * loudnessAt(beatAt(now)),
  voice: MISHAPS[kind],
  isWritten: false,
})

/** Out there, a bird has heard them come, and has the beginning of it already. */
const playBird = (now: number): Note[] =>
  MELODY.slice(0, BIRD.notes).map(({ at, beats, pitches }) => ({
    at: now + BIRD.waits + (at - MELODY[0].at) * BIRD.beat,
    steps: beats * BIRD.beat,
    pitches,
    force: 0.5,
    voice: "bird",
    isWritten: false,
  }))

/** All that isn't in the score, for whoever has to be ready for it. */
export const ACCIDENTS: readonly Note[] = [
  ...CUES.flatMap((cue) => [
    playHit(cue, cue.closes + 1),
    ...playFarce(cue.closes + 1),
  ]),
  ...playBird(FINISH),
].sort((a, b) => a.at - b.at)

/** Taken by the hat, carried back on tiptoe, and set down. */
const playFetch = (now: number): Note[] => {
  const [low, middle, high] = harmonyAt(beatAt(now))
  const { grabs, lifts, sets } = FETCH
  const way = [high, middle, low, middle]
  const count = 12
  const note = (at: number, pitch: number, voice: Voice, steps = 8): Note => ({
    at: now + at,
    steps,
    pitches: [pitch],
    force: 0.5,
    voice,
    isWritten: false,
  })
  return [
    note(grabs, high + 12, "strike"),
    ...Array.from({ length: count }, (_, i) =>
      note(
        lifts + ((sets - lifts) * i) / count,
        way[i % way.length] + 12,
        "plucks",
      ),
    ),
    note(sets, low, "jump"),
  ]
}

/**
 * Where they are set down to try this cue again. What came just before it is
 * tried again too, as it can't be half undone.
 */
const setDownFor = (cue: number): { to: number; cue: number } => {
  const to = Math.floor(stepAt(CUES[cue].at)) - LEAD_IN
  return cue > 0 && CUES[cue - 1].closes >= to
    ? setDownFor(cue - 1)
    : { to, cue }
}

/** Whatever the player didn't get past in time hits them. */
const meetNext = (state: State): State => {
  const now = state.steps
  const cue = CUES[state.next]
  if (!cue || now <= cue.closes) return state
  const beat = beatAt(now)
  const next = state.next + 1
  const most = Math.min(MOST_LOST, joinedAt(beat).length)
  const dodge: Dodge = { cue: state.next, at: now, isHit: true }
  const ignored = state.ignored + 1
  const isHopeless = state.shown !== null
  const isCaught =
    isHopeless || (state.lost === MOST_LOST && next < CUES.length)
  // Later on, whoever does nothing is caught soon enough.
  const isFetched = !isCaught && most < MOST_LOST && ignored === IGNORED
  return {
    ...state,
    body: null,
    next,
    ...tally(state, dodge),
    dodges: [...state.dodges, dodge],
    ignored,
    fetched: isFetched
      ? {
          at: now,
          ...setDownFor(next - IGNORED),
        }
      : null,
    notes: [
      ...state.notes,
      playHit(cue, now),
      ...(isCaught ? playFarce(now) : []),
      ...(isFetched ? playFetch(now) : []),
    ],
    end: isCaught ? { at: now, isCaught } : null,
  }
}

const areFeetDown = ({ body, dodges }: State, at: number) => {
  const last = dodges.at(-1)
  const isStumbling = last?.isHit && at < last.at + STUMBLE_STEPS
  const isUp = body?.cue != null && at > body.from + 1 && at < body.until - 1
  return !isStumbling && !isUp
}

/** Writes down what the feet and the orchestra are about to play. */
const accompany = (state: State): State => {
  const until = state.steps + AHEAD
  const notes: Note[] = []
  let { feet, orchestra } = state.written
  for (; feet < FOOTSTEPS.length; feet += 1) {
    const at = stepAt(FOOTSTEPS[feet].at)
    if (at >= until) break
    if (areFeetDown(state, at)) notes.push(noteOf(FOOTSTEPS[feet], "step", at))
  }
  const band = bandOf({ ...state, steps: until })
  for (; orchestra < ORCHESTRA.length; orchestra += 1) {
    const tone = ORCHESTRA[orchestra]
    const at = stepAt(tone.at)
    if (at >= until) break
    if (tone.part === "call" || band.includes(tone.part))
      notes.push(noteOf(tone, tone.part, at))
  }
  return notes.length === 0
    ? { ...state, written: { feet, orchestra } }
    : {
        ...state,
        notes: [...state.notes, ...notes],
        written: { feet, orchestra },
      }
}

const countBefore = (tones: readonly Tone[], step: number) => {
  const first = tones.findIndex(({ at }) => stepAt(at) >= step)
  return first < 0 ? tones.length : first
}

/** While they are carried back, nothing comes. Then all is as it was there. */
const beCarried = (
  state: State,
  { at, to, cue }: NonNullable<State["fetched"]>,
  presses: readonly Action[],
): State => {
  if (state.steps < at + FETCH.until) {
    return presses.length === 0
      ? state
      : {
          ...state,
          ignored: 0,
          notes: [
            ...state.notes,
            ...presses.flatMap((action) => playIdle(action, state.steps)),
          ],
        }
  }
  const dodges = state.dodges.slice(0, cue)
  const there = {
    ...state,
    ...dodges.reduce(tally, { lost: 0, streak: 0 }),
    steps: to,
  }
  // The melody goes on for a while after what they got past last.
  const rest = state.notes.filter(
    (note) =>
      note.at >= to &&
      note.at < state.dodges[cue].at &&
      note.isWritten &&
      isOwn(note),
  )
  return {
    ...there,
    body: null,
    flair: null,
    next: cue,
    dodges,
    notes: [
      ...state.notes.filter((note) => note.at < to),
      ...withBassoon(there, rest),
    ],
    written: {
      feet: countBefore(FOOTSTEPS, to),
      orchestra: countBefore(ORCHESTRA, to),
    },
    ignored: 0,
    fetched: null,
    shown: state.ignored > 0 ? cue : null,
  }
}

/** Whoever carried them back does the first one with them. */
const show = (state: State): State => {
  const { shown, next, steps } = state
  if (shown === null || shown !== next) return state
  const { at, action } = CUES[next]
  return steps === Math.round(stepAt(at)) ? answer(state, action) : state
}

const run = (state: State, presses: readonly Action[]): State => {
  if (state.fetched) return beCarried(state, state.fetched, presses)
  const answered = show(presses.reduce(press, accompany(state)))
  const met = meetNext(answered)
  return met.end === null && met.steps >= FINISH
    ? {
        ...met,
        end: { at: met.steps, isCaught: false },
        notes: [...met.notes, ...playBird(met.steps)],
      }
    : met
}

/** Which step of the run is heard again now, or null before that. */
export const heardAt = ({ steps, replay }: State): number | null =>
  replay === null ? null : steps - replay + HEARD_FROM

const isOwn = ({ voice }: Note) =>
  voice === "jump" || voice === "slide" || voice === "strike"

/** All that they played, backwards and in a hurry */
const playBack = (state: State): Note[] => {
  const own = state.notes.filter((note) => note.isWritten && isOwn(note))
  const count = Math.min(RUNS_BY.notes, own.length)
  return Array.from({ length: count }, (_, i) => ({
    at: state.steps + i * RUNS_BY.apart,
    steps: RUNS_BY.apart,
    pitches: own[Math.floor(((count - i) * own.length) / count) - 1].pitches,
    force: 0.3,
    voice: "jump",
    isWritten: false,
  }))
}

const listen = (
  state: State,
  { at, isCaught }: { at: number; isCaught: boolean },
  isPressed: boolean,
): State => {
  const now = state.steps
  const heard = heardAt(state)
  if (state.replay === null || heard === null) {
    const turns = at + (isCaught ? FARCE.until : PAUSE_STEPS)
    if (now === turns) {
      return { ...state, notes: [...state.notes, ...playBack(state)] }
    }
    return now >= turns + REWIND_STEPS ? { ...state, replay: now } : state
  }
  const isSkipped = isPressed && now - state.replay >= SKIP_AFTER
  return isSkipped || heard > at + RINGS_STEPS
    ? { ...state, overAt: now }
    : state
}

export const step = (before: State, input: GameInput): State => {
  const pushed = pushedWays(input)
  const presses: Action[] = [
    ...(input.primary.isPressed ? (["jump"] as const) : []),
    ...(input.secondary.isPressed ? (["slide"] as const) : []),
    ...(input.use.isPressed ? (["strike"] as const) : []),
    ...pushed.filter((way) => !before.pushed.includes(way)),
  ]
  const state = { ...before, steps: before.steps + 1, pushed }
  if (state.overAt !== null) return state
  return state.end
    ? listen(state, state.end, presses.length > 0)
    : run(state, presses)
}

/** They see who it was before they read what it was. */
const NAMED_AFTER = 200

export const outcome = ({ end, overAt, steps }: State): string | null => {
  if (overAt === null || steps < overAt + NAMED_AFTER) return null
  return end?.isCaught
    ? "The mountain has its spoon back"
    : "“In the Hall of the Mountain King” by Edvard Grieg"
}
