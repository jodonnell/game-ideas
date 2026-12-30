export const TILINGS = [
  "triangles",
  "shards",
  "rhombs",
  "scales",
  "petals",
] as const

/** What a glass does that no kaleidoscope can. */
export const WONDERS = [
  "none",
  "falls",
  "breathes",
  "turns",
  "meshes",
  "ends",
] as const
export type Wonder = (typeof WONDERS)[number]

/** How the glass is cut into panes. */
export type Tiling = (typeof TILINGS)[number]

export const VERTEX = /* glsl */ `#version 300 es
in vec2 aPosition;
in vec2 aUV;
out vec2 vUV;
uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;
void main() {
  mat3 toScreen = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
  gl_Position = vec4((toScreen * vec3(aPosition, 1.0)).xy, 0.0, 1.0);
  vUV = aUV;
}
`

/**
 * How wide and high the trails are. They reach as far as the corners of the field in each
 * direction, as any part of them may be the one that is folded over all.
 */
export const TRAILS = 1480

/** Angles are clockwise from the top, as on the circle that the player goes round. */
const COMMON = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUV;
out vec4 finalColor;
const vec2 FIELD = vec2(1280.0, 720.0);
const float TRAILS = ${TRAILS}.0;
const float TURN = 6.2831853;

float foldAngle(float angle, float tilt, float folds) {
  float part = TURN / folds;
  float from = mod(angle - tilt, part);
  return min(from, part - from);
}
// Where an angle and a radius are in the trails.
vec2 uvAt(float angle, float radius) {
  return 0.5 + radius * vec2(sin(angle), -cos(angle)) / TRAILS;
}
`

/** The trails of the last step, folded, drawn in and turned, with the fresh paint. */
export const TRAILS_FRAGMENT = /* glsl */ `${COMMON}
uniform sampler2D uTrails;
uniform sampler2D uFresh;
uniform vec2 uFold;
uniform float uZoom;
uniform float uSwirl;
uniform float uKeep;

void main() {
  vec2 p = (vUV - 0.5) * TRAILS;
  float radius = length(p);
  float angle = foldAngle(atan(p.x, -p.y), uFold.y, uFold.x) + uFold.y;
  vec3 old = texture(uTrails, uvAt(angle + uSwirl, radius * uZoom)).rgb;
  vec4 fresh = texture(uFresh, uvAt(angle, radius));
  vec3 color = max(old * uKeep - 0.0015, 0.0);
  // Fresh paint covers the old.
  finalColor = vec4(color * (1.0 - fresh.a) + fresh.rgb, 1.0);
}
`

/** The panes, with lead between them, lit by the trails. */
export const GLASS_FRAGMENT = /* glsl */ `${COMMON}
uniform sampler2D uTrails;
uniform vec4 uPanes[8];
uniform vec4 uPaints[4];
uniform vec4 uCut[2];
uniform vec4 uFlow[2];
// For the old look and the new: how far it bends, how often, its ripples and its wonder
uniform vec4 uLife[2];
uniform float uWave;
uniform float uLight;
// How much of the beat is over, from 0 to 1, or -1 if the glass is to be calm
uniform float uBeat;
uniform vec4 uSlip;

float hash(vec2 p) {
  p = fract(p * vec2(0.1031, 0.1130));
  p += dot(p, p.yx + 33.33);
  return fract((p.x + p.y) * p.x * 7.13);
}

vec2 hashes(vec2 p) {
  p = fract(p * vec2(0.1031, 0.1130));
  p += dot(p, p.yx + 33.33);
  return fract((p.x + p.y) * p * 7.13);
}

struct Pane {
  // How far it is to the lead
  float edge;
  // A number of its own, from 0 to 1
  float id;
  float slope;
  // Its middle
  vec2 heart;
};

