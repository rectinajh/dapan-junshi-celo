/**
 * 观众视角：把指定阵营河沿转到屏幕下方（不改节点 id / 规则坐标）。
 * 与正式客户端 client/src/lib/boardViewRot.js 同源。
 */

/** 各营河沿中心（与 straightCircleXY `seat:4:4` 一致） */
export const CAMP_RIVER_XY: [number, number][] = [
  [0, -40.41],
  [-35, 20.21],
  [35, 20.21],
]

/**
 * @param seat 0魏 1蜀 2吴
 * @param facing down=河沿朝下；up=同一家再转 180°
 */
export function viewRotDeg(
  seat: number | null | undefined,
  facing: 'down' | 'up' = 'down',
): number {
  if (seat == null || (seat as unknown) === '') return 0
  const s = Number(seat)
  if (s !== 0 && s !== 1 && s !== 2) return 0
  const [x, y] = CAMP_RIVER_XY[s]!
  const theta = (Math.atan2(y, x) * 180) / Math.PI
  const down = 90 - theta
  return facing === 'up' ? down + 180 : down
}

export function rotateXY(pt: [number, number] | null | undefined, deg: number): [number, number] {
  if (!pt || !deg) return pt ? [pt[0], pt[1]] : [0, 0]
  const r = (deg * Math.PI) / 180
  const c = Math.cos(r)
  const s = Math.sin(r)
  const [x, y] = pt
  return [x * c - y * s, x * s + y * c]
}

export function unrotateXY(pt: [number, number], deg: number): [number, number] {
  return rotateXY(pt, -deg)
}

export function boardPointFromView(px: number, py: number, deg: number): [number, number] {
  return unrotateXY([px, py], deg)
}
