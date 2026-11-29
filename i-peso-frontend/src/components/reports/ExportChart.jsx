import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, XAxis, YAxis } from 'recharts'
import { CHART_AXIS_TEXT, CHART_COLORS, CHART_GRID } from '@/design-system/chartColors'
import WrappedTick from '@/components/charts/WrappedTick'

// Full category names, wrapped onto more lines — never cut short with "…".
const BAR_LABEL_CHARS = 30

/**
 * A chart drawn at a fixed print size for downloads: no ResponsiveContainer, no
 * animation, no tooltips, so the same chart comes out the same from any screen.
 * Every chart page describes its chart as a `spec` (see utils/chartReport.js).
 */
export default function ExportChart({ spec, width = 920, height = 360 }) {
  const tick = { fontSize: 13, fill: CHART_AXIS_TEXT }
  const formatX = spec.formatX ?? ((value) => value)

  if (spec.kind === 'line' || spec.kind === 'area') {
    const Chart = spec.kind === 'area' ? AreaChart : LineChart
    return (
      <Chart width={width} height={height} data={spec.rows} margin={{ top: 12, right: 24, left: 4, bottom: 8 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID} vertical={false} />
        <XAxis dataKey="x" tickFormatter={formatX} tick={tick} minTickGap={16} />
        <YAxis allowDecimals={false} tick={tick} width={48} />
        {spec.series.length > 1 && <Legend verticalAlign="bottom" height={32} wrapperStyle={{ fontSize: 13 }} />}
        {spec.series.map((series, index) => {
          const color = series.color ?? CHART_COLORS[index % CHART_COLORS.length]
          return spec.kind === 'area'
            ? <Area key={series.key} type="monotone" dataKey={series.key} name={series.label} stroke={color} fill={color} fillOpacity={0.18} strokeWidth={2.5} isAnimationActive={false} />
            : <Line key={series.key} type="monotone" dataKey={series.key} name={series.label} stroke={color} strokeWidth={2.5} dot={{ r: 2.5 }} isAnimationActive={false} />
        })}
      </Chart>
    )
  }

  if (spec.kind === 'columns') {
    const rows = spec.rows.slice(0, spec.chartLimit ?? spec.rows.length)
    // Each column's label wraps to the column's width; the axis grows to fit the tallest.
    const columnChars = Math.max(8, Math.floor((width - 80) / Math.max(rows.length, 1) / 7.5))
    const labelLines = Math.max(1, ...rows.map((row) => WrappedTick.lineCount(formatX(row.x), columnChars)))
    return (
      <BarChart width={width} height={height + (labelLines - 1) * 16} data={rows} margin={{ top: 12, right: 24, left: 4, bottom: 8 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID} vertical={false} />
        <XAxis dataKey="x" interval={0} height={labelLines * 16 + 14} tick={<WrappedTick axis="x" maxChars={columnChars} fontSize={13} fill={CHART_AXIS_TEXT} formatter={formatX} />} />
        <YAxis allowDecimals={false} tick={tick} width={48} />
        <Legend verticalAlign="bottom" height={32} wrapperStyle={{ fontSize: 13 }} />
        {spec.series.map((series, index) => (
          <Bar key={series.key} dataKey={series.key} name={series.label} fill={series.color ?? CHART_COLORS[index % CHART_COLORS.length]} radius={[4, 4, 0, 0]} maxBarSize={36} isAnimationActive={false} />
        ))}
      </BarChart>
    )
  }

  const items = (spec.items ?? []).slice(0, spec.chartLimit ?? 10)

  if (spec.kind === 'donut') {
    return (
      <PieChart width={width} height={height}>
        <Pie
          data={items} dataKey="value" nameKey="label" cx="50%" cy="50%"
          innerRadius={Math.round(height * 0.22)} outerRadius={Math.round(height * 0.36)} paddingAngle={2}
          label={({ percent }) => (percent >= 0.04 ? `${Math.round(percent * 100)}%` : '')} labelLine={false}
          isAnimationActive={false}
        >
          {items.map((item, index) => <Cell key={item.label} fill={CHART_COLORS[index % CHART_COLORS.length]} />)}
        </Pie>
        <Legend layout="vertical" align="right" verticalAlign="middle" wrapperStyle={{ fontSize: 13, maxWidth: width * 0.4, lineHeight: 1.35 }} />
      </PieChart>
    )
  }

  // 'bar': horizontal bars for rankings and long category lists. Rows grow with wrapped names.
  const barRows = items.reduce((sum, item) => sum + Math.max(34, WrappedTick.lineCount(item.label, BAR_LABEL_CHARS) * 16 + 12), 40)
  return (
    <BarChart width={width} height={Math.max(height, barRows)} data={items} layout="vertical" margin={{ top: 8, right: 32, left: 8, bottom: 8 }}>
      <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID} horizontal={false} />
      <XAxis type="number" allowDecimals={false} tick={tick} />
      <YAxis dataKey="label" type="category" width={240} interval={0} tick={<WrappedTick maxChars={BAR_LABEL_CHARS} fontSize={13} fill="#334155" />} />
      <Bar dataKey="value" name={spec.valueLabel ?? 'Count'} fill={spec.color ?? CHART_COLORS[0]} radius={[0, 5, 5, 0]} maxBarSize={26} isAnimationActive={false}
        label={{ position: 'right', fontSize: 12, fill: '#0f172a', formatter: (value) => Number(value).toLocaleString('en-PH') }} />
    </BarChart>
  )
}

/** The chart alone, white background, for placing inside a PDF page. */
export function ChartOnly({ spec }) {
  return (
    <div style={{ width: 960, background: '#ffffff', padding: 8 }}>
      <ExportChart spec={spec} width={944} height={380} />
    </div>
  )
}
