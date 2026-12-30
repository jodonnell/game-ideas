import { Container, Graphics, Rectangle } from "pixi.js"
import { FIELD } from "@/src/sim/field"
import { gate } from "./places/gate"
import { meadow } from "./places/meadow"
import { DEEP, HIGH, WIDE, type Place } from "./places/place"
import { tower } from "./places/tower"

/** Where each of the fights is: ever deeper, and ever later. */
const PLACES: readonly Place[] = [meadow, gate, tower]

/** What is behind the fight. */
export const createRoom = (parent: Container) => {
  const room = new Container()
  room.x = FIELD.width / 2
  parent.addChild(room)
  const moving = new Graphics()
  let still: Container | null = null
  let place = PLACES[0]

  return {
    /** Goes to where this fight is. */
    enter(fight: number) {
      place = PLACES[fight]
      still?.destroy({ children: true })
      const painted = new Graphics()
      place.paint(painted)
      // One picture is quicker to draw than hundreds of stones. It is as sharp as
      // it is when it is closest.
      still = new Container()
      still.addChild(painted)
      still.boundsArea = new Rectangle(-WIDE / 2, -HIGH, WIDE, HIGH + DEEP)
      still.cacheAsTexture({ resolution: 2, antialias: true })
      room.addChild(still, moving)
    },
    draw(clock: number) {
      moving.clear()
      place.stir(moving, clock)
    },
  }
}
