/**
 * A camera key held down acts again and again, as it did when the camera
 * listened to the browser's own key repeat: once when it goes down, then,
 * after `REPEAT_DELAY` seconds held, every `REPEAT_EVERY` seconds.
 * `Keyboard.actions` reports a press once (it never presses on auto-repeat),
 * so the repeat is counted here from each frame's snapshot.
 */
import type { Controls } from "@typeonce/ritmo-browser"

/** Seconds a key is held before it repeats (a browser's usual delay). */
export const REPEAT_DELAY = 0.5
/** Seconds between repeats while it stays held (a browser's usual rate, about 30 a second). */
export const REPEAT_EVERY = 1 / 30

/** How many repeats a key held for `seconds` has made, the press itself not counted. */
const repeatsAfter = (seconds: number) => (seconds < REPEAT_DELAY ? 0 : Math.floor((seconds - REPEAT_DELAY) / REPEAT_EVERY) + 1)

/** Counts, per action, how many times it acts this frame: its press, and the repeats since the last frame. */
export const keyRepeat = <Name extends string>() => {
  const heldFor = new Map<Name, number>()
  return (name: Name, state: Controls.ActionState, seconds: number): number => {
    if (state.pressed) {
      if (state.held) heldFor.set(name, 0)
      else heldFor.delete(name)
      return 1
    }
    if (!state.held) {
      heldFor.delete(name)
      return 0
    }
    const before = heldFor.get(name) ?? 0
    const after = before + seconds
    heldFor.set(name, after)
    return repeatsAfter(after) - repeatsAfter(before)
  }
}
