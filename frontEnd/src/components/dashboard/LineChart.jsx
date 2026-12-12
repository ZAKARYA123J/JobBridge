import { useId } from 'react'
import { formatNumber } from '../../lib/format'

const WIDTH = 640
const HEIGHT = 220
const PADDING_X = 40
const PADDING_TOP = 18
const PADDING_BOTTOM = 34

export function LineChart({ data = [], color = '#2447f0', label = 'Trend' }) {
  const gradientId = useId().replace(/:/g, '')
  const chartHeight = HEIGHT - PADDING_TOP - PADDING_BOTTOM
  const chartWidth = WIDTH - PADDING_X * 2
  const max = Math.max(...data.map((point) => Number(point.value) || 0), 1)
  const stepX = data.length > 1 ? chartWidth / (data.length - 1) : 0

  const points = data.map((point, index) => {
    const value = Number(point.value) || 0
    const x = data.length > 1 ? PADDING_X + index * stepX : WIDTH / 2
    const y = PADDING_TOP + chartHeight - (value / max) * chartHeight

    return { ...point, value, x, y }
  })

  const linePath = points.map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`).join(' ')
  const areaPath = points.length
    ? `${linePath} L ${points[points.length - 1].x} ${HEIGHT - PADDING_BOTTOM} L ${points[0].x} ${HEIGHT - PADDING_BOTTOM} Z`
    : ''
  const gridLines = [0, 0.25, 0.5, 0.75, 1].map((ratio) => ({
    y: PADDING_TOP + chartHeight - ratio * chartHeight,
    value: Math.round(max * ratio),
  }))

  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      className="h-56 w-full"
      role="img"
      aria-label={label}
    >
      <defs>
        <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.28" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>

      {gridLines.map((line, index) => (
        <g key={index}>
          <line
            x1={PADDING_X}
            x2={WIDTH - PADDING_X}
            y1={line.y}
            y2={line.y}
            stroke="#e2e8f0"
            strokeDasharray="4 6"
          />
          <text
            x={PADDING_X - 8}
            y={line.y + 4}
            textAnchor="end"
            className="fill-slate-400 text-[10px]"
          >
            {formatNumber(line.value)}
          </text>
        </g>
      ))}

      {areaPath ? <path d={areaPath} fill={`url(#${gradientId})`} /> : null}
      {linePath ? (
        <path
          d={linePath}
          fill="none"
          stroke={color}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : null}

      {points.map((point) => (
        <g key={point.label}>
          <circle cx={point.x} cy={point.y} r="4" fill="#fff" stroke={color} strokeWidth="2.5" />
          <text
            x={point.x}
            y={HEIGHT - 12}
            textAnchor="middle"
            className="fill-slate-400 text-[10px]"
          >
            {point.label}
          </text>
        </g>
      ))}
    </svg>
  )
}
