/** The few DOM helpers every part of the page builds with. */

export const el = <K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text = "") => {
  const node = document.createElement(tag)
  node.className = className
  node.textContent = text
  return node
}

/**
 * Makes `box` (a `.dialog`, shown while `.open`) a modal dialog over the map: `aria-modal`, so while it is shown
 * `Keyboard.actions` leaves every key to the page, and its sheet scrolls by keyboard and its buttons take Enter and
 * Space as the browser's own. Its keys are then its own: `onEscape` answers Esc anywhere in it, and keeps the key from
 * the game. Give each sheet in it `sheet(...)`: a click on its text then leaves focus in the sheet, so Esc still
 * reaches the box and the keys scroll the sheet.
 */
export const modal = (box: HTMLElement, onEscape?: () => void) => {
  box.setAttribute("role", "dialog")
  box.setAttribute("aria-modal", "true")
  if (onEscape) box.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return
    event.preventDefault()
    onEscape()
  })
  return box
}

/** A modal dialog's sheet (`.sheet`, with `className`'s other classes): focusable, so a click in it keeps focus in the dialog. */
export const sheet = (className = "") => {
  const node = el("div", className === "" ? "sheet" : `sheet ${className}`)
  node.tabIndex = -1
  return node
}

/**
 * Sets a node's markup only when it changed. Rewriting it every frame would
 * replace the element under the pointer between press and release, and the
 * browser then drops the click.
 */
export const setHtml = (node: HTMLElement, html: string) => {
  if (node.dataset.html === html) return
  node.dataset.html = html
  node.innerHTML = html
}

export const escapeHtml = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")

export const hex = (color: number) => `#${color.toString(16).padStart(6, "0")}`
