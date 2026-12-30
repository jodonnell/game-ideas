import { clamp, mix, ramp } from "./shapes"

/** The colours of the world in one part of the piece. */
type Palette = Readonly<{
  /** The air, at the top and at the bottom. */
  high: number
  low: number
  far: number
  middle: number
  near: number
  ground: number
  /** The edge that light falls on. */
  rim: number
  /** Whatever comes at the runner: never the colour of what is behind it */
  foe: number
  /** Eyes, fires and whatever else glows. */
  glow: number
}>

type PaletteNow = Palette &
  Readonly<{
    /** How much lighter who comes at the runner is than usual, from 0 to 1 */
    stark: number
  }>

/** The colour of who has just joined, and how much of it there still is */
export type Flood = Readonly<{ color: number; share: number }>
const DRY: Flood = { color: 0, share: 0 }

/** From which bar on it looks like this. */
const PALETTES: readonly (Palette & Readonly<{ bar: number }>)[] = [
  {
    bar: 1,
    high: 0x17404c,
    low: 0xb8703a,
    far: 0x5a5a48,
    middle: 0x1f4c56,
    near: 0x173038,
    ground: 0x0c1b22,
    rim: 0x7fd0b8,
    foe: 0xff8a70,
    glow: 0xffd977,
  },
  {
    bar: 10,
    high: 0x141c4a,
    low: 0x4a7fc8,
    far: 0x345aa0,
    middle: 0x233f78,
    near: 0x182c56,
    ground: 0x0d1833,
    rim: 0x8fc4f4,
    foe: 0xffae5c,
    glow: 0xffd977,
  },
  {
    bar: 18,
    high: 0x0e2c3e,
    low: 0x3fae94,
    far: 0x28806f,
    middle: 0x1c5558,
    near: 0x133b44,
    ground: 0x0a2029,
    rim: 0x98f0c8,
    foe: 0xff86b4,
    glow: 0xffe07a,
  },
  {
    bar: 26,
    high: 0x1c0f38,
    low: 0x84509a,
    far: 0x5f3b80,
    middle: 0x412764,
    near: 0x2c1a49,
    ground: 0x190e2e,
    rim: 0xe0a3d8,
    foe: 0x62e6d0,
    glow: 0xffc65c,
  },
  {
    bar: 34,
    high: 0x1e2a14,
    low: 0xb0a040,
    far: 0x6f7030,
    middle: 0x474f26,
    near: 0x2b331b,
    ground: 0x151a0e,
    rim: 0xe6e08a,
    foe: 0xc79bff,
    glow: 0xffe07a,
  },
  {
    bar: 42,
    high: 0x360d2c,
    low: 0xc9524f,
    far: 0x8f3650,
    middle: 0x5f2142,
    near: 0x3e1532,
    ground: 0x230b1f,
    rim: 0xffb08a,
    foe: 0x72d4e6,
    glow: 0xffd35c,
  },
  {
    bar: 50,
    high: 0x6b1420,
    low: 0xff9a3c,
    far: 0xc8472f,
    middle: 0x861f2c,
    near: 0x4d1022,
    ground: 0x260913,
    rim: 0xffdc8a,
    foe: 0x86c8ff,
    glow: 0xfff2b0,
  },
  {
    bar: 58,
    high: 0x3a0d5c,
    low: 0xf0508a,
    far: 0xa82f78,
    middle: 0x6c1c5e,
    near: 0x3f0f45,
    ground: 0x1f0826,
    rim: 0xffb3dc,
    foe: 0x74e4ff,
    glow: 0xfff2b0,
  },
  {
    bar: 66,
    high: 0x7a1a10,
    low: 0xffb52e,
    far: 0xbd4d18,
    middle: 0x8f2c1c,
    near: 0x541616,
    ground: 0x290c0c,
    rim: 0xffe59a,
    foe: 0x8fd0ff,
    glow: 0xfff2b0,
  },
  {
    bar: 74,
    high: 0x25050f,
    low: 0xe2322b,
    far: 0x8e1622,
    middle: 0x540d1b,
    near: 0x2f0813,
    ground: 0x15040a,
    rim: 0xff8f5e,
    foe: 0x6cd8ff,
    glow: 0xfff2b0,
  },
  // The day comes in through the cracks.
  {
    bar: 85.4,
    high: 0x8a3418,
    low: 0xffc766,
    far: 0xc8642e,
    middle: 0x964224,
    near: 0x5a2418,
    ground: 0x2c100c,
    rim: 0xfff0b8,
    foe: 0x9fd8ff,
    glow: 0xfffbe0,
  },
  {
    bar: 88.3,
    high: 0x5b8fc4,
    low: 0xffe3b0,
    far: 0xc7b3c4,
    middle: 0x8d86a8,
    near: 0x5a5a80,
    ground: 0x2f3557,
    rim: 0xfff4d6,
    foe: 0xfff4d6,
    glow: 0xffd35c,
  },
]

