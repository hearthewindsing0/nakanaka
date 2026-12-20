// The player and everyone stopped to talk, in map coordinates. The camera
// uses Three's x/z ground plane and only matters once it's down among heads.
export interface StreetChat {
  group: { x: number; y: number }[]
  ids: ReadonlySet<string>
  camera: { x: number; z: number } | null
}

/** Keep the shoulder and every face clear, including while changing sides.
 *  Hide the whole bystander, shadow and all, only for the part of their
 *  walk that crosses the shot. They keep moving in the simulation. */
export function inChatShot(chat: StreetChat | null, id: string, x: number, y: number) {
  if (!chat?.camera || chat.ids.has(id)) return false
  const rx = x - chat.camera.x
  const ry = y - chat.camera.z
  for (const p of chat.group) {
    const dx = p.x - chat.camera.x
    const dy = p.y - chat.camera.z
    const t = (rx * dx + ry * dy) / (dx * dx + dy * dy || 1)
    // Allow for shoulders right at the lens. Widen with perspective,
    // stopping at the subject so the street behind them stays busy.
    if (t > 1.08) continue
    const u = Math.max(0, t)
    if ((rx - u * dx) ** 2 + (ry - u * dy) ** 2 < (0.65 + 0.65 * u) ** 2) return true
  }
  return false
}
