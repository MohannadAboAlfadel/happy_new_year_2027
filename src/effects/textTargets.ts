import { brand, seed, seededRandom } from '../config'

export function textTargets(text: string, count: number, width: number, depth: number) {
  const canvas = document.createElement('canvas')
  canvas.width = 1200
  canvas.height = 310
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) throw Error('A 2D canvas is required for glyph sampling.')
  context.font = `700 270px "${brand.sans}"`
  context.textBaseline = 'alphabetic'
  const metrics = context.measureText(text)
  const left = Math.ceil(metrics.actualBoundingBoxLeft) + 2
  context.fillStyle = brand.white
  context.fillText(text, left, 240)
  const right = Math.min(canvas.width, Math.ceil(left + metrics.actualBoundingBoxRight + 2))
  const { data } = context.getImageData(0, 0, right, canvas.height)
  const fill: number[] = []
  const edge: number[] = []
  for (let y = 2; y < canvas.height - 2; y++) {
    for (let x = 2; x < right - 2; x++) {
      const index = y * right + x
      if (data[index * 4 + 3] < 160) continue
      fill.push(index)
      if ([index - 2, index + 2, index - 2 * right, index + 2 * right]
        .some(neighbor => data[neighbor * 4 + 3] < 160)) edge.push(index)
    }
  }
  const random = seededRandom(seed + text.length)
  const points = new Float32Array(count * 3)
  const scale = width / (metrics.actualBoundingBoxLeft + metrics.actualBoundingBoxRight)
  const centerY = 240 + (metrics.actualBoundingBoxDescent - metrics.actualBoundingBoxAscent) / 2
  for (let i = 0; i < count; i++) {
    const contour = i % 4 === 0 && edge.length > 0
    const collection = contour ? edge : fill
    const pixel = collection[Math.floor(random() * collection.length)]
    points[i * 3] = (pixel % right - right / 2 + random() - 0.5) * scale
    points[i * 3 + 1] = (centerY - Math.floor(pixel / right) + random() - 0.5) * scale
    points[i * 3 + 2] = contour ? depth * 0.5 * (random() - 0.18) : depth * (random() - 0.5)
  }
  return points
}