export const mixColors = (from: number, to: number, share: number) => {
  const part = (shift: number) =>
    Math.round(mix((from >> shift) & 255, (to >> shift) & 255, share)) << shift
  return part(16) | part(8) | part(0)
}

/** The colours at a bar. One goes over into the next in a bar or so. */
const blendAt = (bar: number): Palette => {
  const i = Math.max(
    0,
    PALETTES.findLastIndex((each) => each.bar <= bar),
  )
  const to = PALETTES[i]
  const from = PALETTES[i - 1] ?? to
  const share = ramp(
    bar,
    to.bar,
    to.bar + (i === PALETTES.length - 1 ? 0.5 : 1.2),
  )
  if (share === 1) return to
  return {
    high: mixColors(from.high, to.high, share),
    low: mixColors(from.low, to.low, share),
    far: mixColors(from.far, to.far, share),
    middle: mixColors(from.middle, to.middle, share),
    near: mixColors(from.near, to.near, share),
    ground: mixColors(from.ground, to.ground, share),
    rim: mixColors(from.rim, to.rim, share),
    foe: mixColors(from.foe, to.foe, share),
    glow: mixColors(from.glow, to.glow, share),
  }
}

/** Without music, a colour is hardly more than a shade of night. The first
 * instrument that joins brings the most of it. */
const fade = (color: number, fullness: number): number => {
  const red = (color >> 16) & 255
  const green = (color >> 8) & 255
  const blue = color & 255
  const light = 0.3 * red + 0.55 * green + 0.15 * blue
  const night = [0.82, 1, 1.22]
  const share = mix(0.1, 1.12, clamp(fullness) ** 0.4)
  return [red, green, blue].reduce((sum, part, i) => {
    const now = mix(light * night[i], part, share)
    return (sum << 8) | Math.round(clamp(now, 0, 255))
  }, 0)
}

/**
 * The colours at a bar, with as much colour in them as there is orchestra: from 0,
 * without any, to 1. Who has just joined floods it with their own.
 */
export const paletteAt = (
  bar: number,
  fullness: number,
  flood: Flood = DRY,
): PaletteNow => {
  const all = blendAt(bar)
  const flooded = (color: number, most: number) =>
    mixColors(fade(color, fullness), flood.color, most * flood.share)
  return {
    high: fade(all.high, fullness),
    low: flooded(all.low, 0.75),
    far: flooded(all.far, 0.45),
    middle: flooded(all.middle, 0.2),
    near: fade(all.near, fullness),
    ground: fade(all.ground, fullness),
    // What glows is what one has to look out for.
    foe: all.foe,
    // At its fastest, it is told by how light it is, and not by its colour alone.
    stark: 0.55 * ramp(bar, 42, 51),
    rim: fade(all.rim, 0.05 + 0.95 * fullness),
    glow: all.glow,
  }
}

/** The colour of who comes at the runner: that of the hall, with some of their own */
export const foeColor = (
  palette: PaletteNow,
  hall: "ground" | "near" | "middle",
  share: number,
) => mixColors(palette[hall], palette.foe, share + (1 - share) * palette.stark)
