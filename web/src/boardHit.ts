/** Port of client/src/lib/boardHit.js — nearest-intersection tap. */

export function resolveTap(
  px: number,
  py: number,
  xy: Array<[number, number] | null | undefined>,
  opts: {
    selected?: number | null
    targets?: number[]
    hitR?: number
    targetHitScale?: number
    ownNodes?: number[]
  } = {},
): number | null {
  const hitR = opts.hitR ?? 36
  const targetHitScale = opts.targetHitScale ?? 1.7
  const targets = opts.targets || []
  const ownNodes = opts.ownNodes || []
  const selected = opts.selected

  function nearest(ids: number[], maxR: number) {
    let best: number | null = null
    let bestD = maxR
    for (const id of ids) {
      const p = xy[id]
      if (!p) continue
      const d = Math.hypot(p[0] - px, p[1] - py)
      if (d <= bestD) {
        bestD = d
        best = id
      }
    }
    return best == null ? null : { id: best, d: bestD }
  }

  const all: number[] = []
  for (let i = 0; i < xy.length; i++) if (xy[i]) all.push(i)
  const node = nearest(all, hitR)

  if (selected == null || !targets.length) {
    if (ownNodes.length && selected == null) {
      const own = nearest(ownNodes, hitR)
      if (own) {
        if (!node) return own.id
        const bias = hitR * 0.35
        if (own.d <= node.d + bias) return own.id
      }
    }
    return node ? node.id : null
  }

  const target = nearest(targets, hitR * targetHitScale)
  if (!target) return node ? node.id : null
  if (!node) return target.id
  const bias = hitR * 0.4
  if (target.d <= node.d + bias) return target.id
  return node.id
}

export function hitRFromStage(
  stageWidthPx: number,
  viewBoxWidth: number,
  minDiameterPx = 44,
  minBoardR = 48,
) {
  const w = Number(stageWidthPx) || 0
  const vb = Number(viewBoxWidth) || 0
  if (w <= 0 || vb <= 0) return minBoardR
  const boardR = (minDiameterPx / 2) * (vb / w)
  return Math.max(minBoardR, boardR)
}
