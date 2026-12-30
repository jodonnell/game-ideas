import { Container, Graphics, Text } from "pixi.js"
import { FIELD } from "@/src/sim/field"
import { BOSS } from "../sim/boss"
import { PLAYER } from "../sim/player"
import { outcome, type State } from "../sim/rules"
import { COLORS } from "./colors"
import { show } from "./show"

const BAR = {
  x: FIELD.width / 2 - 300,
  y: 664,
  width: 600,
  height: 13,
} as const

/** The health of both. */
export const createHud = () => {
  const view = new Container()
  const bars = new Graphics()
  const name = new Text({
    text: "THE MILLSTONE",
    style: {
      fontFamily: "Open Sans",
      fontSize: 16,
      letterSpacing: 6,
      fill: COLORS.eye,
      stroke: { color: COLORS.outline, width: 5 },
    },
  })
  // The page writes the outcome over this.
  const band = new Graphics().rect(0, 198, FIELD.width, 96).fill(COLORS.outline)
  show(band, 0)
  const status = new Container()
  status.addChild(bars, name)
  name.anchor.set(0, 0.5)
  name.position.set(BAR.x + BAR.width + 20, BAR.y + BAR.height / 2)
  view.addChild(band, status)
  /** What was just lost is seen for a moment. */
  let lost: number = BOSS.health
  let shownHealth = 0
  let healthBefore: number = BOSS.health
  /** Lights up as it loses much at once: from 1 down to 0. */
  let struck = 0

  return {
    view,
    onStep(state: State) {
      const { boss, stepsOver } = state
      if (outcome(state) !== null) show(band, Math.min(0.85, band.alpha + 0.08))
      if (boss.health === 0) show(status, Math.max(0, 1 - stepsOver / 60))
      struck = healthBefore - boss.health > 1 ? 1 : Math.max(0, struck - 0.05)
      healthBefore = boss.health
      lost = Math.max(boss.health, lost - 0.35)
      if (boss.act !== "enter" || boss.stepsLeft < 40) {
        shownHealth = Math.min(1, shownHealth + 0.03)
      }
    },
    draw({ player, boss }: State, time: number) {
      name.alpha = shownHealth
      const wide = (health: number) =>
        BAR.width * Math.min(health / BOSS.health, shownHealth)
      bars.clear()
      if (shownHealth > 0) {
        bars
          .roundRect(BAR.x - 4, BAR.y - 4, BAR.width + 8, BAR.height + 8, 6)
          .fill(COLORS.outline)
          .stroke({ color: COLORS.player, width: 5, alpha: struck })
          .rect(BAR.x, BAR.y, wide(lost), BAR.height)
          .fill(COLORS.white)
          .rect(BAR.x, BAR.y, wide(boss.health), BAR.height)
          .fill(COLORS.dangerLight)
          // Half its health, where it gets angry.
          .rect(FIELD.width / 2 - 2, BAR.y - 4, 4, BAR.height + 8)
          .fill(COLORS.outline)
      }
      for (let i = 0; i < PLAYER.health; i += 1) {
        const x = BAR.x - 150 + i * 34
        const y = BAR.y + BAR.height / 2
        const isLast = player.health === 1 && i === 0
        const beat = isLast ? Math.max(0, Math.sin(time * 0.18)) * 4 : 0
        bars
          .circle(x, y, 14 + beat)
          .fill(isLast ? COLORS.white : COLORS.outline)
        bars
          .circle(x, y, 10)
          .fill(i < player.health ? COLORS.player : COLORS.wallLight)
      }
    },
  }
}
