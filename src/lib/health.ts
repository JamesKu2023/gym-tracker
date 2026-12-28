import type { DayKind, HealthLog } from '../types'
import { isIsoDate, lastSevenDays } from './ids'

export type RecoveryStatus = 'good' | 'mild' | 'low'

export interface RecoveryAverages {
  sleepHours: number | null
  restingHr: number | null
  hrv: number | null
  respiratoryRate: number | null
  spo2: number | null
  steps: number | null
  activeKcal: number | null
  exerciseMinutes: number | null
  mindfulMinutes: number | null
  morningWeightKg: number | null
  vo2Max: number | null
}

export interface RecoveryGuidance {
  status: RecoveryStatus | null
  statusLabel: string
  note: string
  averages: RecoveryAverages
  baselineRestingHr: number | null
  training: string
  diet: string
  evening: string
  sleepPoints: { date: string; value: number; label: string }[]
  hrPoints: { date: string; value: number; label: string }[]
  hrvPoints: { date: string; value: number; label: string }[]
  respPoints: { date: string; value: number; label: string }[]
  stepsPoints: { date: string; value: number; label: string }[]
  weightPoints: { date: string; value: number; label: string }[]
  vo2Points: { date: string; value: number; label: string }[]
}

function asOptionalNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  const n = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(n) ? n : null
}

function asPositive(value: unknown): number | null {
  const n = asOptionalNumber(value)
  return n !== null && n > 0 ? n : null
}

function asNonNegative(value: unknown): number | null {
  const n = asOptionalNumber(value)
  return n !== null && n >= 0 ? n : null
}

function asEnergy(value: unknown): number | null {
  const n = asOptionalNumber(value)
  if (n === null) return null
  const rounded = Math.round(n)
  return rounded >= 1 && rounded <= 5 ? rounded : null
}

function round1(value: number): number {
  return Math.round(value * 10) / 10
}

export type HealthMetricKey = keyof Omit<HealthLog, 'date'>

const INTEGER_HEALTH_METRICS = new Set<HealthMetricKey>([
  'restingHr',
  'steps',
  'activeKcal',
  'deepSleepMinutes',
  'remSleepMinutes',
  'awakeMinutes',
  'exerciseMinutes',
  'mindfulMinutes',
  'energy',
])

/** Round a stored health metric to its display precision. */
export function roundHealthValue(key: HealthMetricKey, value: number | null | undefined): number | null {
  if (value === null || value === undefined || !Number.isFinite(value)) return null
  if (INTEGER_HEALTH_METRICS.has(key)) return Math.round(value)
  return round1(value)
}

/** Format a health metric for UI, including already-stored long floats. */
export function formatHealthValue(key: HealthMetricKey, value: number | null | undefined): string {
  const rounded = roundHealthValue(key, value)
  if (rounded === null) return ''
  if (INTEGER_HEALTH_METRICS.has(key) || Number.isInteger(rounded)) return String(rounded)
  return rounded.toFixed(1)
}

export function formatHealthMetric(
  key: HealthMetricKey,
  value: number | null | undefined,
  empty = '--',
): string {
  const text = formatHealthValue(key, value)
  return text === '' ? empty : text
}

export function normalizeHealthLog(log: HealthLog): HealthLog {
  return {
    date: log.date,
    sleepHours: roundHealthValue('sleepHours', log.sleepHours),
    deepSleepMinutes: roundHealthValue('deepSleepMinutes', log.deepSleepMinutes),
    remSleepMinutes: roundHealthValue('remSleepMinutes', log.remSleepMinutes),
    awakeMinutes: roundHealthValue('awakeMinutes', log.awakeMinutes),
    restingHr: roundHealthValue('restingHr', log.restingHr),
    hrv: roundHealthValue('hrv', log.hrv),
    respiratoryRate: roundHealthValue('respiratoryRate', log.respiratoryRate),
    spo2: roundHealthValue('spo2', log.spo2),
    steps: roundHealthValue('steps', log.steps),
    activeKcal: roundHealthValue('activeKcal', log.activeKcal),
    exerciseMinutes: roundHealthValue('exerciseMinutes', log.exerciseMinutes),
    mindfulMinutes: roundHealthValue('mindfulMinutes', log.mindfulMinutes),
    energy: roundHealthValue('energy', log.energy),
    morningWeightKg: roundHealthValue('morningWeightKg', log.morningWeightKg),
    vo2Max: roundHealthValue('vo2Max', log.vo2Max),
  }
}

