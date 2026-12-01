import { BufferGeometry, Float32BufferAttribute } from 'three'
import type { BodyShape } from './bodyShape'
import type { CaptureData, CaptureViewMask } from './session'

export type BodyShapeAnchors = {
  headY: number
  shoulderY: number
  waistY: number
  hipY: number
  kneeY: number
}

function gaussian(value: number, center: number, radius: number) {
  return Math.exp(-0.5 * ((value - center) / radius) ** 2)
}

function maskBounds(view: CaptureViewMask) {
  let top = view.height
  let bottom = -1
  for (let y = 0; y < view.height; y++) {
    let found = false
    for (let x = 0; x < view.width; x++) {
      if (view.mask[y * view.width + x]) {
        found = true
        break
      }
    }
    if (found) {
      top = Math.min(top, y)
      bottom = y
    }
  }
  return bottom >= top ? { top, bottom } : undefined
}

function rowBounds(view: CaptureViewMask, y: number) {
  let left = view.width
  let right = -1
  for (let row = Math.max(0, y - 2); row <= Math.min(view.height - 1, y + 2); row++) {
    for (let x = 0; x < view.width; x++) {
      if (!view.mask[row * view.width + x]) continue
      left = Math.min(left, x)
      right = Math.max(right, x)
    }
  }
  return right >= left ? { left, right, width: right - left + 1 } : undefined
}

function rowWidth(view: CaptureViewMask, y: number) {
  return rowBounds(view, y)?.width ?? 0
}

