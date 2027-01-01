import type {
  BodyGoals,
  BodyMeasurement,
  DailyLog,
  DailyState,
  DayKind,
  ExportPayload,
  HabitItem,
  HabitScope,
  Workout,
} from '../types'
import { mergeHealthLogs, parseHealthLogs } from './health'
import { isIsoDate, lastSevenDays, shiftIsoDate, uid } from './ids'
import {
  defaultNutritionState,
  defaultSupplementItems,
  hasNutritionPayload,
  parseEnergyOverrides,
  parseFoodLogs,
  parseFoodPresets,
  parseNutritionSettings,
  parseNutritionState,
  parseSupplementItems,
  parseSupplementLogs,
} from './nutrition'
import {
  DEFAULT_MEAL_TIMES,
  defaultMealPresets,
  migrateMealPresets,
  migrateUncheckedMealDayLogs,
  parseBowelLogs,
  parseMealDayLogs,
  parseMealPresets,
  parseScheduleLogs,
  parseWaterLogs,
  refreshUncheckedMeals,
} from './meals'

export const HABIT_SCOPES: HabitScope[] = ['all', 'training', 'rest']

export const SCOPE_LABELS: Record<HabitScope, string> = {
  all: '每天',
  training: '训练日',
  rest: '休息日',
}

export const DAY_KIND_LABELS: Record<DayKind, string> = {
  training: '训练日',
  rest: '休息日',
}

export const DEFAULT_HABITS: HabitItem[] = [
  {
    id: 'habit-meal-1',
    title: '进食窗口内完成第一餐',
    hint: '按自己的 16:8 时间安排',
    scope: 'all',
    enabled: true,
    order: 0,
  },
  {
    id: 'habit-meal-2',
    title: '进食窗口内完成第二餐',
    hint: '窗口结束前吃完即可',
    scope: 'all',
    enabled: true,
    order: 1,
  },
  {
    id: 'habit-water',
    title: '完成今日饮水目标',
    hint: '按自己设定的饮水量打卡',
    scope: 'all',
    enabled: true,
    order: 2,
  },
  {
    id: 'habit-supp-am',
    title: '上午补剂（按自己的计划）',
    hint: '与其他补剂错开服用',
    scope: 'all',
    enabled: true,
    order: 3,
  },
  {
    id: 'habit-supp-pm',
    title: '下午或晚上补剂（按自己的计划）',
    hint: '与上午补剂错开',
    scope: 'all',
    enabled: true,
    order: 4,
  },
  {
    id: 'habit-train-carb',
    title: '训练前后适量碳水',
    hint: '训练日可按自己的计划安排主食',
    scope: 'training',
    enabled: true,
    order: 5,
  },
  {
    id: 'habit-train-creatine',
    title: '按计划补充肌酸',
    hint: '仅作打卡提醒，剂量请自行决定',
    scope: 'training',
    enabled: true,
    order: 6,
  },
  {
    id: 'habit-rest-carb',
    title: '主食适量、整体偏低碳水',
    hint: '休息日按自己的饮食计划执行',
    scope: 'rest',
    enabled: true,
    order: 7,
  },
]

export function defaultHabits(): HabitItem[] {
  return DEFAULT_HABITS.map((item) => ({ ...item }))
}

export function defaultGoals(): BodyGoals {
  return { targetWeightKg: null, targetWaistCm: null }
}

export function restoreLatestMealDefaults(daily: DailyState, date: string, kind: DayKind): DailyState {
  const mealPresets = defaultMealPresets(daily.foodPresets)
  const mealDayLogs = daily.mealDayLogs.map((log) =>
    log.date === date ? refreshUncheckedMeals(log, mealPresets, kind) : log,
  )
  return {
    ...daily,
    mealPresets,
    mealDayLogs,
    supplementItems: defaultSupplementItems(),
    nutrition: {
      ...daily.nutrition,
      mealTimes: { ...DEFAULT_MEAL_TIMES },
    },
  }
}