/** Accepts 98 or 0.98 and stores a percentage. */
export function normalizeSpo2(value: unknown): number | null {
  const n = asOptionalNumber(value)
  if (n === null || n <= 0) return null
  const pct = n <= 1 ? n * 100 : n
  if (pct > 100) return null
  return round1(pct)
}

function firstValue(item: Record<string, unknown>, keys: string[]): unknown {
  for (const key of keys) {
    if (item[key] !== undefined) return item[key]
  }
  return undefined
}

export function parseHealthLog(raw: unknown): HealthLog | null {
  if (!raw || typeof raw !== 'object') return null
  const item = raw as Record<string, unknown>
  const dateRaw = firstValue(item, ['date', 'day', 'startDate'])
  const date = typeof dateRaw === 'string' ? dateRaw.trim().slice(0, 10) : ''
  if (!isIsoDate(date)) return null
  const log: HealthLog = {
    date,
    sleepHours: asPositive(firstValue(item, ['sleepHours', 'sleep', 'asleepHours'])),
    deepSleepMinutes: asNonNegative(firstValue(item, ['deepSleepMinutes', 'deep', 'deepSleep'])),
    remSleepMinutes: asNonNegative(firstValue(item, ['remSleepMinutes', 'rem', 'remSleep'])),
    awakeMinutes: asNonNegative(firstValue(item, ['awakeMinutes', 'awake'])),
    restingHr: asPositive(firstValue(item, ['restingHr', 'restingHeartRate', 'restingHR'])),
    hrv: asPositive(firstValue(item, ['hrv', 'heartRateVariability', 'hrvMs'])),
    respiratoryRate: asPositive(firstValue(item, ['respiratoryRate', 'resp', 'respirationRate'])),
    spo2: normalizeSpo2(firstValue(item, ['spo2', 'oxygenSaturation', 'bloodOxygen'])),
    steps: asNonNegative(firstValue(item, ['steps', 'stepCount'])),
    activeKcal: asNonNegative(firstValue(item, ['activeKcal', 'activeEnergy', 'activeEnergyKcal'])),
    exerciseMinutes: asNonNegative(firstValue(item, ['exerciseMinutes', 'exerciseMin', 'appleExerciseTime'])),
    mindfulMinutes: asNonNegative(firstValue(item, ['mindfulMinutes', 'mindful'])),
    energy: asEnergy(item.energy),
    morningWeightKg: asPositive(firstValue(item, ['morningWeightKg', 'weightKg', 'bodyMass', 'weight'])),
    vo2Max: asPositive(firstValue(item, ['vo2Max', 'vo2max', 'VO2Max'])),
  }
  if (
    log.sleepHours === null &&
    log.deepSleepMinutes === null &&
    log.remSleepMinutes === null &&
    log.awakeMinutes === null &&
    log.restingHr === null &&
    log.hrv === null &&
    log.respiratoryRate === null &&
    log.spo2 === null &&
    log.steps === null &&
    log.activeKcal === null &&
    log.exerciseMinutes === null &&
    log.mindfulMinutes === null &&
    log.energy === null &&
    log.morningWeightKg === null &&
    log.vo2Max === null
  ) {
    return null
  }
  return normalizeHealthLog(log)
}

export function parseHealthLogs(raw: unknown): HealthLog[] {
  if (!Array.isArray(raw)) return []
  const map = new Map<string, HealthLog>()
  for (const item of raw) {
    const log = parseHealthLog(item)
    if (log) map.set(log.date, mergeHealthLog(map.get(log.date), log))
  }
  return [...map.values()].sort((a, b) => a.date.localeCompare(b.date))
}

