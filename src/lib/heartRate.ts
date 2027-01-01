import type { HealthLog, NutritionSettings } from '../types'

export const DEFAULT_RESTING_HR = 54
export const DEFAULT_MAX_HR = 176

export interface HrBaseline {
  restingHr: number
  maxHr: number
  restingSource: 'settings' | 'health' | 'default'
  maxSource: 'settings' | 'age' | 'default'
}

export interface HeartRateStage {
  id: string
  title: string
  duration: string
  targetLow: number
  targetHigh: number
  recoverLow?: number
  recoverHigh?: number
  rpe: string
  redLine: number
  warning: string
}

const BASE_STAGES: Array<Omit<HeartRateStage, 'targetLow' | 'targetHigh' | 'recoverLow' | 'recoverHigh' | 'redLine'> & {
  targetLow: number
  targetHigh: number
  recoverLow?: number
  recoverHigh?: number
  redLine: number
}> = [
  {
    id: 'fasted-cardio',
    title: '晨间空腹有氧',
    duration: '30–60分钟',
    targetLow: 110,
    targetHigh: 120,
    rpe: '微微出汗、能轻松聊天',
    redLine: 125,
    warning: '不超红线（防产酮影响代谢），消耗控制在 250 kcal 内',
  },
  {
    id: 'warmup-cardio',
    title: '练前热身有氧',
    duration: '5–10分钟',
    targetLow: 115,
    targetHigh: 125,
    rpe: '身体发热微汗',
    redLine: 130,
    warning: '不冲刺快跑，不超红线（防提前耗糖原）',
  },
  {
    id: 'strength',
    title: '无氧力量训练',
    duration: '60–75分钟',
    targetLow: 130,
    targetHigh: 150,
    recoverLow: 110,
    recoverHigh: 120,
    rpe: '呼吸急促，组间充分休息',
    redLine: 160,
    warning: '组间回落到目标区间再开下组，避免长时间超红线',
  },
  {
    id: 'post-cardio',
    title: '练后稳态有氧',
    duration: '15–20分钟',
    targetLow: 125,
    targetHigh: 135,
    rpe: '大汗、呼吸较深',
    redLine: 135,
    warning: '红线为上限，力量后超红线易皮质醇飙升',
  },
]

function latestHealthRestingHr(healthLogs: HealthLog[], date: string): number | null {
  const latest = [...healthLogs]
    .filter((log) => log.restingHr && log.restingHr > 0 && log.date <= date)
    .sort((a, b) => a.date.localeCompare(b.date))
    .at(-1)
  return latest?.restingHr ?? null
}

export function estimateMaxHrFromAge(age: number | null): number | null {
  if (!age || age <= 0) return null
  return Math.round(220 - age)
}

export function resolveHrBaseline(
  settings: Pick<NutritionSettings, 'restingHr' | 'maxHr' | 'age'>,
  healthLogs: HealthLog[],
  date: string,
): HrBaseline {
  const healthRhr = latestHealthRestingHr(healthLogs, date)
  const ageMax = estimateMaxHrFromAge(settings.age)
  const restingHr = settings.restingHr ?? healthRhr ?? DEFAULT_RESTING_HR
  const maxHr = settings.maxHr ?? ageMax ?? DEFAULT_MAX_HR
  return {
    restingHr,
    maxHr: Math.max(maxHr, restingHr + 20),
    restingSource: settings.restingHr ? 'settings' : healthRhr ? 'health' : 'default',
    maxSource: settings.maxHr ? 'settings' : ageMax ? 'age' : 'default',
  }
}

export function scaleHrTarget(target: number, baseline: Pick<HrBaseline, 'restingHr' | 'maxHr'>): number {
  if (baseline.restingHr === DEFAULT_RESTING_HR && baseline.maxHr === DEFAULT_MAX_HR) return target
  const reserve = DEFAULT_MAX_HR - DEFAULT_RESTING_HR
  const intensity = (target - DEFAULT_RESTING_HR) / reserve
  return Math.round(baseline.restingHr + intensity * (baseline.maxHr - baseline.restingHr))
}

export function heartRateStages(baseline: Pick<HrBaseline, 'restingHr' | 'maxHr'>): HeartRateStage[] {
  return BASE_STAGES.map((stage) => ({
    ...stage,
    targetLow: scaleHrTarget(stage.targetLow, baseline),
    targetHigh: scaleHrTarget(stage.targetHigh, baseline),
    recoverLow: stage.recoverLow ? scaleHrTarget(stage.recoverLow, baseline) : undefined,
    recoverHigh: stage.recoverHigh ? scaleHrTarget(stage.recoverHigh, baseline) : undefined,
    redLine: scaleHrTarget(stage.redLine, baseline),
  }))
}

export function defaultHeartRateStages(): HeartRateStage[] {
  return heartRateStages({ restingHr: DEFAULT_RESTING_HR, maxHr: DEFAULT_MAX_HR })
}
