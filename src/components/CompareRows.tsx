import type { MetricCompare } from '../lib/compare'
import { formatMetricDelta } from '../lib/compare'
import { formatVolume } from '../lib/volume'

interface CompareRow {
  label: string
  compare: MetricCompare
  unit?: string
  formatValue?: (value: number) => string
}

function directionClass(direction: MetricCompare['direction']): string {
  if (direction === 'up') return 'compare-up'
  if (direction === 'down') return 'compare-down'
  if (direction === 'same') return 'compare-same'
  return 'muted'
}

export function CompareRows({
  title,
  previousDate,
  rows,
}: {
  title: string
  previousDate: string | null
  rows: CompareRow[]
}) {
  return (
    <div className="compare-panel">
      <div className="muted text-xs">
        {title}
        {previousDate ? ` · 上次 ${previousDate}` : ' · 暂无上次记录'}
      </div>
      <div className="compare-grid mt-2">
        {rows.map((row) => {
          const formatValue = row.formatValue ?? ((value: number) => formatVolume(value))
          return (
            <div key={row.label} className="compare-cell">
              <div className="muted text-xs">{row.label}</div>
              <div className="font-black">
                {formatValue(row.compare.current)}
                {row.compare.previous !== null ? (
                  <span className="muted font-semibold"> / {formatValue(row.compare.previous)}</span>
                ) : null}
              </div>
              <div className={`text-xs font-bold ${directionClass(row.compare.direction)}`}>
                {formatMetricDelta(row.compare, row.unit ?? '')}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
