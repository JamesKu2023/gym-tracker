import type { TrendPoint } from '../lib/stats'

export function TrendChart({
  points,
  unit,
  emptyText = '暂无趋势数据，先完成一次训练吧',
}: {
  points: TrendPoint[]
  unit: string
  emptyText?: string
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
          <circle key={`${item.point.date}-${item.x}`} cx={item.x} cy={item.y} r="4" fill="#99f6e4" />
        ))}
      </svg>
      <div className="mt-1 flex justify-between text-xs muted">
        <span>{points[0]?.date}</span>
        <span>
          最新 {points[points.length - 1]?.value}
          {unit}
        </span>
        <span>{points[points.length - 1]?.date}</span>
      </div>
    </div>
  )
}

export interface DualTrendPoint {
  date: string
  primary: number
  secondary: number
}

export function DualTrendChart({
  points,
  primaryLabel,
  secondaryLabel,
  emptyText = '暂无体测数据',
}: {
  points: DualTrendPoint[]
  primaryLabel: string
  secondaryLabel: string
  emptyText?: string
}) {
  if (points.length === 0) {
    return <div className="muted px-1 py-8 text-center text-sm">{emptyText}</div>
  }

  const width = 340
  const height = 180
  const padX = 18
  const padY = 18

  const series = (values: number[], color: string) => {
    const min = Math.min(...values)
    const max = Math.max(...values)
    const span = Math.max(max - min, 1)
    const coords = values.map((value, index) => {
      const x =
        values.length === 1 ? width / 2 : padX + (index / (values.length - 1)) * (width - padX * 2)
      const y = height - padY - ((value - min) / span) * (height - padY * 2)
      return { x, y }
    })
    const line = coords.map((item, index) => `${index === 0 ? 'M' : 'L'} ${item.x} ${item.y}`).join(' ')
    return { coords, line, color }
  }

  const primary = series(
    points.map((point) => point.primary),
    '#2dd4bf',
  )
  const secondary = series(
    points.map((point) => point.secondary),
    '#7dd3fc',
  )

  return (
    <div>
      <svg viewBox={`0 0 ${width} ${height}`} className="h-44 w-full" role="img" aria-label="体测趋势图">
        <path d={primary.line} fill="none" stroke={primary.color} strokeWidth="3" strokeLinejoin="round" />
        <path d={secondary.line} fill="none" stroke={secondary.color} strokeWidth="3" strokeLinejoin="round" />
        {primary.coords.map((item, index) => (
          <circle key={`p-${points[index]?.date}-${item.x}`} cx={item.x} cy={item.y} r="3.5" fill="#99f6e4" />
        ))}
        {secondary.coords.map((item, index) => (
          <circle key={`s-${points[index]?.date}-${item.x}`} cx={item.x} cy={item.y} r="3.5" fill="#bae6fd" />
        ))}
      </svg>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs muted">
        <span>{points[0]?.date}</span>
        <span className="flex gap-3">
          <span className="text-teal-300">{primaryLabel}</span>
          <span className="text-sky-300">{secondaryLabel}</span>
        </span>
        <span>{points[points.length - 1]?.date}</span>
      </div>
    </div>
  )
}
