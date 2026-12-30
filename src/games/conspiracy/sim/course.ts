import { BEATS_PER_BAR, MELODY, type Tone } from "./score"
import { stepAt } from "./tempo"

export type Action = "jump" | "slide" | "strike"

/** Something that comes at the player, and asks for an action to get past it. */
export type Cue = Readonly<{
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

const ACTIONS: Readonly<Record<string, Action>> = {
  J: "jump",
  D: "slide",
  S: "strike",
}

type Notes = "ends" | "beats" | "all"

/*
 * A bar is eight halves of a beat: J is a jump, D a slide (down) and S a strike,
 * which goes on for as long as there are dashes. The jumps are where the melody
 * goes up, the slides where it dips, and the strikes on its accents.
 */
const PHRASES: readonly Readonly<{
  bar: number
  bars: readonly string[]
  /** Which of its notes an action plays, so that the tune is hard to tell yet. */
  notes?: Notes
}>[] = [
  { bar: 2, bars: ["J---....", "", "J---....", ""], notes: "ends" },
  {
    bar: 6,
    bars: ["J---....", "", "J---....", "D---...."],
    notes: "beats",
  },
  { bar: 10, bars: ["J---....", "S.......", "J---....", "D---...."] },
  { bar: 14, bars: ["J---....", "S...S...", "J---....", "D---...."] },
  { bar: 18, bars: ["J---....", "S...S...", "J---....", "D---...."] },
  { bar: 22, bars: ["J---....", "D-..S...", "J---....", "D---...."] },
  { bar: 26, bars: ["J---....", "S...S...", "J---....", "D---...."] },
  { bar: 30, bars: ["J---....", "D-..D-..", "J---....", "D---...."] },
  { bar: 34, bars: ["J---....", "S...S...", "J---....", "S...S..."] },
  { bar: 38, bars: ["J---....", "D-..S...", "J---....", "D---...."] },
  { bar: 42, bars: ["J---....", "S...D-..", "J---....", "D---...."] },
  { bar: 46, bars: ["J---....", "S...S...", "J---....", "J---...."] },
  { bar: 50, bars: ["J---....", "S...S...", "J---....", "D---...."] },
  { bar: 54, bars: ["J---....", "D-..S...", "J---....", "D---...."] },
  { bar: 58, bars: ["J---....", "S...S...", "J---....", "S...S..."] },
  { bar: 62, bars: ["J---....", "S...D-..", "J---....", "D---...."] },
  { bar: 66, bars: ["J---....", "S...S...", "J---....", "D---...."] },
  { bar: 70, bars: ["J---....", "D-..D-..", "J---....", "J---...."] },
  { bar: 74, bars: ["..S.....", "..S.....", "J---....", "D---...."] },
  { bar: 78, bars: ["..S.....", "..S.....", "J---....", "D---...."] },
  { bar: 82, bars: ["..S.....", "..S.....", "..S.S.S.", "S.S.S.S."] },
  { bar: 86, bars: ["....J-----------", "", "..S....."] },
]

type Asked = Omit<Cue, "opens" | "closes">

const readBar = (bar: string, from: number, notes: Notes): Asked[] =>
  [...bar.matchAll(/([JDS])(-*)[^JDS]*/g)].map((found) => {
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
    return { action: ACTIONS[letter], at, until, tones }
  })

/** How long before and after its moment an action works, in steps at most. */
const EARLY = 14
const LATE = 10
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
