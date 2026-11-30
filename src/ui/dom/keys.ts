/**
 * The keyboard: each command's and map view's key from the tool table
 * (`view/tools.ts`), the speeds on 1, 2, and 3, space to pause, and Esc to
 * step back (drop a stroke, put the tool down, close the panel).
 */
import { Keyboard } from "@typeonce/ritmo-browser"

import type { Interaction } from "../../view/contracts.ts"
import { commands, mapViews, type Command, type MapViewId } from "../../view/tools.ts"
import type { Controls } from "./controls.ts"

/**
 * `sheet.escape`: Esc puts away the card open over the map, if any (`true`: that was all Esc did);
 * `sheet.blocked`: the keys are not the map's now. Keys typed in a field (the sign-up's address, a share
 * link), Enter and Space on a button reached by Tab, and every key while a modal sheet is open (`modal` in
 * kit/dom.ts: it answers its own Esc) are the page's (`Keyboard.actions` leaves them): none of them reaches the town. The keys are read once a frame (`frame`, from the page's `syncPage`).
 */
export const bindKeys = (
  ui: Interaction,
  sheet: { readonly escape: () => boolean | void; readonly blocked: () => boolean },
  cancelStroke: () => void,
  controls: Pick<Controls, "choose" | "toggleMenu" | "setSpeed" | "togglePause" | "setView" | "refreshTools">
) => {
  const letters = new Map<string, () => void>()
  for (const command of Object.values(commands) as Array<Command>) {
    const action = command.action
    if (!command.key || command.key.length !== 1) continue
    letters.set(command.key.toLowerCase(), () => ("tool" in action ? controls.choose(action.tool) : "menu" in action ? controls.toggleMenu(action.menu) : undefined))
  }
  for (const view of Object.keys(mapViews) as Array<MapViewId>)
    letters.set(mapViews[view].key.toLowerCase(), () => controls.setView(ui.view === view ? "none" : view))

  // Each letter is its own action, named by the letter.
  const letterKeys = Keyboard.actions(window, Object.fromEntries([...letters.keys()].map((letter): [string, Keyboard.Keys] => [letter, [letter]])))
  const keys = Keyboard.actions(window, {
    pause: [" "],
    speed1: ["1"],
    speed2: ["2"],
    speed4: ["3"],
    escape: ["Escape"]
  })
  return {
    /** Once a frame: does what the keys pressed since the last frame ask for. */
    frame: () => {
      const { actions } = keys.snapshot()
      const typed = letterKeys.snapshot().actions
      if (actions.escape.pressed && sheet.escape() === true) return
      if (sheet.blocked()) return
      if (actions.pause.pressed) controls.togglePause()
      if (actions.speed1.pressed) controls.setSpeed(1)
      if (actions.speed2.pressed) controls.setSpeed(2)
      if (actions.speed4.pressed) controls.setSpeed(4)
      if (actions.escape.pressed) {
        // A stroke being drawn or held is dropped first; the tool stays.
        if (ui.dragFrom) cancelStroke()
        else if (ui.tool !== "select") controls.choose("select")
        else if (ui.menu) ui.menu = null
        else ui.selected = null
        controls.refreshTools()
      }
      for (const [letter, act] of letters) if (typed[letter]?.pressed) act()
    },
    dispose: () => {
      keys.dispose()
      letterKeys.dispose()
    }
  }
}