export function defaultDailyState(): DailyState {
  const nutrition = defaultNutritionState()
  return {
    habits: defaultHabits(),
    dailyLogs: [],
    measurements: [],
    goals: defaultGoals(),
    healthLogs: [],
    ...nutrition,
    mealPresets: defaultMealPresets(nutrition.foodPresets),
    mealDayLogs: [],
    waterLogs: [],
    bowelLogs: [],
    scheduleLogs: [],
  }
}

function asNumber(value: unknown, fallback = 0): number {
  const n = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(n) ? n : fallback
}

function asOptionalNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  const n = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(n) ? n : null
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback
}

function asScope(value: unknown): HabitScope {
  return value === 'training' || value === 'rest' || value === 'all' ? value : 'all'
}

function asDayKind(value: unknown): DayKind {
  return value === 'training' ? 'training' : 'rest'
}

export function parseHabit(raw: unknown, index: number): HabitItem | null {
  if (!raw || typeof raw !== 'object') return null
  const item = raw as Record<string, unknown>
  const title = asString(item.title).trim()
  if (!title) return null
  const id = asString(item.id).trim() || `habit-${index + 1}`
  return {
    id,
    title,
    hint: asString(item.hint),
    scope: asScope(item.scope),
    enabled: item.enabled !== false,
    order: Number.isFinite(Number(item.order)) ? Number(item.order) : index,
  }
}

export function parseHabits(raw: unknown): HabitItem[] {
  if (!Array.isArray(raw)) return defaultHabits()
  return raw
    .map((item, index) => parseHabit(item, index))
    .filter((item): item is HabitItem => item !== null)
    .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id))
    .map((item, index) => ({ ...item, order: index }))
}

export function parseDailyLog(raw: unknown): DailyLog | null {
  if (!raw || typeof raw !== 'object') return null
  const item = raw as Record<string, unknown>
  const date = asString(item.date).trim()
  if (!isIsoDate(date)) return null
  const checkedIds = Array.isArray(item.checkedIds)
    ? item.checkedIds.filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
    : []
  return {
    date,
    kind: asDayKind(item.kind),
    checkedIds: [...new Set(checkedIds)],
  }
}

export function parseDailyLogs(raw: unknown): DailyLog[] {
  if (!Array.isArray(raw)) return []
  const map = new Map<string, DailyLog>()
  for (const item of raw) {
    const log = parseDailyLog(item)
    if (log) map.set(log.date, log)
  }
  return [...map.values()].sort((a, b) => a.date.localeCompare(b.date))
}

export function parseMeasurement(raw: unknown, index: number): BodyMeasurement | null {
  if (!raw || typeof raw !== 'object') return null
  const item = raw as Record<string, unknown>
  const date = asString(item.date).trim()
  if (!isIsoDate(date)) return null
  const weightKg = asNumber(item.weightKg, NaN)
  const waistCm = asNumber(item.waistCm, NaN)
  if (!Number.isFinite(weightKg) || weightKg <= 0) return null
  if (!Number.isFinite(waistCm) || waistCm <= 0) return null
  const hipRaw = asOptionalNumber(item.hipCm)
  return {
    id: asString(item.id).trim() || `m-${date}-${index + 1}`,
    date,
    weightKg,
    waistCm,
    hipCm: hipRaw !== null && hipRaw > 0 ? hipRaw : null,
    note: asString(item.note),
  }
}

export function parseMeasurements(raw: unknown): BodyMeasurement[] {
  if (!Array.isArray(raw)) return []
  return raw
    .map((item, index) => parseMeasurement(item, index))
    .filter((item): item is BodyMeasurement => item !== null)
    .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))
}