Pane triangles(vec2 p) {
  vec2 s = vec2(p.x - p.y * 0.57735, p.y * 1.1547);
  vec2 i = floor(s);
  vec2 f = fract(s);
  bool lower = f.x > f.y;
  vec3 sides = lower ? vec3(1.0 - f.x, f.x - f.y, f.y) : vec3(1.0 - f.y, f.y - f.x, f.x);
  vec2 heart = i + (lower ? vec2(0.667, 0.333) : vec2(0.333, 0.667));
  heart.y /= 1.1547;
  heart.x += heart.y * 0.57735;
  float edge = min(sides.x, min(sides.y, sides.z));
  return Pane(edge, hash(i * 2.0 + (lower ? 1.0 : 0.0)), sides.x - sides.z, heart);
}
Pane shards(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  float first = 9.0;
  float second = 9.0;
  vec2 nearest = vec2(0.0);
  vec2 way = vec2(0.0);
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 cell = vec2(float(x), float(y));
      vec2 to = cell + 0.15 + 0.7 * hashes(i + cell) - f;
      float d = dot(to, to);
      if (d < first) {
        second = first;
        first = d;
        nearest = i + cell;
        way = to;
      } else if (d < second) second = d;
    }
  }
  return Pane((sqrt(second) - sqrt(first)) * 0.6, hash(nearest + 11.0), way.x + way.y, p + way);
}
Pane rhombs(vec2 p) {
  vec2 s = vec2(p.x + p.y, p.x - p.y) * 0.75;
  vec2 f = fract(s);
  vec2 side = min(f, 1.0 - f);
  vec2 heart = floor(s) + 0.5;
  heart = vec2(heart.x + heart.y, heart.x - heart.y) / 1.5;
  return Pane(min(side.x, side.y), hash(floor(s)), f.x - f.y, heart);
}
Pane scales(vec2 p) {
  for (int k = 0; k < 2; k++) {
    float row = floor(p.y) + 1.0 - float(k);
    float shift = 0.5 * mod(row, 2.0);
    vec2 center = vec2(floor(p.x + shift) + 0.5 - shift, row);
    vec2 to = p - center;
    float d = length(to * vec2(1.0, 0.62));
    if (d < 0.62) return Pane(0.62 - d, hash(center), to.y, center);
  }
  return Pane(0.0, 0.0, 0.0, p);
}
Pane petals(vec2 p) {
  float bend = 0.28 * sin(p.y * TURN * 0.5);
  vec2 s = vec2(p.x + bend, p.y);
  vec2 f = fract(s);
  vec2 side = min(f, 1.0 - f);
  return Pane(min(side.x, side.y), hash(floor(s)), f.x - 0.5 + bend, floor(s) + 0.5);
}

Pane paneAt(int tiling, vec2 at) {
  if (tiling == 0) return triangles(at);
  if (tiling == 1) return shards(at);
  if (tiling == 2) return rhombs(at);
  if (tiling == 3) return scales(at);
  return petals(at);
}

vec2 slipped(vec2 p, float angle, float far) {
  vec2 way = vec2(sin(angle), -cos(angle));
  float side = sign(dot(p, vec2(-way.y, way.x)));
  return p + way * side * far;
}

// Where the wheels begin that turn against each other
const float WHEEL = 235.0;
const float OUTER = 430.0;

// How bright a line is where the paint gets thicker, and along steps in how old it is
float lineAt(float much, vec2 slope) {
  float steep = length(slope);
  float steps = much * 7.0;
  float wide = max(fwidth(steps), 0.02) * 1.6;
  float contour = 1.0 - smoothstep(0.0, wide, abs(fract(steps - 0.5) - 0.5));
  // Where they are too close to tell apart, they would only flicker.
  contour *= smoothstep(0.35, 0.12, fwidth(steps));
  // Where it is all as thick, there is no line, but a whole patch.
  contour *= smoothstep(0.015, 0.05, steep);
  return smoothstep(0.08, 0.5, steep) + 0.5 * contour * smoothstep(0.08, 0.2, much);
}

// Without any glass it is night. What was painted is drawn in lines of light, among
// threads that weave their way into the middle, and stars that fall there.
vec3 lightAt(float folded, float radius, float flowed, int which) {
  float angle = folded + uCut[which].y;
  float depth = log(max(radius, 1.0) / 60.0);
  // Further than from one pixel of the trails to the next, or their edges would show.
  float off = 5.0;
  vec2 much = texture(uTrails, uvAt(angle, radius)).rg;
  float turn = off / max(radius, 30.0);
  vec2 inside = texture(uTrails, uvAt(angle, radius - off)).rg;
  vec2 outside = texture(uTrails, uvAt(angle, radius + off)).rg;
  vec2 left = texture(uTrails, uvAt(angle - turn, radius)).rg;
  vec2 right = texture(uTrails, uvAt(angle + turn, radius)).rg;
  vec2 along = outside - inside;
  vec2 across = right - left;
  much = 0.2 * (much + inside + outside + left + right);
  vec3 color = vec3(0.0);
  color += uPaints[which * 2].rgb * (0.13 * much.r + lineAt(much.r, vec2(along.r, across.r)));
  color += uPaints[which * 2 + 1].rgb * (0.13 * much.g + lineAt(much.g, vec2(along.g, across.g)));
  float wedge = 0.5 * TURN / uCut[which].x;
  for (int k = 0; k < 4; k++) {
    float own = float(k);
    float sway = sin(depth * (1.3 + 0.6 * own) + flowed * (2.0 + own) + own * 1.9);
    float far = abs(folded - wedge * (0.5 + 0.5 * sway)) * radius;
    // Light runs along them.
    float run = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(depth * 5.0 + flowed * 7.0 + own * 2.4), 3.0);
    float glow = 1.0 / (1.0 + far * far / 5.0) + 0.16 / (1.0 + far / 14.0);
    color += mix(uPaints[which * 2].rgb, uPaints[which * 2 + 1].rgb, own / 3.0) * glow * run;
  }
  vec2 at = vec2(angle * 16.0, (depth + flowed) * 8.0);
  vec2 cell = floor(at);
  vec2 to = fract(at) - 0.25 - 0.5 * hashes(cell);
  color += vec3(0.4, 0.55, 0.9) * smoothstep(0.1, 0.02, length(to)) * step(0.72, hash(cell + 3.0));
  color += uPanes[which * 4].rgb;
  color *= min(1.0, 0.33 / max(dot(color, vec3(0.299, 0.587, 0.114)), 0.001));
  return color * mix(0.25, 1.0, smoothstep(150.0, 330.0, radius)) * smoothstep(8.0, 60.0, radius);
}

