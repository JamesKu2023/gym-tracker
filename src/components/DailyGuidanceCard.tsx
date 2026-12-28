import type { HealthLog } from '../types'
import { formatHealthMetric, type HealthMetricKey } from '../lib/health'
import { buildDailyTriadGuidance } from '../lib/recoveryAssess'

interface DailyGuidanceCardProps {
  date: string
  healthLogs: HealthLog[]
}

function metricText(key: HealthMetricKey, value: number | null, suffix = ''): string {
  return value === null ? '--' : `${formatHealthMetric(key, value)}${suffix}`
}

export function DailyGuidanceCard({ date, healthLogs }: DailyGuidanceCardProps) {
  const guidance = buildDailyTriadGuidance(healthLogs, date)
  const metrics = guidance.assessment
  const badgeClass =
    guidance.level === 'full' ? 'good' : guidance.level === 'steady' ? 'mild' : guidance.level === 'tight' ? 'low' : 'empty'

  const tiles = [
    { label: '睡眠', value: metricText('sleepHours', metrics.sleepHours, ' h') },
    { label: '深睡', value: metricText('deepSleepMinutes', metrics.deepSleepMinutes, ' 分') },
    { label: 'REM', value: metricText('remSleepMinutes', metrics.remSleepMinutes, ' 分') },
    { label: '夜间清醒', value: metricText('awakeMinutes', metrics.awakeMinutes, ' 分') },
    { label: '静息心率', value: metricText('restingHr', metrics.restingHr, ' bpm') },
    { label: 'HRV', value: metricText('hrv', metrics.hrv, ' ms') },
    { label: '呼吸频率', value: metricText('respiratoryRate', metrics.respiratoryRate, ' 次/分') },
    { label: '血氧', value: metricText('spo2', metrics.spo2, '%') },
    { label: '最大摄氧量', value: metricText('vo2Max', metrics.vo2Max) },
    { label: '步数', value: metricText('steps', metrics.steps) },
    { label: '活动消耗', value: metricText('activeKcal', metrics.activeKcal, ' kcal') },
    { label: '锻炼分钟', value: metricText('exerciseMinutes', metrics.exerciseMinutes, ' 分') },
    { label: '体重', value: metricText('morningWeightKg', metrics.morningWeightKg, ' kg') },
  ]

  return (
    <section className="card mb-3 p-4">
      <div className="mb-2">
        <div className="font-bold">今日三合一指导提醒卡（运动 · 饮食 · 睡眠）</div>
        <div className="muted text-xs">纯本地规则引擎，结合最新一日指标与近 7 日基线，不消耗外部接口。</div>
        <span className={`recovery-badge mt-2 inline-flex max-w-full whitespace-normal ${badgeClass}`}>
          {guidance.badge}
        </span>
      </div>

      <div className="mb-3 grid grid-cols-2 gap-2">
        {tiles.map((tile) => (
          <div key={tile.label} className="rounded-2xl bg-black/20 p-3">
            <div className="muted text-xs">{tile.label}</div>
            <div className="text-lg font-black">{tile.value}</div>
          </div>
        ))}
      </div>

      <div className="space-y-2">
        <div className="rounded-2xl bg-black/20 p-3">
          <div className="text-xs font-bold text-teal-300">今日运动提醒</div>
          <p className="mt-1 text-sm">{guidance.workout}</p>
        </div>
        <div className="rounded-2xl bg-black/20 p-3">
          <div className="text-xs font-bold text-teal-300">今日饮食提醒</div>
          <p className="mt-1 text-sm">{guidance.diet}</p>
        </div>
        <div className="rounded-2xl bg-black/20 p-3">
          <div className="text-xs font-bold text-teal-300">今晚睡眠提醒</div>
          <p className="mt-1 text-sm">{guidance.sleep}</p>
        </div>
      </div>

      {metrics.baseline === 'reference' ? (
        <p className="muted mt-3 text-xs">目前只有 1 天数据，先按通用参考区间评估：睡眠 ≥7 小时、静息心率 45–65、呼吸 12–18 次/分、血氧 ≥95%。</p>
      ) : null}
      {metrics.baseline === 'seven-day' ? (
        <p className="muted mt-3 text-xs">已对照近 7 日基线：静息心率偏高、HRV 偏低、血氧低于 95%、夜间清醒偏久或前日锻炼超过 100 分钟时会下调建议。</p>
      ) : null}
    </section>
  )
}