export function parseGoals(raw: unknown): BodyGoals {
  if (!raw || typeof raw !== 'object') return defaultGoals()
  const item = raw as Record<string, unknown>
  const targetWeightKg = asOptionalNumber(item.targetWeightKg)
  const targetWaistCm = asOptionalNumber(item.targetWaistCm)
  return {
    targetWeightKg: targetWeightKg !== null && targetWeightKg > 0 ? targetWeightKg : null,
    targetWaistCm: targetWaistCm !== null && targetWaistCm > 0 ? targetWaistCm : null,
  }
}

export function parseDailyState(raw: unknown, seedMissingHabits = true): DailyState {
  const item = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
  const nutrition = parseNutritionState(item, seedMissingHabits)
  return {
    habits: Array.isArray(item.habits)
      ? parseHabits(item.habits)
      : seedMissingHabits
        ? defaultHabits()
        : [],
    dailyLogs: parseDailyLogs(item.dailyLogs),
    measurements: parseMeasurements(item.measurements),
    goals: parseGoals(item.goals),
    healthLogs: parseHealthLogs(item.healthLogs),
    ...nutrition,
    ...migrateDailyMeals(item, nutrition.foodPresets),
    waterLogs: parseWaterLogs(item.waterLogs),
    bowelLogs: parseBowelLogs(item.bowelLogs),
    scheduleLogs: parseScheduleLogs(item.scheduleLogs),
  }
}

function migrateDailyMeals(
  item: Record<string, unknown>,
  foodPresets: DailyState['foodPresets'],
): Pick<DailyState, 'mealPresets' | 'mealDayLogs'> {
  const rawPresets = parseMealPresets(item.mealPresets, foodPresets, false)
  const mealPresets = migrateMealPresets(rawPresets, foodPresets)
  const mealDayLogs = migrateUncheckedMealDayLogs(
    parseMealDayLogs(item.mealDayLogs, rawPresets),
    rawPresets,
    mealPresets,
  )
  return { mealPresets, mealDayLogs }
}

export function hasDailyPayload(raw: Record<string, unknown>): boolean {
  return (
    raw.habits !== undefined ||
    raw.dailyLogs !== undefined ||
    raw.measurements !== undefined ||
    raw.goals !== undefined ||
    raw.healthLogs !== undefined ||
    raw.mealPresets !== undefined ||
    raw.mealDayLogs !== undefined ||
    raw.waterLogs !== undefined ||
    raw.bowelLogs !== undefined ||
    raw.scheduleLogs !== undefined ||
    hasNutritionPayload(raw)
  )
}

