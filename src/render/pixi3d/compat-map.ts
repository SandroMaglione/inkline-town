import { GRID, type Point } from "../../game/world/iso.ts"
import type { GameScene } from "./scene.ts"

type Tile = { x: number; y: number; size: number }
type Snapshot = {
  readonly resources: Record<string, unknown>
  readonly entities: ReadonlyArray<{ readonly components: Record<string, unknown> }>
}
type Mark = { at: Point; size: number; height: number; color: string; round: boolean }

/** A projected Canvas 2D map for Pages. It observes the real town and leaves all
 * pointer events on the original canvas, so editing and camera controls still work. */
export function installCompatMap(stage: GameScene, snapshot: () => Snapshot) {
  const canvas = document.createElement("canvas")
  const ctx = canvas.getContext("2d")
  if (!ctx) return
  canvas.className = "civ-compat-map"
  canvas.setAttribute("aria-label", "Mapa da cidade em modo de compatibilidade")
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none"
  stage.canvas.after(canvas)

  const button = document.createElement("button")
  button.type = "button"
  button.className = "civ-map-mode"
  button.style.cssText = "position:fixed;left:16px;bottom:calc(116px + env(safe-area-inset-bottom));z-index:3;padding:7px 10px;border:1px solid #c9cec4;border-radius:7px;background:#f7f8f4;color:#28362f;font:13px system-ui;cursor:pointer"
  button.setAttribute("aria-label", "Alternar entre mapa 2D e 3D")
  document.body.append(button)

  let visible = new URLSearchParams(location.search).get("map") !== "3d"
  const syncButton = () => {
    canvas.style.display = visible ? "block" : "none"
    button.textContent = visible ? "Mapa 2D · Ver 3D" : "Mapa 3D · Ver 2D"
    button.setAttribute("aria-pressed", String(visible))
  }
  const repaint = () => {
    if (!visible) return
    const w = canvas.clientWidth, h = canvas.clientHeight
    if (!w || !h) return
    let s: Snapshot
    try { s = snapshot() } catch { return }
    const mask = (s.resources["Town/Land"] as { mask?: unknown } | undefined)?.mask
    if (typeof mask !== "string" || mask.length !== GRID * GRID || !mask.includes("1")) return

    const dpr = Math.min(devicePixelRatio || 1, 2)
    const dw = Math.round(w * dpr), dh = Math.round(h * dpr)
    if (canvas.width !== dw) canvas.width = dw
    if (canvas.height !== dh) canvas.height = dh
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.fillStyle = "#e2e9e6"
    ctx.fillRect(0, 0, w, h)
    const rect = canvas.getBoundingClientRect()
    const p0 = stage.project(0, 0), px = stage.project(1, 0), py = stage.project(0, 1), ph = stage.project(0, 0, 1)
    const screen = (x: number, y: number, z = 0): Point => ({
      x: p0.x - rect.left + (px.x - p0.x) * x + (py.x - p0.x) * y + (ph.x - p0.x) * z,
      y: p0.y - rect.top + (px.y - p0.y) * x + (py.y - p0.y) * y + (ph.y - p0.y) * z
    })
    const polygon = (points: readonly Point[], color: string, outline?: string) => {
      ctx.beginPath()
      for (const [i, p] of points.entries()) i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)
      ctx.closePath()
      ctx.fillStyle = color
      ctx.fill()
      if (outline) { ctx.strokeStyle = outline; ctx.stroke() }
    }
    const quad = (x: number, y: number, size = 1, height = 0) => [
      screen(x, y, height), screen(x + size, y, height), screen(x + size, y + size, height), screen(x, y + size, height)
    ] as const
    const outside = (ps: readonly Point[]) => ps.every(p => p.x < -48) || ps.every(p => p.y < -48)
      || ps.every(p => p.x > w + 48) || ps.every(p => p.y > h + 48)
    ctx.lineWidth = 0.7
    for (let y = 0; y < GRID; y++) for (let x = 0; x < GRID; x++) {
      if (mask[y * GRID + x] !== "1") continue
      const points = quad(x, y)
      if (!outside(points)) polygon(points, (x + y) % 2 === 0 ? "#f0f2ec" : "#edf0e8", "#becbc0")
    }
    const marks: Mark[] = []
    for (const { components: c } of s.entities) {
      const t = c["Town/Tile"] as Tile | undefined
      if (!t) continue
      if (c["Town/Road"] || c["Town/Water"] || c["Town/Field"]) {
        polygon(quad(t.x, t.y, t.size), c["Town/Road"] ? "#aab4a8" : c["Town/Water"] ? "#b4d7d6" : "#d7ce9d", "#95a79e")
        continue
      }
      const hall = !!c["Town/TownHall"]
      const construction = !!(c["Town/Site"] || c["Town/Rising"])
      const tree = !!c["Town/Tree"]
      if (tree || c["Town/Rock"] || c["Town/House"] || c["Town/Building"] || construction) {
        marks.push({ at: t, size: t.size, height: hall ? 1.2 : tree ? 0.64 : c["Town/Rock"] ? 0.23 : construction ? 0.3 : 0.72,
          color: tree ? "#91af88" : c["Town/Rock"] ? "#bec4c1" : hall ? "#e9cc8e" : construction ? "#ebd4a8" : c["Town/House"] ? "#d2a586" : "#c9d5b8", round: tree })
      }
    }
    const depth = (m: Mark) => screen(m.at.x + m.size / 2, m.at.y + m.size / 2).y
    marks.sort((a, b) => depth(a) - depth(b))
    for (const m of marks) {
      const { x, y } = m.at, pad = m.size * 0.15
      const lower = quad(x + pad, y + pad, m.size - 2 * pad)
      if (outside(lower)) continue
      const upper = quad(x + pad, y + pad, m.size - 2 * pad, m.height)
      if (m.round) {
        const start = screen(x + m.size / 2, y + m.size / 2)
        const end = screen(x + m.size / 2, y + m.size / 2, m.height)
        const radius = Math.max(2, Math.hypot(px.x - p0.x, px.y - p0.y) * 0.28)
        ctx.beginPath(); ctx.moveTo(start.x, start.y); ctx.lineTo(end.x, end.y)
        ctx.strokeStyle = "#596b56"; ctx.stroke()
        ctx.beginPath(); ctx.arc(end.x, end.y, radius, 0, Math.PI * 2)
        ctx.fillStyle = m.color; ctx.fill(); ctx.stroke()
      } else {
        for (const edge of [0, 1, 2, 3].sort((a, b) => lower[a]!.y - lower[b]!.y)) {
          const next = (edge + 1) % 4
          polygon([lower[edge]!, lower[next]!, upper[next]!, upper[edge]!], "#b0b6a7", "#54675d")
        }
        polygon(upper, m.color, "#54675d")
      }
    }
  }
  button.addEventListener("click", () => { visible = !visible; syncButton(); repaint() })
  syncButton()
  repaint()
  window.setInterval(repaint, 125)
}