export function mergeHealthLog(current: HealthLog | undefined, incoming: HealthLog): HealthLog {
  if (!current) return normalizeHealthLog(incoming)
  return normalizeHealthLog({
    date: incoming.date,
    sleepHours: incoming.sleepHours ?? current.sleepHours,
    deepSleepMinutes: incoming.deepSleepMinutes ?? current.deepSleepMinutes,
    remSleepMinutes: incoming.remSleepMinutes ?? current.remSleepMinutes,
    awakeMinutes: incoming.awakeMinutes ?? current.awakeMinutes,
    restingHr: incoming.restingHr ?? current.restingHr,
    hrv: incoming.hrv ?? current.hrv,
    respiratoryRate: incoming.respiratoryRate ?? current.respiratoryRate,
    spo2: incoming.spo2 ?? current.spo2,
    steps: incoming.steps ?? current.steps,
    activeKcal: incoming.activeKcal ?? current.activeKcal,
    exerciseMinutes: incoming.exerciseMinutes ?? current.exerciseMinutes,
    mindfulMinutes: incoming.mindfulMinutes ?? current.mindfulMinutes,
    energy: incoming.energy ?? current.energy,
    morningWeightKg: incoming.morningWeightKg ?? current.morningWeightKg,
    vo2Max: incoming.vo2Max ?? current.vo2Max,
  })
}

export function mergeHealthLogs(current: HealthLog[], incoming: HealthLog[]): HealthLog[] {
  const map = new Map(current.map((log) => [log.date, log]))
  for (const log of incoming) {
    map.set(log.date, mergeHealthLog(map.get(log.date), log))
  }
  return [...map.values()].sort((a, b) => a.date.localeCompare(b.date))
}

export function upsertHealthLog(logs: HealthLog[], next: HealthLog): HealthLog[] {
  return mergeHealthLogs(
    logs.filter((log) => log.date !== next.date),
    [next],
  )
}

export class HealthImportError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'HealthImportError'
  }
}

export function parseHealthImportJson(text: string): HealthLog[] {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new HealthImportError('JSON 无法解析，请检查格式')
  }
  if (Array.isArray(parsed)) {
    const logs = parseHealthLogs(parsed)
    if (logs.length === 0) throw new HealthImportError('没有可用的健康快照记录')
    return logs
  }
  if (!parsed || typeof parsed !== 'object') {
    throw new HealthImportError('健康快照需为对象或数组')
  }
  const payload = parsed as Record<string, unknown>
  if (!Array.isArray(payload.healthLogs)) {
    throw new HealthImportError('缺少 healthLogs 数组')
  }
  const logs = parseHealthLogs(payload.healthLogs)
  if (logs.length === 0) throw new HealthImportError('没有可用的健康快照记录')
  return logs
}

export function findHealthLog(logs: HealthLog[], date: string): HealthLog | undefined {
  return logs.find((log) => log.date === date)
}

function valuesInWindow(
  logs: HealthLog[],
  dates: string[],
  key: keyof Omit<HealthLog, 'date'>,
): number[] {
  const wanted = new Set(dates)
  return logs
    .filter((log) => wanted.has(log.date))
    .map((log) => log[key])
    .filter((value): value is number => typeof value === 'number')
}

function average(values: number[]): number | null {
  if (values.length === 0) return null
  return round1(values.reduce((sum, value) => sum + value, 0) / values.length)
}