// Sample the foreground on a regular grid. Give each continuous span an
// elliptical cross section so separated arms and legs keep their own outline.
export function photoGeometry(
  mask: Uint8Array,
  w: number,
  h: number,
  aspect: number,
  bodyShape?: BodyShape,
  anchors?: BodyShapeAnchors,
  views?: CaptureData['views'],
) {
  const rows = Math.min(180, h),
    cols = Math.max(2, Math.min(180, Math.round(rows * aspect)))
  const positions: number[] = []
  const uvs: number[] = []
  const leftProfileUvs: number[] = []
  const rightProfileUvs: number[] = []
  const indices: number[] = []
  const ids = new Int32Array((cols + 1) * (rows + 1)).fill(-1)
  const frontView = { mask, width: w, height: h }
  const frontBounds = maskBounds(frontView)
  const backView = views?.back
  const backBounds = backView ? maskBounds(backView) : undefined
  const frontBodyHeight = frontBounds ? frontBounds.bottom - frontBounds.top + 1 : 1
  const backBodyHeight = backBounds ? backBounds.bottom - backBounds.top + 1 : 1
  const profileViews = [views?.leftProfile, views?.rightProfile]
    .filter((view): view is CaptureViewMask => Boolean(view))
    .map((view) => ({ view, bounds: maskBounds(view) }))
    .filter((entry): entry is { view: CaptureViewMask; bounds: NonNullable<ReturnType<typeof maskBounds>> } => Boolean(entry.bounds))
  for (let y = 0; y <= rows; y++) {
    const sourceY = Math.min(h - 1, Math.floor((y * h) / rows))
    const bodyY = frontBounds
      ? (sourceY - frontBounds.top) / Math.max(1, frontBounds.bottom - frontBounds.top)
      : y / rows
    const backY = backBounds
      ? Math.round(backBounds.top + bodyY * (backBounds.bottom - backBounds.top))
      : 0
    const frontSpan = rowWidth(frontView, sourceY)
    const backSpan = backView && backBounds ? rowWidth(backView, backY) : 0
    const frontWidthRatio = frontSpan / frontBodyHeight
    const backWidthRatio = backSpan / backBodyHeight
    const widthScale = frontSpan && backSpan
      ? Math.max(0.85, Math.min(1.15, (frontWidthRatio + backWidthRatio) / (frontWidthRatio * 2)))
      : 1
    const profileRows = profileViews.map(({ view, bounds }) => {
      const profileY = Math.round(bounds.top + bodyY * (bounds.bottom - bounds.top))
      return {
        view,
        profileY,
        row: rowBounds(view, profileY),
        radius: rowWidth(view, profileY) / Math.max(1, bounds.bottom - bounds.top) / 2,
      }
    }).filter((entry) => entry.radius > 0 && entry.row)
    const profileRadii = profileRows.map((entry) => entry.radius).sort((a, b) => a - b)
    const depthRadius = profileRadii.length
      ? profileRadii[Math.floor(profileRadii.length / 2)]
      : 0
    const leftProfileRow = profileRows.find(({ view }) => view === views?.leftProfile)
    const rightProfileRow = profileRows.find(({ view }) => view === views?.rightProfile)
    const inside = (x: number) =>
      x <= cols &&
      mask[sourceY * w + Math.min(w - 1, Math.floor((x * w) / cols))] === 1
    for (let x = 0; x <= cols;) {
      if (!inside(x)) {
        x++
        continue
      }
      const start = x
      while (inside(x)) x++
      const end = x - 1
      const height = 1 - sourceY / h
      const torsoLength = Math.max(0.08, anchors ? anchors.hipY - anchors.shoulderY : 0.3)
      const abdomen = gaussian(
        height,
        anchors ? 1 - anchors.waistY : 0.57,
        torsoLength * 0.22,
      )
      const hips = gaussian(height, anchors ? 1 - anchors.hipY : 0.47, torsoLength * 0.25)
      const face = gaussian(height, anchors ? 1 - anchors.headY : 0.9, 0.035)
      const jawY = anchors ? anchors.headY + (anchors.shoulderY - anchors.headY) * 0.42 : 0.15
      const jaw = gaussian(height, 1 - jawY, 0.028)
      const limbs = gaussian(height, anchors ? 1 - (anchors.shoulderY + anchors.kneeY) / 2 : 0.53, 0.3)
      const scale = bodyShape
        ? Math.max(0.65, Math.min(1.8,
          1 + bodyShape.weight * (0.95 * abdomen + 0.4 * hips + 0.18 * limbs + 0.28 * face + 0.48 * jaw)
            + bodyShape.waist * abdomen * 0.8
            + bodyShape.hip * hips * 0.65))
        : 1
      const centerX = (start + end) / 2
      for (let i = start; i <= end; i++) {
        const u = i / cols,
          v = 1 - y / rows
        const segmentRadius = Math.max(1, (end - start + 1) / 2)
        const crossSection = Math.sqrt(Math.max(0, 1 - ((i - centerX) / segmentRadius) ** 2))
        const depth = depthRadius
          ? depthRadius * crossSection
          : ((Math.sqrt((i - start) * (end - i)) * aspect) / cols) * 0.65
        const scaledX = (centerX + (i - centerX) * scale * widthScale) / cols * aspect
        ids[y * (cols + 1) + i] = positions.length / 3
        positions.push(
          scaledX,
          v,
          depth * scale + 0.002,
          scaledX,
          v,
          -depth * scale - 0.002,
        )
        uvs.push(u, v, 1 - u, v)
        const sideUv = (entry: typeof leftProfileRow, z: number, mirror: boolean): [number, number] => {
          if (!entry?.row || !entry.radius) return [u, v]
          const normalizedDepth = Math.max(0, Math.min(1, (z / depthRadius + 1) / 2))
          const profileU = mirror ? 1 - normalizedDepth : normalizedDepth
          return [
            (entry.row.left + profileU * entry.row.width) / entry.view.width,
            1 - entry.profileY / entry.view.height,
          ]
        }
        leftProfileUvs.push(
          ...sideUv(leftProfileRow, depth, true),
          ...sideUv(leftProfileRow, -depth, true),
        )
        rightProfileUvs.push(
          ...sideUv(rightProfileRow, depth, false),
          ...sideUv(rightProfileRow, -depth, false),
        )
      }
    }
  }
  const stride = cols + 1
  const cell = (x: number, y: number) =>
    x >= 0 &&
    x < cols &&
    y >= 0 &&
    y < rows &&
    [0, 1, stride, stride + 1].every((k) => ids[y * stride + x + k] >= 0)
  const rear: number[] = []
  const leftProfileSides: number[] = []
  const rightProfileSides: number[] = []
  const outline: number[] = []
  function side(target: number[], a: number, b: number) {
    target.push(a, b, b + 1, a, b + 1, a + 1)
  }
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < cols; x++) {
      if (!cell(x, y)) continue
      const k = y * stride + x,
        a = ids[k],
        b = ids[k + 1],
        c = ids[k + stride],
        d = ids[k + stride + 1]
      indices.push(a, c, b, b, c, d)
      rear.push(a + 1, b + 1, c + 1, b + 1, d + 1, c + 1)
      if (!cell(x, y - 1)) side(outline, a, b)
      if (!cell(x, y + 1)) side(outline, d, c)
      if (!cell(x - 1, y)) side(rightProfileSides, c, a)
      if (!cell(x + 1, y)) side(leftProfileSides, b, d)
    }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
  geometry.setAttribute('uv1', new Float32BufferAttribute(leftProfileUvs, 2))
  geometry.setAttribute('uv2', new Float32BufferAttribute(rightProfileUvs, 2))
  geometry.setIndex(indices.concat(rear, leftProfileSides, rightProfileSides, outline))
  geometry.addGroup(0, indices.length, 0)
  geometry.addGroup(indices.length, rear.length, 1)
  geometry.addGroup(indices.length + rear.length, leftProfileSides.length, 2)
  geometry.addGroup(indices.length + rear.length + leftProfileSides.length, rightProfileSides.length, 3)
  geometry.addGroup(indices.length + rear.length + leftProfileSides.length + rightProfileSides.length, outline.length, 4)
  geometry.computeBoundingBox()
  const box = geometry.boundingBox!
  const scale = 1.8 / Math.max(0.01, box.max.y - box.min.y)
  geometry.translate(-(box.min.x + box.max.x) / 2, -box.min.y, 0)
  geometry.scale(scale, scale, scale)
  geometry.computeVertexNormals()
  return geometry
}
