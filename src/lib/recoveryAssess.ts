import type { HealthLog } from '../types'
import { findHealthLog, recoveryAverages } from './health'
import { lastSevenDays } from './ids'

export type TodayRecoveryLevel = 'full' | 'steady' | 'tight'

export interface TodayRecoveryAssessment {
  level: TodayRecoveryLevel | null
  badge: string
  advice: string
  reasons: string[]
  baseline: 'seven-day' | 'reference' | 'none'
  latestDate: string | null
  sleepHours: number | null
  deepSleepMinutes: number | null
  restingHr: number | null
  hrv: number | null
  respiratoryRate: number | null
  steps: number | null
}

export const TODAY_RECOVERY_BADGES: Record<TodayRecoveryLevel, string> = {
  full: '状态饱满 · 可按计划推进',
  steady: '常规状态 · 稳扎稳打',
  tight: '恢复偏紧 · 建议减量 10–20%、不冲极限并护好关节',
}

const REFERENCE = {
  sleepHours: 7,
  restingHrMin: 45,
  restingHrMax: 65,
  respMin: 12,
  respMax: 18,
}

function hasRecoveryMetric(log: HealthLog): boolean {
  return (
    log.sleepHours !== null ||
    log.restingHr !== null ||
    log.hrv !== null ||
    log.respiratoryRate !== null ||
    log.steps !== null ||
    log.deepSleepMinutes !== null
  )
}

function latestLog(logs: HealthLog[], endDate: string): HealthLog | undefined {
  const today = findHealthLog(logs, endDate)
  if (today && hasRecoveryMetric(today)) return today
  return [...logs]
    .filter((log) => log.date <= endDate && hasRecoveryMetric(log))
    .sort((a, b) => b.date.localeCompare(a.date))[0]
}

function daysWithData(logs: HealthLog[], endDate: string): number {
  const dates = new Set(lastSevenDays(endDate))
  return logs.filter((log) => dates.has(log.date) && hasRecoveryMetric(log)).length
}

function emptyAssessment(): TodayRecoveryAssessment {
  return {
    level: null,
    badge: '暂无评估',
    advice: '同步或记录今日睡眠、静息心率、HRV 与呼吸频率后，会在本机给出训练强度建议。',
    reasons: [],
    baseline: 'none',
    latestDate: null,
    sleepHours: null,
    deepSleepMinutes: null,
    restingHr: null,
    hrv: null,
    respiratoryRate: null,
    steps: null,
  }
}

function adviceFor(level: TodayRecoveryLevel, reasons: string[]): string {
  if (level === 'tight') {
    return reasons.length > 0
      ? `${reasons.join('；')}。建议今天减量 10–20%，不冲极限，并护好关节。`
      : '恢复偏紧。建议今天减量 10–20%，不冲极限，并护好关节。'
  }
  if (level === 'steady') {
    return reasons.length > 0
      ? `${reasons.join('；')}。按计划完成即可，先求动作质量，不必加码。`
      : '整体处于常规恢复区间，按计划稳扎稳打即可。'
  }
  return reasons.length > 0
    ? `${reasons.join('；')}。恢复指标平稳，可按计划推进。`
    : '睡眠和心率指标平稳，可按计划推进今日训练。'
}

export function assessTodayRecovery(logs: HealthLog[], endDate: string): TodayRecoveryAssessment {
  const latest = latestLog(logs, endDate)
  if (!latest) return emptyAssessment()

  const averages = recoveryAverages(logs, endDate)
  const sampleDays = daysWithData(logs, endDate)
  const useReference = sampleDays <= 1
  const reasons: string[] = []
  let tightHits = 0
  let mildHits = 0

  if (latest.sleepHours !== null) {
    if (latest.sleepHours < 6) {
      tightHits += 1
      reasons.push(`睡眠 ${latest.sleepHours} 小时，不足 6 小时`)
    } else if (latest.sleepHours < REFERENCE.sleepHours) {
      mildHits += 1
      reasons.push(`睡眠 ${latest.sleepHours} 小时，略低于 7 小时`)
    }
  }

  if (latest.restingHr !== null) {
    if (!useReference && averages.restingHr !== null) {
      if (latest.restingHr >= averages.restingHr + 5) {
        tightHits += 1
        reasons.push(`静息心率 ${latest.restingHr}，较近 7 日均值高 ${Math.round((latest.restingHr - averages.restingHr) * 10) / 10} bpm`)
      }
    } else if (latest.restingHr < REFERENCE.restingHrMin || latest.restingHr > REFERENCE.restingHrMax) {
      if (latest.restingHr >= REFERENCE.restingHrMax + 5 || latest.restingHr < REFERENCE.restingHrMin - 5) {
        tightHits += 1
      } else {
        mildHits += 1
      }
      reasons.push(`静息心率 ${latest.restingHr}，超出常见参考区间 45–65`)
    }
  }

  if (latest.hrv !== null && !useReference && averages.hrv !== null && averages.hrv > 0) {
    if (latest.hrv <= averages.hrv * 0.85) {
      tightHits += 1
      reasons.push(`HRV ${latest.hrv}，较近 7 日均值偏低超过 15%`)
    }
  }

  if (latest.respiratoryRate !== null) {
    const resp = latest.respiratoryRate
    let respFlag = false
    if (!useReference && averages.respiratoryRate !== null) {
      const delta = Math.round((resp - averages.respiratoryRate) * 10) / 10
      if (resp >= averages.respiratoryRate + 2 || resp > REFERENCE.respMax) {
        respFlag = true
        reasons.push(`呼吸频率 ${resp} 次/分，较近期偏高`)
      } else if (Math.abs(delta) >= 2) {
        respFlag = true
        reasons.push(`呼吸频率 ${resp} 次/分，较近 7 日均值波动 ${delta > 0 ? '+' : ''}${delta}`)
      }
    } else if (resp < REFERENCE.respMin || resp > REFERENCE.respMax) {
      respFlag = true
      reasons.push(`呼吸频率 ${resp} 次/分，超出常见参考区间 12–18`)
    }
    if (respFlag) {
      if (resp >= 20) tightHits += 1
      else mildHits += 1
    }
  }

  let level: TodayRecoveryLevel = 'full'
  if (tightHits > 0 || mildHits >= 2) level = 'tight'
  else if (mildHits > 0) level = 'steady'

  return {
    level,
    badge: TODAY_RECOVERY_BADGES[level],
    advice: adviceFor(level, reasons),
    reasons,
    baseline: useReference ? 'reference' : 'seven-day',
    latestDate: latest.date,
    sleepHours: latest.sleepHours,
    deepSleepMinutes: latest.deepSleepMinutes,
    restingHr: latest.restingHr,
    hrv: latest.hrv,
    respiratoryRate: latest.respiratoryRate,
    steps: latest.steps,
  }
}
