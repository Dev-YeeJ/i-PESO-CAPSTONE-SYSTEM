import { wrapLabel } from '@/utils/wrapLabel'

/**
 * A Recharts axis tick that shows the whole category name, wrapped onto several lines,
 * instead of a label cut short with "…". `axis="y"` (category on the left, as in
 * horizontal bars) centres the lines on the tick; `axis="x"` stacks them below it.
 */
export default function WrappedTick({ x, y, payload, axis = 'y', maxChars = 18, fontSize = 10, fill = '#475569', formatter }) {
  const value = formatter ? formatter(payload?.value) : payload?.value
  const lines = wrapLabel(value, maxChars)
  const lineHeight = Math.round(fontSize * 1.2)
  const firstDy = axis === 'x'
    ? fontSize
    : Math.round(fontSize * 0.35 - ((lines.length - 1) * lineHeight) / 2)

  return (
    <text x={x} y={y} textAnchor={axis === 'x' ? 'middle' : 'end'} fontSize={fontSize} fill={fill}>
      {lines.map((line, index) => (
        <tspan key={index} x={x} dy={index === 0 ? firstDy : lineHeight}>{line}</tspan>
      ))}
    </text>
  )
}

/** Lines a label will take, for sizing rows or axis height to fit them. */
WrappedTick.lineCount = (value, maxChars = 18) => wrapLabel(value, maxChars).length
