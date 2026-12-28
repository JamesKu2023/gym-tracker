import type { HealthLog } from '../types'
import { assessTodayRecovery } from '../lib/recoveryAssess'

interface TodayRecoveryCardProps {
  date: string
  healthLogs: HealthLog[]
}

function metricText(value: number | null, suffix: string): string {
  return value === null ? '—' : `${value}${suffix}`
}

export function TodayRecoveryCard({ date, healthLogs }: TodayRecoveryCardProps) {
  const assessment = assessTodayRecovery(healthLogs, date)
  const badgeClass =
    assessment.level === 'full' ? 'good' : assessment.level === 'steady' ? 'mild' : assessment.level === 'tight' ? 'low' : 'empty'

  return (
    <section className="card mb-3 p-4">
      <div className="mb-2">
        <div className="font-bold">今日恢复评估</div>
        <div className="muted text-xs">纯本地计算，不消耗外部接口。结合最近记录与近 7 日均值。</div>
        <span className={`recovery-badge mt-2 inline-flex max-w-full whitespace-normal ${badgeClass}`}>
          {assessment.badge}
        </span>
      </div>

      <p className="mb-3 text-sm">{assessment.advice}</p>

      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-2xl bg-black/20 p-3">
          <div className="muted text-xs">睡眠</div>
          <div className="text-lg font-black">{metricText(assessment.sleepHours, ' h')}</div>
        </div>
        <div className="rounded-2xl bg-black/20 p-3">
          <div className="muted text-xs">静息心率</div>
          <div className="text-lg font-black">{metricText(assessment.restingHr, ' bpm')}</div>
        </div>
        <div className="rounded-2xl bg-black/20 p-3">
          <div className="muted text-xs">HRV</div>
          <div className="text-lg font-black">{metricText(assessment.hrv, ' ms')}</div>
        </div>
        <div className="rounded-2xl bg-black/20 p-3">
          <div className="muted text-xs">呼吸频率</div>
          <div className="text-lg font-black">{metricText(assessment.respiratoryRate, ' 次/分')}</div>
        </div>
      </div>

      {assessment.deepSleepMinutes !== null ? (
        <p className="muted mt-3 text-xs">深睡 {assessment.deepSleepMinutes} 分钟</p>
      ) : null}
      {assessment.baseline === 'reference' ? (
        <p className="muted mt-2 text-xs">目前只有 1 天数据，先按通用参考区间评估：睡眠 ≥7 小时、静息心率 45–65、呼吸 12–18 次/分。</p>
      ) : null}
      {assessment.baseline === 'seven-day' ? (
        <p className="muted mt-2 text-xs">已对照近 7 日均值：睡眠不足 6 小时、静息心率偏高 ≥5 bpm、HRV 偏低 ≥15%，或呼吸频率明显波动时会下调建议。</p>
      ) : null}
    </section>
  )
}
