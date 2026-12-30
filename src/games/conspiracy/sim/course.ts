import { BEATS_PER_BAR, MELODY, type Tone } from "./score"
import { stepAt } from "./tempo"

export type Action = "jump" | "slide" | "strike"

/** What comes at the player, by its letter in the phrases below. */
const KINDS = {
  // To be jumped over
  M: { kind: "mouth", action: "jump" },
  Z: { kind: "sleeper", action: "jump" },
  H: { kind: "hand", action: "jump" },
  R: { kind: "roller", action: "jump" },
  C: { kind: "chasm", action: "jump" },
  // To be slid under
  B: { kind: "brow", action: "slide" },
  F: { kind: "fist", action: "slide" },
  V: { kind: "bats", action: "slide" },
  K: { kind: "fork", action: "slide" },
  // To be struck
  W: { kind: "wall", action: "strike" },
  P: { kind: "pot", action: "strike" },
  O: { kind: "boulder", action: "strike" },
  X: { kind: "king", action: "strike" },
} as const satisfies Readonly<
  Record<string, Readonly<{ kind: string; action: Action }>>
>
type Letter = keyof typeof KINDS
export type Kind = (typeof KINDS)[Letter]["kind"]

/** Something that comes at the player, and asks for an action to get past it. */
export type Cue = Readonly<{
  kind: Kind
  action: Action
  /** The beat at which the action is due. */
  at: number
  /** The beat at which the jump lands or the slide ends. */
  until: number
  /** What the action plays. */
  tones: readonly Tone[]
  /** The first and the last step in which the action works. */
  opens: number
  closes: number
}>

type Notes = "ends" | "beats" | "all"

/*
 * A bar is eight halves of a beat. A letter is something that comes, and it goes on
 * for as long as there are dashes. What has to be jumped is where the melody goes
 * up, what has to be slid under is where it dips, and what has to be struck is on
 * its accents.
 */
const PHRASES: readonly Readonly<{
  bar: number
  bars: readonly string[]
  /** Which of its notes an action plays, so that the tune is hard to tell yet. */
  notes?: Notes
}>[] = [
  { bar: 2, bars: ["Z---....", "", "M---....", "B---...."], notes: "ends" },
  {
    bar: 6,
    bars: ["H---....", "W.......", "R---....", "V---...."],
    notes: "beats",
  },
  { bar: 10, bars: ["M---....", "P.......", "Z---....", "K---...."] },
  { bar: 14, bars: ["H---....", "W...P...", "M---....", "B---...."] },
  { bar: 18, bars: ["Z---....", "P...P...", "R---....", "V---...."] },
  { bar: 22, bars: ["M---....", "F-..W...", "H---....", "K---...."] },
  { bar: 26, bars: ["R---....", "P...W...", "M---....", "B---...."] },
  { bar: 30, bars: ["H---....", "F-..V-..", "R---....", "K---...."] },
  { bar: 34, bars: ["M---....", "P...P...", "H---....", "W...P..."] },
  { bar: 38, bars: ["R---....", "F-..P...", "M---....", "V---...."] },
  { bar: 42, bars: ["H---....", "W...F-..", "R---....", "B---...."] },
  { bar: 46, bars: ["M---....", "P...W...", "H---....", "M---...."] },
  { bar: 50, bars: ["R---....", "P...P...", "M---....", "K---...."] },
  { bar: 54, bars: ["H---....", "F-..W...", "R---....", "B---...."] },
  { bar: 58, bars: ["M---....", "P...P...", "H---....", "W...P..."] },
  { bar: 62, bars: ["R---....", "W...F-..", "M---....", "V---...."] },
  { bar: 66, bars: ["H---....", "P...W...", "R---....", "K---...."] },
  // One of them has slept through all of it.
  { bar: 70, bars: ["M---....", "F-..V-..", "Z---....", "H---...."] },
  { bar: 74, bars: ["..O.....", "..O.....", "R---....", "B---...."] },
  { bar: 78, bars: ["..O.....", "..O.....", "M---....", "K---...."] },
  { bar: 82, bars: ["..O.....", "..O.....", "..O.O.O.", "O.O.O.O."] },
  { bar: 86, bars: ["....C-----------", "", "..X....."] },
]

type Asked = Omit<Cue, "opens" | "closes">

const readBar = (bar: string, from: number, notes: Notes): Asked[] =>
  [...bar.matchAll(/([A-Z])(-*)[^A-Z]*/g)].map((found) => {
    const [, letter, body] = found
    const at = from + found.index / 2
    const until = at + (body ? (body.length + 1) / 2 : 0)
    const ends = from + (found.index + found[0].length) / 2
    const isPlayed = (tone: Tone) =>
      notes === "all" ||
      (notes === "beats" && Number.isInteger(tone.at)) ||
      tone.at === at ||
      tone.at === until
    const tones = MELODY.filter(
      (tone) => tone.at >= at && tone.at < ends && isPlayed(tone),
    )
    return { ...KINDS[letter as Letter], at, until, tones }
  })

/** How long before and after its moment an action works, in steps at most. */
const EARLY = 17
const LATE = 12
/** Of the time between two moments, so that never two wait at once. */
const SHARE = 0.45

const ASKED = PHRASES.flatMap(({ bar, bars, notes = "all" }) =>
  bars.flatMap((each, i) =>
    readBar(each, (bar - 1 + i) * BEATS_PER_BAR, notes),
  ),
)

/** All that comes at the player, in the order in which it does. */
export const CUES: readonly Cue[] = ASKED.map((cue, i) => {
  const step = stepAt(cue.at)
  const sinceLast = step - stepAt(ASKED[i - 1]?.until ?? 0)
  const toNext = stepAt(ASKED[i + 1]?.at ?? Infinity) - step
  return {
    ...cue,
    opens: Math.ceil(step - Math.min(EARLY, SHARE * sinceLast)),
    closes: Math.floor(step + Math.min(LATE, SHARE * toNext)),
  }
})