export function recoveryAverages(logs: HealthLog[], endDate: string): RecoveryAverages {
  const dates = lastSevenDays(endDate)
  return {
    sleepHours: roundHealthValue('sleepHours', average(valuesInWindow(logs, dates, 'sleepHours'))),
    restingHr: roundHealthValue('restingHr', average(valuesInWindow(logs, dates, 'restingHr'))),
    hrv: roundHealthValue('hrv', average(valuesInWindow(logs, dates, 'hrv'))),
    respiratoryRate: roundHealthValue('respiratoryRate', average(valuesInWindow(logs, dates, 'respiratoryRate'))),
    spo2: roundHealthValue('spo2', average(valuesInWindow(logs, dates, 'spo2'))),
    steps: roundHealthValue('steps', average(valuesInWindow(logs, dates, 'steps'))),
    activeKcal: roundHealthValue('activeKcal', average(valuesInWindow(logs, dates, 'activeKcal'))),
    exerciseMinutes: roundHealthValue('exerciseMinutes', average(valuesInWindow(logs, dates, 'exerciseMinutes'))),
    mindfulMinutes: roundHealthValue('mindfulMinutes', average(valuesInWindow(logs, dates, 'mindfulMinutes'))),
    morningWeightKg: roundHealthValue('morningWeightKg', average(valuesInWindow(logs, dates, 'morningWeightKg'))),
    vo2Max: roundHealthValue('vo2Max', average(valuesInWindow(logs, dates, 'vo2Max'))),
  }
}

export function restingHrBaseline(logs: HealthLog[], endDate: string): number | null {
  const dates = lastSevenDays(endDate).filter((date) => date !== endDate)
  const prior = average(valuesInWindow(logs, dates, 'restingHr'))
  return prior ?? recoveryAverages(logs, endDate).restingHr
}

