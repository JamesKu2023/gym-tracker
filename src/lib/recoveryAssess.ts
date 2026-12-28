import type { HealthLog } from '../types'
import { findHealthLog, formatHealthValue, recoveryAverages, roundHealthValue } from './health'
import { lastSevenDays, shiftIsoDate } from './ids'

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
  remSleepMinutes: number | null
  awakeMinutes: number | null
  restingHr: number | null
  hrv: number | null
  respiratoryRate: number | null
  spo2: number | null
  vo2Max: number | null
  steps: number | null
  activeKcal: number | null
  exerciseMinutes: number | null
  morningWeightKg: number | null
  yesterdayExerciseMinutes: number | null
}

export interface DailyTriadGuidance {
  level: TodayRecoveryLevel | null
  badge: string
  summary: string
  workout: string
  diet: string
  sleep: string
  assessment: TodayRecoveryAssessment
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
  spo2Min: 95,
  awakeMax: 40,
  deepMin: 60,
}

function hasRecoveryMetric(log: HealthLog): boolean {
  return (
    log.sleepHours !== null ||
    log.restingHr !== null ||
    log.hrv !== null ||
    log.respiratoryRate !== null ||
    log.spo2 !== null ||
    log.steps !== null ||
    log.deepSleepMinutes !== null ||
    log.remSleepMinutes !== null ||
    log.awakeMinutes !== null ||
    log.activeKcal !== null ||
    log.exerciseMinutes !== null ||
    log.vo2Max !== null ||
    log.morningWeightKg !== null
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
    advice: '同步或记录今日睡眠、心率、血氧与活动后，会在本机给出运动、饮食和睡眠提醒。',
    reasons: [],
    baseline: 'none',
    latestDate: null,
    sleepHours: null,
    deepSleepMinutes: null,
    remSleepMinutes: null,
    awakeMinutes: null,
    restingHr: null,
    hrv: null,
    respiratoryRate: null,
    spo2: null,
    vo2Max: null,
    steps: null,
    activeKcal: null,
    exerciseMinutes: null,
    morningWeightKg: null,
    yesterdayExerciseMinutes: null,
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
  const yesterday = findHealthLog(logs, shiftIsoDate(latest.date, -1))
  const reasons: string[] = []
  let tightHits = 0
  let mildHits = 0

  if (latest.sleepHours !== null) {
    if (latest.sleepHours < 6) {
      tightHits += 1
      reasons.push(`睡眠 ${formatHealthValue('sleepHours', latest.sleepHours)} 小时，不足 6 小时`)
    } else if (latest.sleepHours < REFERENCE.sleepHours) {
      mildHits += 1
      reasons.push(`睡眠 ${formatHealthValue('sleepHours', latest.sleepHours)} 小时，略低于 7 小时`)
    }
  }

  if (latest.restingHr !== null) {
    if (!useReference && averages.restingHr !== null) {
      if (latest.restingHr >= averages.restingHr + 5) {
        tightHits += 1
        reasons.push(
          `静息心率 ${formatHealthValue('restingHr', latest.restingHr)}，较近 7 日均值高 ${formatHealthValue('restingHr', latest.restingHr - averages.restingHr)} bpm`,
        )
      }
    } else if (latest.restingHr < REFERENCE.restingHrMin || latest.restingHr > REFERENCE.restingHrMax) {
      if (latest.restingHr >= REFERENCE.restingHrMax + 5 || latest.restingHr < REFERENCE.restingHrMin - 5) {
        tightHits += 1
      } else {
        mildHits += 1
      }
      reasons.push(`静息心率 ${formatHealthValue('restingHr', latest.restingHr)}，超出常见参考区间 45–65`)
    }
  }

  if (latest.hrv !== null && !useReference && averages.hrv !== null && averages.hrv > 0) {
    if (latest.hrv <= averages.hrv * 0.85) {
      tightHits += 1
      reasons.push(`HRV ${formatHealthValue('hrv', latest.hrv)}，较近 7 日均值偏低超过 15%`)
    }
  }

  if (latest.respiratoryRate !== null) {
    const resp = latest.respiratoryRate
    let respFlag = false
    if (!useReference && averages.respiratoryRate !== null) {
      const delta = Math.round((resp - averages.respiratoryRate) * 10) / 10
      if (resp >= averages.respiratoryRate + 2 || resp > REFERENCE.respMax) {
        respFlag = true
        reasons.push(`呼吸频率 ${formatHealthValue('respiratoryRate', resp)} 次/分，较近期偏高`)
      } else if (Math.abs(delta) >= 2) {
        respFlag = true
        reasons.push(
          `呼吸频率 ${formatHealthValue('respiratoryRate', resp)} 次/分，较近 7 日均值波动 ${delta > 0 ? '+' : ''}${formatHealthValue('respiratoryRate', delta)}`,
        )
      }
    } else if (resp < REFERENCE.respMin || resp > REFERENCE.respMax) {
      respFlag = true
      reasons.push(`呼吸频率 ${formatHealthValue('respiratoryRate', resp)} 次/分，超出常见参考区间 12–18`)
    }
    if (respFlag) {
      if (resp >= 20) tightHits += 1
      else mildHits += 1
    }
  }

  if (latest.spo2 !== null && latest.spo2 < REFERENCE.spo2Min) {
    tightHits += 1
    reasons.push(`血氧 ${formatHealthValue('spo2', latest.spo2)}%，低于 95%`)
  }

  if (latest.awakeMinutes !== null && latest.awakeMinutes >= REFERENCE.awakeMax) {
    mildHits += 1
    reasons.push(`夜间清醒 ${formatHealthValue('awakeMinutes', latest.awakeMinutes)} 分钟，偏久`)
  }

  if (latest.deepSleepMinutes !== null && latest.deepSleepMinutes < REFERENCE.deepMin) {
    mildHits += 1
    reasons.push(`深睡 ${formatHealthValue('deepSleepMinutes', latest.deepSleepMinutes)} 分钟，偏少`)
  }

  if (yesterday?.exerciseMinutes != null && yesterday.exerciseMinutes > 100) {
    tightHits += 1
    reasons.push(`前日锻炼 ${formatHealthValue('exerciseMinutes', yesterday.exerciseMinutes)} 分钟，超过 100 分钟`)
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
    sleepHours: roundHealthValue('sleepHours', latest.sleepHours),
    deepSleepMinutes: roundHealthValue('deepSleepMinutes', latest.deepSleepMinutes),
    remSleepMinutes: roundHealthValue('remSleepMinutes', latest.remSleepMinutes),
    awakeMinutes: roundHealthValue('awakeMinutes', latest.awakeMinutes),
    restingHr: roundHealthValue('restingHr', latest.restingHr),
    hrv: roundHealthValue('hrv', latest.hrv),
    respiratoryRate: roundHealthValue('respiratoryRate', latest.respiratoryRate),
    spo2: roundHealthValue('spo2', latest.spo2),
    vo2Max: roundHealthValue('vo2Max', latest.vo2Max),
    steps: roundHealthValue('steps', latest.steps),
    activeKcal: roundHealthValue('activeKcal', latest.activeKcal),
    exerciseMinutes: roundHealthValue('exerciseMinutes', latest.exerciseMinutes),
    morningWeightKg: roundHealthValue('morningWeightKg', latest.morningWeightKg),
    yesterdayExerciseMinutes: roundHealthValue('exerciseMinutes', yesterday?.exerciseMinutes ?? null),
  }
}

function workoutReminder(assessment: TodayRecoveryAssessment): string {
  if (assessment.spo2 !== null && assessment.spo2 < 95) {
    return '血氧偏低，今日以轻有氧/休息为主。'
  }
  const hrHigh = assessment.reasons.some((item) => item.includes('静息心率'))
  const hrvLow = assessment.reasons.some((item) => item.includes('HRV'))
  if (hrHigh || hrvLow) {
    return '静息心率偏高/HRV 偏低，今日建议减量 10–20%，不冲极限、护好肩腰。'
  }
  if (assessment.yesterdayExerciseMinutes !== null && assessment.yesterdayExerciseMinutes > 100) {
    return '前日运动时长超过 100 分钟，今日建议减量并避免连续冲击大重量。'
  }
  if (assessment.level === 'tight') {
    return '恢复偏紧，今日建议减量 10–20%，不冲极限、护好肩腰。'
  }
  if (assessment.level === 'steady') {
    return '常规状态，按计划稳扎稳打，单次力量控制在 60–75 分钟。'
  }
  if (assessment.level === 'full') {
    return '恢复饱满，按计划推进，单次力量控制在 60–80 分钟。'
  }
  return '先同步今日健康数据，再给出训练强度提醒。'
}

function dietReminder(assessment: TodayRecoveryAssessment): string {
  if (assessment.level === 'tight' || (assessment.spo2 !== null && assessment.spo2 < 95)) {
    return '疲劳度偏高，16:8 窗口内保证足量优质蛋白和优质脂肪，晚餐勿过晚。'
  }
  const stepsLow = assessment.steps !== null && assessment.steps < 6000
  const kcalLow = assessment.activeKcal !== null && assessment.activeKcal < 300
  if (stepsLow || kcalLow) {
    return '步数/活动消耗偏低，控制精制碳水、补足蔬菜膳食纤维和饮水。'
  }
  if (assessment.level === null) {
    return '同步步数和活动消耗后，会给出今日饮食窗口提醒。'
  }
  return '按自己的进食窗口安排正餐，保证优质蛋白、蔬菜和饮水。'
}

function sleepReminder(assessment: TodayRecoveryAssessment): string {
  const awakeHigh = assessment.awakeMinutes !== null && assessment.awakeMinutes >= 40
  const deepLow = assessment.deepSleepMinutes !== null && assessment.deepSleepMinutes < 60
  const sleepShort = assessment.sleepHours !== null && assessment.sleepHours < 7
  if (awakeHigh || deepLow || sleepShort) {
    return '昨晚夜间清醒偏久/深睡偏少，建议 18:00 前结束晚餐、16:00 后停茶咖啡、23:30 前入睡。'
  }
  if (assessment.level === null) {
    return '同步昨晚睡眠后，会给出今晚入睡提醒。'
  }
  return '睡眠节律稳定，继续保持 00:00 前入睡。'
}

export function buildDailyTriadGuidance(logs: HealthLog[], endDate: string): DailyTriadGuidance {
  const assessment = assessTodayRecovery(logs, endDate)
  return {
    level: assessment.level,
    badge: assessment.badge,
    summary: assessment.advice,
    workout: workoutReminder(assessment),
    diet: dietReminder(assessment),
    sleep: sleepReminder(assessment),
    assessment,
  }
}