export function mergeDailyImport(
  current: DailyState,
  incomingRaw: Record<string, unknown> | ExportPayload,
): DailyState {
  const raw = incomingRaw as Record<string, unknown>
  if (!hasDailyPayload(raw)) return current

  const incoming = parseDailyState(raw, false)
  const logMap = new Map(current.dailyLogs.map((log) => [log.date, log]))
  if (raw.dailyLogs !== undefined) {
    for (const log of incoming.dailyLogs) logMap.set(log.date, log)
  }

  const measurementMap = new Map(current.measurements.map((item) => [item.id, item]))
  if (raw.measurements !== undefined) {
    for (const item of incoming.measurements) measurementMap.set(item.id, item)
  }

  const foodLogMap = new Map(current.foodLogs.map((log) => [log.date, log]))
  if (raw.foodLogs !== undefined) {
    for (const log of parseFoodLogs(raw.foodLogs)) foodLogMap.set(log.date, log)
  }

  const supplementLogMap = new Map(current.supplementLogs.map((log) => [log.date, log]))
  if (raw.supplementLogs !== undefined) {
    for (const log of parseSupplementLogs(raw.supplementLogs)) supplementLogMap.set(log.date, log)
  }

  const energyMap = new Map(current.energyOverrides.map((item) => [item.date, item]))
  if (raw.energyOverrides !== undefined) {
    for (const item of parseEnergyOverrides(raw.energyOverrides)) energyMap.set(item.date, item)
  }

  const mealDayMap = new Map(current.mealDayLogs.map((log) => [log.date, log]))
  if (raw.mealDayLogs !== undefined) {
    for (const log of incoming.mealDayLogs) mealDayMap.set(log.date, log)
  }
  const waterMap = new Map(current.waterLogs.map((log) => [log.date, log]))
  if (raw.waterLogs !== undefined) {
    for (const log of incoming.waterLogs) waterMap.set(log.date, log)
  }
  const bowelMap = new Map(current.bowelLogs.map((log) => [log.date, log]))
  if (raw.bowelLogs !== undefined) {
    for (const log of incoming.bowelLogs) bowelMap.set(log.date, log)
  }
  const scheduleMap = new Map(current.scheduleLogs.map((log) => [log.date, log]))
  if (raw.scheduleLogs !== undefined) {
    for (const log of incoming.scheduleLogs) scheduleMap.set(log.date, log)
  }

  return {
    habits: raw.habits !== undefined ? incoming.habits : current.habits,
    dailyLogs: [...logMap.values()].sort((a, b) => a.date.localeCompare(b.date)),
    measurements: [...measurementMap.values()].sort(
      (a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id),
    ),
    goals: raw.goals !== undefined ? incoming.goals : current.goals,
    healthLogs:
      raw.healthLogs !== undefined ? mergeHealthLogs(current.healthLogs, incoming.healthLogs) : current.healthLogs,
    foodPresets: raw.foodPresets !== undefined ? parseFoodPresets(raw.foodPresets) : current.foodPresets,
    foodLogs: [...foodLogMap.values()].sort((a, b) => a.date.localeCompare(b.date)),
    supplementItems:
      raw.supplementItems !== undefined ? parseSupplementItems(raw.supplementItems) : current.supplementItems,
    supplementLogs: [...supplementLogMap.values()].sort((a, b) => a.date.localeCompare(b.date)),
    nutrition: raw.nutrition !== undefined ? parseNutritionSettings(raw.nutrition) : current.nutrition,
    energyOverrides: [...energyMap.values()].sort((a, b) => a.date.localeCompare(b.date)),
    mealPresets: raw.mealPresets !== undefined ? incoming.mealPresets : current.mealPresets,
    mealDayLogs: [...mealDayMap.values()].sort((a, b) => a.date.localeCompare(b.date)),
    waterLogs: [...waterMap.values()].sort((a, b) => a.date.localeCompare(b.date)),
    bowelLogs: [...bowelMap.values()].sort((a, b) => a.date.localeCompare(b.date)),
    scheduleLogs: [...scheduleMap.values()].sort((a, b) => a.date.localeCompare(b.date)),
  }
}

export function findDailyLog(logs: DailyLog[], date: string): DailyLog | undefined {
  return logs.find((log) => log.date === date)
}

export function inferDayKind(date: string, logs: DailyLog[], workouts: Workout[]): DayKind {
  const existing = findDailyLog(logs, date)
  if (existing) return existing.kind
  return workouts.some((workout) => workout.date === date) ? 'training' : 'rest'
}

export function upsertDailyLog(logs: DailyLog[], next: DailyLog): DailyLog[] {
  const others = logs.filter((log) => log.date !== next.date)
  return [...others, next].sort((a, b) => a.date.localeCompare(b.date))
}

export function applicableHabits(habits: HabitItem[], kind: DayKind): HabitItem[] {
  return habits
    .filter((item) => item.enabled)
    .filter((item) => item.scope === 'all' || item.scope === kind)
    .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id))
}

export function dayProgress(
  habits: HabitItem[],
  log: DailyLog | undefined,
  kind: DayKind,
): { done: number; total: number; ratio: number } {
  const items = applicableHabits(habits, kind)
  const checked = new Set(log?.checkedIds ?? [])
  const done = items.filter((item) => checked.has(item.id)).length
  const total = items.length
  return { done, total, ratio: total === 0 ? 0 : done / total }
}

