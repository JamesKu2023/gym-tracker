import type { TrendPoint } from '../lib/stats'

function defaultFormatChartValue(value: number): string {
  if (!Number.isFinite(value)) return String(value)
  const rounded = Math.round(value * 10) / 10
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1)
}

export function TrendChart({
  points,
  unit,
  emptyText = '暂无趋势数据，先完成一次训练吧',
  formatValue = defaultFormatChartValue,
}: {
  points: TrendPoint[]
  unit: string
  emptyText?: string
  formatValue?: (value: number) => string
}) {
  if (points.length === 0) {
    return <div className="muted px-1 py-8 text-center text-sm">{emptyText}</div>
  }

  const width = 340
  const height = 180
  const padX = 18
  const padY = 18
  const values = points.map((point) => point.value)
  const min = Math.min(...values, 0)
  const max = Math.max(...values, 1)
  const span = Math.max(max - min, 1)

  const coords = points.map((point, index) => {
    const x =
      points.length === 1
        ? width / 2
        : padX + (index / (points.length - 1)) * (width - padX * 2)
    const y = height - padY - ((point.value - min) / span) * (height - padY * 2)
    return { x, y, point }
  })

  const line = coords.map((item, index) => `${index === 0 ? 'M' : 'L'} ${item.x} ${item.y}`).join(' ')
  const area = `${line} L ${coords[coords.length - 1]!.x} ${height - padY} L ${coords[0]!.x} ${height - padY} Z`

  return (
    <div>
      <svg viewBox={`0 0 ${width} ${height}`} className="h-44 w-full" role="img" aria-label="容量趋势图">
        <path d={area} fill="rgba(45, 212, 191, 0.14)" />
        <path d={line} fill="none" stroke="#2dd4bf" strokeWidth="3" strokeLinejoin="round" />
        {coords.map((item) => (
          <circle key={`${item.point.date}-${item.x}`} cx={item.x} cy={item.y} r="4" fill="#99f6e4">
            <title>
              {item.point.date} {formatValue(item.point.value)}
              {unit}
            </title>
          </circle>
        ))}
      </svg>
      <div className="mt-1 flex justify-between text-xs muted">
        <span>{points[0]?.date}</span>
        <span>
          最新 {formatValue(points[points.length - 1]!.value)}
          {unit}
        </span>
        <span>{points[points.length - 1]?.date}</span>
      </div>
    </div>
  )
}

export function BodyTrendChart({
  points,
  unit,
  emptyText = '暂无体测数据，保存一次后会显示在这里',
  compact = false,
  formatValue = defaultFormatChartValue,
}: {
  points: TrendPoint[]
  unit: string
  emptyText?: string
  compact?: boolean
  formatValue?: (value: number) => string
}) {
  if (points.length === 0) {
    return <div className="muted px-1 py-6 text-center text-sm">{emptyText}</div>
  }

  const width = 340
  const height = 120
  const padX = 18
  const padY = 16
  const values = points.map((point) => point.value)
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = Math.max(max - min, 1)

  const coords = points.map((point, index) => {
    const x =
      points.length === 1 ? width / 2 : padX + (index / (points.length - 1)) * (width - padX * 2)
    const y = height - padY - ((point.value - min) / span) * (height - padY * 2)
    return { x, y, point }
  })

  const line = coords.map((item, index) => `${index === 0 ? 'M' : 'L'} ${item.x} ${item.y}`).join(' ')

  return (
    <div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className={`${compact ? 'h-20' : 'h-28'} w-full`}
        role="img"
        aria-label={`${unit}趋势图`}
      >
        <path d={line} fill="none" stroke="#2dd4bf" strokeWidth="3" strokeLinejoin="round" />
        {coords.map((item) => (
          <circle key={`${item.point.date}-${item.x}`} cx={item.x} cy={item.y} r="3.5" fill="#99f6e4">
            <title>
              {item.point.date} {formatValue(item.point.value)}
              {unit}
            </title>
          </circle>
        ))}
      </svg>
      {compact ? (
        <div className="muted mt-1 text-center text-xs">
          最新 {formatValue(points[points.length - 1]!.value)}
          {unit}
        </div>
      ) : (
        <>
          <div className="mt-1 flex justify-between text-xs muted">
            <span>{points[0]?.date}</span>
            <span>
              最新 {formatValue(points[points.length - 1]!.value)}
              {unit}
            </span>
            <span>{points[points.length - 1]?.date}</span>
          </div>
          {points.length === 1 ? <p className="muted mt-1 text-center text-xs">再记录一次即可看到趋势变化</p> : null}
        </>
      )}
    </div>
  )
}