export function buildRecoveryGuidance(
  logs: HealthLog[],
  endDate: string,
  dayKind: DayKind,
): RecoveryGuidance {
  const dates = lastSevenDays(endDate)
  const averages = recoveryAverages(logs, endDate)
  const baselineRestingHr = restingHrBaseline(logs, endDate)
  const today = findHealthLog(logs, endDate)
  const yesterday = findHealthLog(logs, dates[dates.length - 2] ?? endDate)
  const series = (
    key: keyof Omit<HealthLog, 'date'>,
    label: string,
  ): { date: string; value: number; label: string }[] =>
    dates
      .map((date) => {
        const value = roundHealthValue(key, findHealthLog(logs, date)?.[key] ?? null)
        return typeof value === 'number' ? { date, value, label } : null
      })
      .filter((item): item is { date: string; value: number; label: string } => item !== null)

  const sleepPoints = series('sleepHours', '睡眠')
  const hrPoints = series('restingHr', '静息心率')
  const hrvPoints = series('hrv', 'HRV')
  const respPoints = series('respiratoryRate', '呼吸频率')
  const stepsPoints = series('steps', '步数')
  const weightPoints = series('morningWeightKg', '晨重')
  const vo2Points = series('vo2Max', '最大摄氧量')

  const hasData = Boolean(
    averages.sleepHours !== null ||
      averages.restingHr !== null ||
      averages.hrv !== null ||
      averages.respiratoryRate !== null ||
      averages.spo2 !== null ||
      averages.steps !== null ||
      averages.activeKcal !== null ||
      averages.exerciseMinutes !== null ||
      averages.mindfulMinutes !== null ||
      averages.morningWeightKg !== null ||
      averages.vo2Max !== null ||
      today,
  )

  if (!hasData) {
    return {
      status: null,
      statusLabel: '暂无数据',
      note: '导入苹果健康快照，或用下方快速记录补上睡眠与心率。建议会按近 7 日趋势生成，避免被单晚波动带着走。',
      averages,
      baselineRestingHr,
      training: '先补上近几日睡眠和静息心率，再给出训练安排。',
      diet: dayKind === 'training' ? '训练日可按自己的计划安排碳水和饮水。' : '休息日可按自己的计划控制主食并完成饮水。',
      evening: '晚上可安排 5–10 分钟呼吸或冥想，帮助收心。',
      sleepPoints,
      hrPoints,
      hrvPoints,
      respPoints,
      stepsPoints,
      weightPoints,
      vo2Points,
    }
  }

  const recentSleepLow =
    (today?.sleepHours != null && today.sleepHours < 6) ||
    (yesterday?.sleepHours != null && yesterday.sleepHours < 6)
  const twoShortNights =
    today?.sleepHours != null &&
    yesterday?.sleepHours != null &&
    today.sleepHours < 6 &&
    yesterday.sleepHours < 6
  const hrElevated =
    today?.restingHr != null &&
    baselineRestingHr != null &&
    today.restingHr >= baselineRestingHr + 5
  const hrSlightlyUp =
    today?.restingHr != null &&
    baselineRestingHr != null &&
    today.restingHr >= baselineRestingHr + 3
  const sleepTrendDown = averages.sleepHours != null && averages.sleepHours < 7
  const sleepAvgLow = averages.sleepHours != null && averages.sleepHours < 6.5
  const sleepVeryLow = averages.sleepHours != null && averages.sleepHours < 6
  const mindfulLow =
    (today?.mindfulMinutes != null && today.mindfulMinutes <= 0) ||
    (averages.mindfulMinutes != null && averages.mindfulMinutes <= 0)
  const energyLow = today?.energy != null && today.energy <= 2
  const highActivity =
    (today?.steps != null && averages.steps != null && today.steps > averages.steps) ||
    (today?.activeKcal != null && today.activeKcal >= 400)

  let status: RecoveryStatus = 'good'
  if (twoShortNights || sleepVeryLow || hrElevated || (energyLow && recentSleepLow)) {
    status = 'low'
  } else if (sleepTrendDown || sleepAvgLow || recentSleepLow || hrSlightlyUp || energyLow || mindfulLow) {
    status = 'mild'
  }

  const statusLabel = status === 'good' ? '恢复良好' : status === 'mild' ? '轻度疲劳' : '恢复偏低'

  let training = '恢复趋势平稳，可按渐进超负荷计划训练。正式组仍建议保留余力 RIR 2–3。'
  if (status === 'low') {
    training =
      '近 7 日恢复偏低。建议把训练量下调约 20%，或改成主动恢复 / 散步，并避免冲击最大重量。今日严守 RIR 2–3，不冲力竭。'
  } else if (status === 'mild') {
    training = '恢复略紧。可完成计划训练，但先不加重量、不冲极限组，组间把动作质量放在前面。今日严守 RIR 2–3，不冲力竭。'
  }
  if (sleepAvgLow || hrElevated || hrSlightlyUp) {
    if (!training.includes('RIR 2–3')) {
      training += ' 近 7 日平均睡眠不足 6.5 小时或静息心率偏高时，今日严守 RIR 2–3，不冲力竭。'
    }
  }

  let diet =
    dayKind === 'training'
      ? '今天是训练日：训练前后适量补充碳水，完成饮水目标，并按自己的计划提醒肌酸。'
      : '今天是休息日：主食适量、整体偏低碳水，并完成饮水目标。'
  if (highActivity) {
    diet += ' 今日活动量高于近 7 日平均，记得额外补水。'
  }
  if (status !== 'good') {
    diet += ' 恢复一般时仍保持规律进餐，避免靠少吃硬扛。'
  }

  let evening = '今晚按平时节奏收工即可，睡前留一点放松时间。'
  if (sleepTrendDown || recentSleepLow || mindfulLow) {
    evening =
      '睡眠趋势偏紧或今日尚未安排呼吸练习：尽量提早结束晚餐，下午后段不再喝茶或咖啡，睡前做 5–10 分钟呼吸 / 冥想。'
  }

  return {
    status,
    statusLabel,
    note: '以下建议依据近 7 日趋势和最近两天走势，而不是单晚手表读数的起伏。',
    averages,
    baselineRestingHr,
    training,
    diet,
    evening,
    sleepPoints,
    hrPoints,
    hrvPoints,
    respPoints,
    stepsPoints,
    weightPoints,
    vo2Points,
  }
}

export function emptyHealthLog(date: string): HealthLog {
  return {
    date,
    sleepHours: null,
    deepSleepMinutes: null,
    remSleepMinutes: null,
    awakeMinutes: null,
    restingHr: null,
    hrv: null,
    respiratoryRate: null,
    spo2: null,
    steps: null,
    activeKcal: null,
    exerciseMinutes: null,
    mindfulMinutes: null,
    energy: null,
    morningWeightKg: null,
    vo2Max: null,
  }
}