export function weekConsistency(
  habits: HabitItem[],
  logs: DailyLog[],
  workouts: Workout[],
  endDate: string,
): { date: string; done: number; total: number; ratio: number; kind: DayKind }[] {
  return lastSevenDays(endDate).map((date) => {
    const log = findDailyLog(logs, date)
    const kind = inferDayKind(date, logs, workouts)
    return { date, kind, ...dayProgress(habits, log, kind) }
  })
}

export function waistHipRatio(waistCm: number, hipCm: number | null): number | null {
  if (hipCm === null || hipCm <= 0 || waistCm <= 0) return null
  return Math.round((waistCm / hipCm) * 100) / 100
}

export function sortedMeasurements(measurements: BodyMeasurement[]): BodyMeasurement[] {
  return [...measurements].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))
}

export function latestMeasurement(measurements: BodyMeasurement[]): BodyMeasurement | null {
  const sorted = sortedMeasurements(measurements)
  return sorted[sorted.length - 1] ?? null
}

export function previousMeasurement(
  measurements: BodyMeasurement[],
  current: BodyMeasurement,
): BodyMeasurement | null {
  const sorted = sortedMeasurements(measurements)
  const index = sorted.findIndex((item) => item.id === current.id)
  if (index <= 0) return null
  return sorted[index - 1] ?? null
}

export function formatDelta(current: number, previous: number | null, unit: string): string {
  if (previous === null) return '暂无上次对比'
  const delta = Math.round((current - previous) * 10) / 10
  if (delta === 0) return `较上次持平`
  const sign = delta > 0 ? '+' : ''
  return `较上次 ${sign}${delta}${unit}`
}

export function formatGap(current: number, target: number | null, unit: string): string | null {
  if (target === null) return null
  const gap = Math.round((current - target) * 10) / 10
  if (gap === 0) return `已达目标 ${target}${unit}`
  if (gap > 0) return `距目标还差 ${gap}${unit}`
  return `已低于目标 ${Math.abs(gap)}${unit}`
}

export function createHabit(title: string, hint: string, scope: HabitScope, order: number): HabitItem {
  return {
    id: uid('habit'),
    title: title.trim(),
    hint: hint.trim(),
    scope,
    enabled: true,
    order,
  }
}

export function reorderHabits(habits: HabitItem[], id: string, direction: -1 | 1): HabitItem[] {
  const sorted = [...habits].sort((a, b) => a.order - b.order || a.id.localeCompare(b.id))
  const index = sorted.findIndex((item) => item.id === id)
  const nextIndex = index + direction
  if (index < 0 || nextIndex < 0 || nextIndex >= sorted.length) return habits
  const copy = [...sorted]
  const current = copy[index]!
  copy[index] = copy[nextIndex]!
  copy[nextIndex] = current
  return copy.map((item, order) => ({ ...item, order }))
}

export function cycleScope(scope: HabitScope): HabitScope {
  if (scope === 'all') return 'training'
  if (scope === 'training') return 'rest'
  return 'all'
}

export function createMeasurement(input: {
  date: string
  weightKg: number
  waistCm: number
  hipCm: number | null
  note: string
  id?: string
}): BodyMeasurement {
  return {
    id: input.id ?? uid('m'),
    date: input.date,
    weightKg: input.weightKg,
    waistCm: input.waistCm,
    hipCm: input.hipCm,
    note: input.note.trim(),
  }
}

export function upsertMeasurement(
  measurements: BodyMeasurement[],
  next: BodyMeasurement,
): BodyMeasurement[] {
  const others = measurements.filter((item) => item.id !== next.id)
  return sortedMeasurements([...others, next])
}

export function loggedThisWeek(measurements: BodyMeasurement[], today: string): boolean {
  const start = shiftIsoDate(today, -((new Date(`${today}T00:00:00`).getDay() + 6) % 7))
  return measurements.some((item) => item.date >= start && item.date <= today)
}