void main() {
  vec2 p = (vUV - 0.5) * FIELD;
  p = slipped(slipped(p, uSlip.x, uSlip.y), uSlip.z, uSlip.w);
  float radius = length(p);
  float angle = atan(p.x, -p.y);
  int which = radius < uWave ? 1 : 0;
  vec4 cut = uCut[which];
  vec2 flowed = uFlow[which].xy;
  vec4 life = uLife[which];
  int wonder = int(life.w + 0.5);
  // Like the wheels of a clock, far from the circle: each quarter between the mirrors
  // turns against the next, and each ring against the one within.
  float gap = 99.0;
  if (wonder == 4 && uBeat >= 0.0 && radius > WHEEL) {
    vec2 aside = vec2(dot(p, vec2(cos(cut.y), sin(cut.y))), dot(p, vec2(sin(cut.y), -cos(cut.y))));
    float way = sign(aside.x) * sign(aside.y) * (radius > OUTER ? -1.6 : 1.0);
    angle += way * flowed.x * 0.8;
    gap = min(radius - WHEEL, abs(radius - OUTER));
  }
  float folded = foldAngle(angle, cut.y, cut.x);
  if (wonder == 5) {
    finalColor = vec4(lightAt(folded, radius, flowed.x, which) * uLight, 1.0);
    return;
  }

  // Seen down a tunnel: each pane is as much smaller as it is nearer to the middle.
  vec2 scale = vec2(cut.x * 3.0 / TURN, 1.6) * cut.w;
  vec2 shift = vec2(flowed.y * 2.0 * cut.w, flowed.x * scale.y);
  float depth = log(max(radius, 1.0) / 60.0);
  float bend = life.x * sin(depth * life.y + flowed.x * 3.0);
  vec2 at = vec2(folded + bend, depth) * scale + shift;
  int tiling = int(cut.z + 0.5);
  // All that is wild is out here, and fades towards the circle.
  float wild = smoothstep(190.0, 420.0, radius);
  // On each beat a swell goes out through the glass, and lifts its panes.
  float swell = sin(depth * 5.0 - uBeat * TURN);
  if (wonder == 2 && uBeat >= 0.0) at.y += 0.3 * wild * swell;
  // The rings turn against each other on their way in, until they are near the circle.
  float turned = 0.0;
  if (wonder == 3 && uBeat >= 0.0) {
    float ring = floor(at.y);
    float far = max(0.0, (ring + 0.5 - shift.y) / scale.y - 1.4);
    turned = (mod(ring, 2.0) * 2.0 - 1.0) * far * 1.3 * scale.x;
  }
  at.x += turned;
  Pane pane = paneAt(tiling, at);

  float pick = pane.id * 3.999;
  vec3 color = uPanes[which * 4 + int(pick)].rgb;
  color *= 0.55 + 0.45 * fract(pick);

  // Each pane is lit by the paint behind its middle, all of it at once. Where there
  // is paint, it takes the place of the pane's own colour. Added up, the two would be
  // white, which only selves are.
  vec2 heart = (pane.heart - shift) / scale;
  heart.x -= turned / scale.x + life.x * sin(heart.y * life.y + flowed.x * 3.0);
  vec2 much = texture(uTrails, uvAt(heart.x + cut.y, 60.0 * exp(heart.y))).rg;
  // It takes the paint there is more of. Mixed, the two would be grey.
  vec3 light = uPaints[which * 2 + (much.g > much.r ? 1 : 0)].rgb;
  float lit = smoothstep(0.12, 0.55, max(much.r, much.g));
  color = mix(color * 0.8, light * (0.8 + 0.4 * pane.id), lit);
  color *= 1.0 + 0.5 * pane.slope;
  if (wonder == 2 && uBeat >= 0.0) color *= 1.0 + 0.25 * wild * swell;

  // Each pane is cut at a slant along the lead, and the side towards the light from
  // above shines. The slant is as wide on the screen for a large pane as for a small.
  vec2 slant = vec2(dFdx(pane.edge), dFdy(pane.edge));
  float steep = length(slant);
  float onEdge = 1.0 - smoothstep(0.0, 1.0, (pane.edge - 0.04) / max(steep * 22.0, 0.0001));
  float facing = dot(slant / max(steep, 0.0001), vec2(-0.5, 0.86));
  color *= 1.0 + onEdge * (facing > 0.0 ? 1.1 * facing : 0.55 * facing);

  // Some panes are open. Through them one looks down a shaft: its walls go by more
  // slowly, and are darker and bluer, the deeper they are.
  float open = smoothstep(0.05, 0.08, pane.edge) * smoothstep(170.0, 260.0, radius);
  if (wonder == 1 && open > 0.0 && fract(pane.id * 7.0) < 0.55) {
    vec3 below = vec3(0.0);
    for (int k = 1; k <= 3; k++) {
      float deep = float(k);
      vec2 there = at * (1.0 + 0.35 * deep) - shift * (0.35 * deep + 1.0 - 1.0 / (1.0 + deep)) + 31.0 * deep;
      Pane lower = paneAt(tiling, there);
      if (k < 3 && fract(lower.id * 7.0) < 0.5) continue;
      vec3 its = mix(vec3(0.02, 0.32, 0.62), vec3(0.03, 0.12, 0.4), deep / 3.0);
      its *= (0.55 + 0.45 * lower.id) * (2.0 - 0.5 * deep);
      below = its * smoothstep(0.02, 0.2, lower.edge);
      break;
    }
    // The rim of the hole throws a shadow on what is below.
    below *= smoothstep(0.06, 0.34, pane.edge);
    color = mix(color, below, open);
  }

  // However it is lit, it is never as bright as the darkest stone.
  color = min(color, vec3(0.72));
  color *= min(1.0, 0.33 / max(dot(color, vec3(0.299, 0.587, 0.114)), 0.001));

  // In a lit pane, ripples go from the lead to its middle, slowly enough not to flicker.
  // Close to the circle there are none, as that is where one looks for a way through.
  float ripple = pane.edge * life.z - flowed.x * 1.1;
  float soft = min(fwidth(ripple), 0.5);
  float wave = abs(fract(ripple) - 0.5) * 2.0;
  color *= 1.0 - 0.2 * lit * smoothstep(250.0, 480.0, radius) * smoothstep(0.5 - soft, 0.5 + soft, wave);

  // As the look changes, the old panes shrink into nothing and the new ones grow.
  float gone = 1.0 - smoothstep(0.0, 45.0, abs(radius - uWave));
  float lead = smoothstep(0.02, 0.05, pane.edge - gone * 0.14);
  // Near the circle the lead is fainter, so that its lines aren't in the way there.
  color *= mix(mix(0.62, 0.08, smoothstep(170.0, 360.0, radius)) * (1.0 - gone), 1.0, lead);
  color *= smoothstep(1.0, 5.0, gap);

  // It is calm around the circle where the selves are, and black in the middle.
  color *= mix(0.38, 1.0, smoothstep(140.0, 400.0, radius)) * smoothstep(8.0, 60.0, radius);
  color *= 1.0 - 0.45 * smoothstep(420.0, 760.0, radius);
  finalColor = vec4(color * uLight, 1.0);
}
`

export const PIECES_VERTEX = /* glsl */ `#version 300 es
in vec2 aPosition;
in vec2 aUV;
in vec2 aSide;
in float aLight;
out vec2 vUV;
out vec2 vSide;
out float vLight;
uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;
void main() {
  mat3 toScreen = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
  gl_Position = vec4((toScreen * vec3(aPosition, 1.0)).xy, 0.0, 1.0);
  vUV = aUV;
  vSide = aSide;
  vLight = aLight;
}
`

/** Pieces of a picture. Where it broke, they shine. */
export const PIECES_FRAGMENT = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUV;
in vec2 vSide;
in float vLight;
out vec4 finalColor;
uniform sampler2D uPicture;
void main() {
  vec2 side = min(vSide, 1.0 - vSide) / max(fwidth(vSide), vec2(0.00001));
  float rim = 1.0 - smoothstep(1.0, 3.0, min(side.x, side.y));
  vec3 color = texture(uPicture, vUV).rgb * vLight;
  finalColor = vec4(mix(color, vec3(0.42, 0.56, 0.82) * vLight, rim), 1.0);
}
`
