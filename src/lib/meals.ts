import type {
  BowelEntry,
  BowelLog,
  BowelNote,
  DailyState,
  DayKind,
  FoodEntry,
  FoodLog,
  FoodPreset,
  MealCheckState,
  MealDayLog,
  MealPlanItem,
  MealPresets,
  MealSlot,
  MealTimes,
  ScheduleLog,
  SupplementItem,
  SupplementMealGroup,
  WaterLog,
} from '../types'
import { isIsoDate, uid } from './ids'
import { createFoodEntry, findFoodLog, sumMacros, upsertFoodLog, type MacroTotals } from './nutrition'

export const DEFAULT_MEAL_TIMES: MealTimes = {
  breakfast: '10:00',
  lunch: '14:00',
  dinner: '17:30',
  dinnerFinishBy: '18:00',
  lemonWaterAm: '11:00',
  lemonWaterPm: '15:00',
  workout: '15:30',
  sleepPrep: '22:30',
}

export const V18_MEAL_TIMES = {
  breakfast: '10:00',
  lunch: '13:00',
  dinner: '17:00',
  dinnerFinishBy: '18:00',
}

export const DEFAULT_WATER_TARGET_ML = 3000
export const MEAL_SLOT_LABELS: Record<Exclude<MealSlot, 'snack'>, string> = {
  breakfast: '早餐',
  lunch: '午餐',
  dinner: '晚餐',
}

export const SUPPLEMENT_GROUP_LABELS: Record<SupplementMealGroup, string> = {
  breakfast: '早餐随餐补剂',
  lunch: '午餐随餐补剂',
  evening: '晚餐随餐补剂',
}

const BOWEL_NOTES: BowelNote[] = ['正常', '偏硬', '偏稀', '']

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback
}

function asNumber(value: unknown, fallback = 0): number {
  const n = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(n) ? n : fallback
}

function asPositive(value: unknown): number | null {
  const n = asNumber(value, NaN)
  return Number.isFinite(n) && n > 0 ? n : null
}

export function isHmTime(value: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value)
}

export function nowHm(now = new Date()): string {
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
}

export function compareHm(a: string, b: string): number {
  return a.localeCompare(b)
}

export function catalogItem(
  presets: FoodPreset[],
  id: string,
  grams: number,
  optional = false,
  stableId?: string,
): MealPlanItem {
  const preset = presets.find((item) => item.id === id)
  if (!preset) {
    return {
      id: stableId ?? uid('meal'),
      presetId: id,
      name: id,
      grams,
      optional,
      kcalPer100g: 0,
      proteinPer100g: 0,
      carbsPer100g: 0,
      fatPer100g: 0,
    }
  }
  return {
    id: stableId ?? uid('meal'),
    presetId: preset.id,
    name: preset.name,
    grams,
    optional,
    kcalPer100g: preset.kcalPer100g,
    proteinPer100g: preset.proteinPer100g,
    carbsPer100g: preset.carbsPer100g,
    fatPer100g: preset.fatPer100g,
  }
}

function stableMealItems(slot: string, items: MealPlanItem[]): MealPlanItem[] {
  return items.map((item, index) => ({
    ...item,
    id: `meal-${slot}-${index}-${item.presetId ?? 'custom'}`,
  }))
}

export function v18DefaultMealPresets(presets: FoodPreset[]): MealPresets {
  return {
    breakfast: stableMealItems('breakfast', [
      catalogItem(presets, 'food-oats', 50),
      catalogItem(presets, 'food-skim-milk', 400),
      catalogItem(presets, 'food-egg', 100),
      catalogItem(presets, 'food-almond', 10),
      catalogItem(presets, 'food-black-coffee', 240, true),
    ]),
    lunchTraining: stableMealItems('lunch-train', [
      catalogItem(presets, 'food-chicken', 150),
      catalogItem(presets, 'food-sweet-potato', 350),
      catalogItem(presets, 'food-mantou', 60),
      catalogItem(presets, 'food-veg', 300),
      catalogItem(presets, 'food-olive-oil', 10),
    ]),
    lunchRest: stableMealItems('lunch-rest', [
      catalogItem(presets, 'food-chicken', 150),
      catalogItem(presets, 'food-sweet-potato', 300),
      catalogItem(presets, 'food-veg', 300),
      catalogItem(presets, 'food-olive-oil', 10),
    ]),
    dinnerTraining: stableMealItems('dinner-train', [
      catalogItem(presets, 'food-tilapia', 150),
      catalogItem(presets, 'food-firm-tofu', 100),
      catalogItem(presets, 'food-mantou', 40),
      catalogItem(presets, 'food-taro', 150),
      catalogItem(presets, 'food-veg', 250),
      catalogItem(presets, 'food-avocado', 45),
      catalogItem(presets, 'food-olive-oil', 10),
      catalogItem(presets, 'food-almond', 10),
    ]),
    dinnerRest: stableMealItems('dinner-rest', [
      catalogItem(presets, 'food-tilapia', 150),
      catalogItem(presets, 'food-firm-tofu', 150),
      catalogItem(presets, 'food-taro', 150),
      catalogItem(presets, 'food-veg', 250),
      catalogItem(presets, 'food-avocado', 45),
      catalogItem(presets, 'food-olive-oil', 10),
      catalogItem(presets, 'food-almond', 10),
    ]),
  }
}

export function defaultMealPresets(presets: FoodPreset[]): MealPresets {
  return {
    breakfast: stableMealItems('breakfast', [
      catalogItem(presets, 'food-oats', 40),
      catalogItem(presets, 'food-sweet-potato', 80),
      catalogItem(presets, 'food-whole-egg', 100),
      catalogItem(presets, 'food-skim-milk', 200),
      catalogItem(presets, 'food-badam', 10),
    ]),
    lunchTraining: stableMealItems('lunch-train', [
      catalogItem(presets, 'food-chicken', 200),
      catalogItem(presets, 'food-firm-tofu', 100),
      catalogItem(presets, 'food-broccoli', 300),
      catalogItem(presets, 'food-olive-oil', 10),
      catalogItem(presets, 'food-sweet-potato', 150),
      catalogItem(presets, 'food-pumpkin-seed', 10),
    ]),
    lunchRest: stableMealItems('lunch-rest', [
      catalogItem(presets, 'food-chicken', 200),
      catalogItem(presets, 'food-firm-tofu', 100),
      catalogItem(presets, 'food-broccoli', 300),
      catalogItem(presets, 'food-olive-oil', 10),
      catalogItem(presets, 'food-sweet-potato', 100),
      catalogItem(presets, 'food-pumpkin-seed', 10),
    ]),
    dinnerTraining: stableMealItems('dinner-train', [
      catalogItem(presets, 'food-potato', 100),
      catalogItem(presets, 'food-greens', 300),
      catalogItem(presets, 'food-tofu', 200),
      catalogItem(presets, 'food-olive-oil', 10),
      catalogItem(presets, 'food-fish-fillet', 200),
    ]),
    dinnerRest: stableMealItems('dinner-rest', [
      catalogItem(presets, 'food-potato', 100),
      catalogItem(presets, 'food-greens', 300),
      catalogItem(presets, 'food-tofu', 200),
      catalogItem(presets, 'food-olive-oil', 10),
      catalogItem(presets, 'food-fish-fillet', 200),
    ]),
  }
}

function mealItemsFingerprint(items: MealPlanItem[]): string {
  return items
    .map((item) => `${item.presetId ?? ''}|${item.name}|${item.grams}|${item.optional ? 1 : 0}`)
    .join(';')
}

export function mealPresetsFingerprint(presets: MealPresets): string {
  return [
    mealItemsFingerprint(presets.breakfast),
    mealItemsFingerprint(presets.lunchTraining),
    mealItemsFingerprint(presets.lunchRest),
    mealItemsFingerprint(presets.dinnerTraining),
    mealItemsFingerprint(presets.dinnerRest),
  ].join('||')
}

export function isV18DefaultMealPresets(presets: MealPresets, foodPresets: FoodPreset[]): boolean {
  return mealPresetsFingerprint(presets) === mealPresetsFingerprint(v18DefaultMealPresets(foodPresets))
}

export function migrateMealPresets(presets: MealPresets, foodPresets: FoodPreset[]): MealPresets {
  return isV18DefaultMealPresets(presets, foodPresets) ? defaultMealPresets(foodPresets) : presets
}

export function cloneMealItems(items: MealPlanItem[]): MealPlanItem[] {
  return items.map((item) => ({ ...item }))
}

export function emptyMealCheck(items: MealPlanItem[] = []): MealCheckState {
  return { checkedAt: null, items: cloneMealItems(items) }
}

export function mealItemsForSlot(presets: MealPresets, slot: Exclude<MealSlot, 'snack'>, kind: DayKind): MealPlanItem[] {
  if (slot === 'breakfast') return presets.breakfast
  if (slot === 'lunch') return kind === 'training' ? presets.lunchTraining : presets.lunchRest
  return kind === 'training' ? presets.dinnerTraining : presets.dinnerRest
}

export function defaultMealDayLog(date: string, presets: MealPresets, kind: DayKind): MealDayLog {
  return {
    date,
    breakfast: emptyMealCheck(presets.breakfast),
    lunch: emptyMealCheck(mealItemsForSlot(presets, 'lunch', kind)),
    dinner: emptyMealCheck(mealItemsForSlot(presets, 'dinner', kind)),
    snacks: [],
  }
}

export function parseMealPlanItem(raw: unknown, index: number): MealPlanItem | null {
  if (!raw || typeof raw !== 'object') return null
  const item = raw as Record<string, unknown>
  const name = asString(item.name).trim()
  const grams = asPositive(item.grams)
  if (!name || grams === null) return null
  const presetId = asString(item.presetId).trim()
  return {
    id: asString(item.id).trim() || `meal-${index + 1}`,
    presetId: presetId || null,
    name,
    grams,
    optional: item.optional === true,
    kcalPer100g: Math.max(0, asNumber(item.kcalPer100g, 0)),
    proteinPer100g: Math.max(0, asNumber(item.proteinPer100g, 0)),
    carbsPer100g: Math.max(0, asNumber(item.carbsPer100g, 0)),
    fatPer100g: Math.max(0, asNumber(item.fatPer100g, 0)),
  }
}

function parseMealItems(raw: unknown): MealPlanItem[] {
  if (!Array.isArray(raw)) return []
  return raw
    .map((item, index) => parseMealPlanItem(item, index))
    .filter((item): item is MealPlanItem => item !== null)
}

function parseMealCheck(raw: unknown, fallback: MealPlanItem[]): MealCheckState {
  if (!raw || typeof raw !== 'object') return emptyMealCheck(fallback)
  const item = raw as Record<string, unknown>
  const checkedAt = asString(item.checkedAt).trim()
  const items = parseMealItems(item.items)
  return {
    checkedAt: isHmTime(checkedAt) ? checkedAt : null,
    items: items.length > 0 ? items : cloneMealItems(fallback),
  }
}

export function parseMealPresets(raw: unknown, foodPresets: FoodPreset[], migrate = true): MealPresets {
  const fallback = defaultMealPresets(foodPresets)
  if (!raw || typeof raw !== 'object') return fallback
  const item = raw as Record<string, unknown>
  const breakfast = parseMealItems(item.breakfast)
  const lunchTraining = parseMealItems(item.lunchTraining)
  const lunchRest = parseMealItems(item.lunchRest)
  const dinnerTraining = parseMealItems(item.dinnerTraining)
  const dinnerRest = parseMealItems(item.dinnerRest)
  const parsed = {
    breakfast: breakfast.length > 0 ? breakfast : fallback.breakfast,
    lunchTraining: lunchTraining.length > 0 ? lunchTraining : fallback.lunchTraining,
    lunchRest: lunchRest.length > 0 ? lunchRest : fallback.lunchRest,
    dinnerTraining: dinnerTraining.length > 0 ? dinnerTraining : fallback.dinnerTraining,
    dinnerRest: dinnerRest.length > 0 ? dinnerRest : fallback.dinnerRest,
  }
  return migrate ? migrateMealPresets(parsed, foodPresets) : parsed
}

export function parseMealDayLog(raw: unknown, presets: MealPresets, kind: DayKind): MealDayLog | null {
  if (!raw || typeof raw !== 'object') return null
  const item = raw as Record<string, unknown>
  const date = asString(item.date).trim()
  if (!isIsoDate(date)) return null
  const snacks = Array.isArray(item.snacks)
    ? item.snacks
        .map((snack) => parseMealCheck(snack, []))
        .filter((snack) => snack.items.length > 0 || snack.checkedAt)
    : []
  return {
    date,
    breakfast: parseMealCheck(item.breakfast, presets.breakfast),
    lunch: parseMealCheck(item.lunch, mealItemsForSlot(presets, 'lunch', kind)),
    dinner: parseMealCheck(item.dinner, mealItemsForSlot(presets, 'dinner', kind)),
    snacks,
  }
}

export function parseMealDayLogs(raw: unknown, presets: MealPresets): MealDayLog[] {
  if (!Array.isArray(raw)) return []
  const map = new Map<string, MealDayLog>()
  for (const item of raw) {
    const log = parseMealDayLog(item, presets, 'rest')
    if (log) map.set(log.date, log)
  }
  return [...map.values()].sort((a, b) => a.date.localeCompare(b.date))
}

export function parseWaterLog(raw: unknown): WaterLog | null {
  if (!raw || typeof raw !== 'object') return null
  const item = raw as Record<string, unknown>
  const date = asString(item.date).trim()
  if (!isIsoDate(date)) return null
  const ml = Math.max(0, asNumber(item.ml, 0))
  const checkedAt = asString(item.checkedAt).trim()
  return { date, ml, checkedAt: isHmTime(checkedAt) ? checkedAt : null }
}

export function parseWaterLogs(raw: unknown): WaterLog[] {
  if (!Array.isArray(raw)) return []
  const map = new Map<string, WaterLog>()
  for (const item of raw) {
    const log = parseWaterLog(item)
    if (log) map.set(log.date, log)
  }
  return [...map.values()].sort((a, b) => a.date.localeCompare(b.date))
}

function asBowelNote(value: unknown): BowelNote {
  return BOWEL_NOTES.includes(value as BowelNote) ? (value as BowelNote) : ''
}

export function parseBowelEntry(raw: unknown, index: number): BowelEntry | null {
  if (!raw || typeof raw !== 'object') return null
  const item = raw as Record<string, unknown>
  const time = asString(item.time).trim()
  if (!isHmTime(time)) return null
  return {
    id: asString(item.id).trim() || `bowel-${index + 1}`,
    time,
    note: asBowelNote(item.note),
  }
}

export function parseBowelLog(raw: unknown): BowelLog | null {
  if (!raw || typeof raw !== 'object') return null
  const item = raw as Record<string, unknown>
  const date = asString(item.date).trim()
  if (!isIsoDate(date)) return null
  const entries = Array.isArray(item.entries)
    ? item.entries
        .map((entry, index) => parseBowelEntry(entry, index))
        .filter((entry): entry is BowelEntry => entry !== null)
    : []
  return { date, entries }
}

export function parseBowelLogs(raw: unknown): BowelLog[] {
  if (!Array.isArray(raw)) return []
  const map = new Map<string, BowelLog>()
  for (const item of raw) {
    const log = parseBowelLog(item)
    if (log) map.set(log.date, log)
  }
  return [...map.values()].sort((a, b) => a.date.localeCompare(b.date))
}

export function isV18DefaultMealTimes(times: Pick<MealTimes, 'breakfast' | 'lunch' | 'dinner' | 'dinnerFinishBy'>): boolean {
  return (
    times.breakfast === V18_MEAL_TIMES.breakfast &&
    times.lunch === V18_MEAL_TIMES.lunch &&
    times.dinner === V18_MEAL_TIMES.dinner &&
    times.dinnerFinishBy === V18_MEAL_TIMES.dinnerFinishBy
  )
}

export function parseMealTimes(raw: unknown): MealTimes {
  const fallback = { ...DEFAULT_MEAL_TIMES }
  if (!raw || typeof raw !== 'object') return fallback
  const item = raw as Record<string, unknown>
  const parsed: MealTimes = {
    breakfast: isHmTime(asString(item.breakfast)) ? asString(item.breakfast) : fallback.breakfast,
    lunch: isHmTime(asString(item.lunch)) ? asString(item.lunch) : fallback.lunch,
    dinner: isHmTime(asString(item.dinner)) ? asString(item.dinner) : fallback.dinner,
    dinnerFinishBy: isHmTime(asString(item.dinnerFinishBy)) ? asString(item.dinnerFinishBy) : fallback.dinnerFinishBy,
    lemonWaterAm: isHmTime(asString(item.lemonWaterAm)) ? asString(item.lemonWaterAm) : fallback.lemonWaterAm,
    lemonWaterPm: isHmTime(asString(item.lemonWaterPm)) ? asString(item.lemonWaterPm) : fallback.lemonWaterPm,
    workout: isHmTime(asString(item.workout)) ? asString(item.workout) : fallback.workout,
    sleepPrep: isHmTime(asString(item.sleepPrep)) ? asString(item.sleepPrep) : fallback.sleepPrep,
  }
  return isV18DefaultMealTimes(parsed) ? { ...fallback } : parsed
}

export function parseScheduleLog(raw: unknown): ScheduleLog | null {
  if (!raw || typeof raw !== 'object') return null
  const item = raw as Record<string, unknown>
  const date = asString(item.date).trim()
  if (!isIsoDate(date)) return null
  const stamp = (value: unknown) => {
    const time = asString(value).trim()
    return isHmTime(time) ? time : null
  }
  return {
    date,
    lemonWaterAm: stamp(item.lemonWaterAm),
    lemonWaterPm: stamp(item.lemonWaterPm),
    sleepPrep: stamp(item.sleepPrep),
  }
}

export function parseScheduleLogs(raw: unknown): ScheduleLog[] {
  if (!Array.isArray(raw)) return []
  const map = new Map<string, ScheduleLog>()
  for (const item of raw) {
    const log = parseScheduleLog(item)
    if (log) map.set(log.date, log)
  }
  return [...map.values()].sort((a, b) => a.date.localeCompare(b.date))
}

export function findScheduleLog(logs: ScheduleLog[], date: string): ScheduleLog | undefined {
  return logs.find((log) => log.date === date)
}

export function upsertScheduleLog(logs: ScheduleLog[], next: ScheduleLog): ScheduleLog[] {
  const others = logs.filter((log) => log.date !== next.date)
  return [...others, next].sort((a, b) => a.date.localeCompare(b.date))
}

export function emptyScheduleLog(date: string): ScheduleLog {
  return { date, lemonWaterAm: null, lemonWaterPm: null, sleepPrep: null }
}

export function toggleScheduleStamp(
  current: ScheduleLog | undefined,
  date: string,
  key: 'lemonWaterAm' | 'lemonWaterPm' | 'sleepPrep',
  time: string,
): ScheduleLog {
  const base = current ?? emptyScheduleLog(date)
  return { ...base, date, [key]: base[key] ? null : time }
}

export function findMealDayLog(logs: MealDayLog[], date: string): MealDayLog | undefined {
  return logs.find((log) => log.date === date)
}

export function upsertMealDayLog(logs: MealDayLog[], next: MealDayLog): MealDayLog[] {
  const others = logs.filter((log) => log.date !== next.date)
  return [...others, next].sort((a, b) => a.date.localeCompare(b.date))
}

export function findWaterLog(logs: WaterLog[], date: string): WaterLog | undefined {
  return logs.find((log) => log.date === date)
}

export function upsertWaterLog(logs: WaterLog[], next: WaterLog): WaterLog[] {
  const others = logs.filter((log) => log.date !== next.date)
  return [...others, next].sort((a, b) => a.date.localeCompare(b.date))
}

export function findBowelLog(logs: BowelLog[], date: string): BowelLog | undefined {
  return logs.find((log) => log.date === date)
}

export function upsertBowelLog(logs: BowelLog[], next: BowelLog): BowelLog[] {
  const others = logs.filter((log) => log.date !== next.date)
  return [...others, next].sort((a, b) => a.date.localeCompare(b.date))
}

export function ensureMealDayLog(
  logs: MealDayLog[],
  date: string,
  presets: MealPresets,
  kind: DayKind,
): MealDayLog {
  return findMealDayLog(logs, date) ?? defaultMealDayLog(date, presets, kind)
}

export function refreshUncheckedMeals(log: MealDayLog, presets: MealPresets, kind: DayKind): MealDayLog {
  return {
    ...log,
    breakfast: log.breakfast.checkedAt ? log.breakfast : emptyMealCheck(presets.breakfast),
    lunch: log.lunch.checkedAt ? log.lunch : emptyMealCheck(mealItemsForSlot(presets, 'lunch', kind)),
    dinner: log.dinner.checkedAt ? log.dinner : emptyMealCheck(mealItemsForSlot(presets, 'dinner', kind)),
  }
}

export function migrateUncheckedMealDayLogs(
  logs: MealDayLog[],
  previousPresets: MealPresets,
  nextPresets: MealPresets,
): MealDayLog[] {
  if (mealPresetsFingerprint(previousPresets) === mealPresetsFingerprint(nextPresets)) return logs
  return logs.map((log) => ({
    ...log,
    breakfast:
      log.breakfast.checkedAt || mealItemsFingerprint(log.breakfast.items) !== mealItemsFingerprint(previousPresets.breakfast)
        ? log.breakfast
        : emptyMealCheck(nextPresets.breakfast),
    lunch:
      log.lunch.checkedAt ||
      (mealItemsFingerprint(log.lunch.items) !== mealItemsFingerprint(previousPresets.lunchTraining) &&
        mealItemsFingerprint(log.lunch.items) !== mealItemsFingerprint(previousPresets.lunchRest))
        ? log.lunch
        : emptyMealCheck(
            mealItemsFingerprint(log.lunch.items) === mealItemsFingerprint(previousPresets.lunchRest)
              ? nextPresets.lunchRest
              : nextPresets.lunchTraining,
          ),
    dinner:
      log.dinner.checkedAt ||
      (mealItemsFingerprint(log.dinner.items) !== mealItemsFingerprint(previousPresets.dinnerTraining) &&
        mealItemsFingerprint(log.dinner.items) !== mealItemsFingerprint(previousPresets.dinnerRest))
        ? log.dinner
        : emptyMealCheck(
            mealItemsFingerprint(log.dinner.items) === mealItemsFingerprint(previousPresets.dinnerRest)
              ? nextPresets.dinnerRest
              : nextPresets.dinnerTraining,
          ),
  }))
}

export function mealPlanItemToEntry(item: MealPlanItem, slot: MealSlot): FoodEntry {
  return {
    id: uid('entry'),
    presetId: item.presetId,
    name: item.name,
    grams: item.grams,
    kcalPer100g: item.kcalPer100g,
    proteinPer100g: item.proteinPer100g,
    carbsPer100g: item.carbsPer100g,
    fatPer100g: item.fatPer100g,
    mealSlot: slot,
  }
}

export function mealMacros(items: MealPlanItem[]): MacroTotals {
  return sumMacros(items.map((item) => mealPlanItemToEntry(item, 'snack')))
}

export function syncFoodLogsFromMeals(foodLogs: FoodLog[], mealLog: MealDayLog): FoodLog[] {
  const existing = findFoodLog(foodLogs, mealLog.date)?.entries ?? []
  const leftover = existing.filter((entry) => !entry.mealSlot)
  const checked: FoodEntry[] = []
  const pushChecked = (state: MealCheckState, slot: MealSlot) => {
    if (!state.checkedAt) return
    for (const item of state.items) checked.push(mealPlanItemToEntry(item, slot))
  }
  pushChecked(mealLog.breakfast, 'breakfast')
  pushChecked(mealLog.lunch, 'lunch')
  pushChecked(mealLog.dinner, 'dinner')
  for (const snack of mealLog.snacks) pushChecked(snack, 'snack')
  return upsertFoodLog(foodLogs, { date: mealLog.date, entries: [...leftover, ...checked] })
}

export function addWaterMl(current: WaterLog | undefined, date: string, delta: number, targetMl: number, time: string): WaterLog {
  const ml = Math.max(0, (current?.ml ?? 0) + delta)
  const reached = ml >= targetMl
  return {
    date,
    ml,
    checkedAt: reached ? current?.checkedAt ?? time : null,
  }
}

export function markWaterTarget(date: string, targetMl: number, time: string): WaterLog {
  return { date, ml: targetMl, checkedAt: time }
}

export function addBowelEntry(current: BowelLog | undefined, date: string, time: string, note: BowelNote = ''): BowelLog {
  const entries = [...(current?.entries ?? []), { id: uid('bowel'), time, note }]
  return { date, entries }
}

export function supplementMealGroup(item: SupplementItem): SupplementMealGroup {
  if (item.mealGroup) return item.mealGroup
  if (item.slot === 'morning' || item.slot === 'preworkout') return item.slot === 'preworkout' ? 'lunch' : 'breakfast'
  if (item.slot === 'evening' || item.slot === 'postworkout' || item.slot === 'bedtime' || item.slot === 'any') {
    return 'evening'
  }
  return 'breakfast'
}

export function visibleSupplements(items: SupplementItem[], kind: DayKind): SupplementItem[] {
  return items
    .filter((item) => item.enabled)
    .filter((item) => !item.trainingOnly || kind === 'training')
    .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id))
}

export function supplementsInGroup(items: SupplementItem[], group: SupplementMealGroup, kind: DayKind): SupplementItem[] {
  return visibleSupplements(items, kind).filter((item) => supplementMealGroup(item) === group)
}

export function dueMealReminders(input: {
  date: string
  today: string
  nowHm: string
  mealTimes: MealTimes
  mealLog: MealDayLog
}): { slot: Exclude<MealSlot, 'snack'>; time: string; label: string }[] {
  if (input.date !== input.today) return []
  const rows: { slot: Exclude<MealSlot, 'snack'>; time: string; checkedAt: string | null; label: string }[] = [
    { slot: 'breakfast', time: input.mealTimes.breakfast, checkedAt: input.mealLog.breakfast.checkedAt, label: '早餐' },
    { slot: 'lunch', time: input.mealTimes.lunch, checkedAt: input.mealLog.lunch.checkedAt, label: '午餐' },
    { slot: 'dinner', time: input.mealTimes.dinner, checkedAt: input.mealLog.dinner.checkedAt, label: '晚餐' },
  ]
  return rows
    .filter((row) => !row.checkedAt && compareHm(input.nowHm, row.time) >= 0)
    .map((row) => ({ slot: row.slot, time: row.time, label: row.label }))
}

function icsStamp(date: Date): string {
  const y = date.getUTCFullYear()
  const m = String(date.getUTCMonth() + 1).padStart(2, '0')
  const d = String(date.getUTCDate()).padStart(2, '0')
  const hh = String(date.getUTCHours()).padStart(2, '0')
  const mm = String(date.getUTCMinutes()).padStart(2, '0')
  const ss = String(date.getUTCSeconds()).padStart(2, '0')
  return `${y}${m}${d}T${hh}${mm}${ss}Z`
}

function localDateStamp(date: Date, hm: string): string {
  const [hh, mm] = hm.split(':')
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}${m}${d}T${hh}${mm}00`
}

export function buildMealReminderIcs(mealTimes: MealTimes, now = new Date()): string {
  const stamp = icsStamp(now)
  const events = [
    { uid: 'breakfast', time: mealTimes.breakfast, title: '早餐提醒', desc: '到点吃早餐并在日常页打卡' },
    { uid: 'lemon-am', time: mealTimes.lemonWaterAm, title: '第一杯柠檬水', desc: '喝第一杯柠檬水，并计入今日饮水' },
    { uid: 'lunch', time: mealTimes.lunch, title: '午餐提醒', desc: '到点吃午餐并在日常页打卡' },
    { uid: 'lemon-pm', time: mealTimes.lemonWaterPm, title: '第二杯柠檬水', desc: '喝第二杯柠檬水，并计入今日饮水' },
    { uid: 'workout', time: mealTimes.workout, title: '力量训练提醒', desc: '训练日进行力量训练，约 60–75 分钟' },
    { uid: 'dinner', time: mealTimes.dinner, title: '晚餐提醒', desc: `到点吃晚餐，建议 ${mealTimes.dinnerFinishBy} 前吃完` },
    { uid: 'sleep', time: mealTimes.sleepPrep, title: '准备睡觉', desc: '开始准备睡觉，并在日常页打卡入睡准备时间' },
  ]
  const body = events
    .map(
      (event) => `BEGIN:VEVENT
UID:${event.uid}-meal@gym-tracker
DTSTAMP:${stamp}
DTSTART:${localDateStamp(now, event.time)}
RRULE:FREQ=DAILY
SUMMARY:${event.title}
DESCRIPTION:${event.desc}
BEGIN:VALARM
ACTION:DISPLAY
DESCRIPTION:${event.title}
TRIGGER:PT0M
END:VALARM
END:VEVENT`,
    )
    .join('\n')
  return `BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//gym-tracker//meal-reminders//CN
CALSCALE:GREGORIAN
METHOD:PUBLISH
${body}
END:VCALENDAR
`
}

export function downloadMealReminderIcs(mealTimes: MealTimes): void {
  const blob = new Blob([buildMealReminderIcs(mealTimes)], { type: 'text/calendar;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = 'meal-reminders.ics'
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}

export interface ChecklistProgress {
  done: number
  total: number
  ratio: number
}

export function checklistProgress(input: {
  mealLog: MealDayLog
  water: WaterLog | undefined
  waterTargetMl: number
  bowel: BowelLog | undefined
  supplements: SupplementItem[]
  checkedIds: string[]
  kind: DayKind
  schedule?: ScheduleLog
}): ChecklistProgress {
  const groups: SupplementMealGroup[] = ['breakfast', 'lunch', 'evening']
  const flags = [
    Boolean(input.mealLog.breakfast.checkedAt),
    Boolean(input.mealLog.lunch.checkedAt),
    Boolean(input.mealLog.dinner.checkedAt),
    (input.water?.ml ?? 0) >= input.waterTargetMl,
    (input.bowel?.entries.length ?? 0) > 0,
    Boolean(input.schedule?.lemonWaterAm),
    Boolean(input.schedule?.lemonWaterPm),
    Boolean(input.schedule?.sleepPrep),
    ...groups.map((group) => {
      const items = supplementsInGroup(input.supplements, group, input.kind)
      return items.length === 0 || items.every((item) => input.checkedIds.includes(item.id))
    }),
  ]
  const done = flags.filter(Boolean).length
  const total = flags.length
  return { done, total, ratio: total === 0 ? 0 : done / total }
}

export function hasChecklistActivity(daily: DailyState, date: string): boolean {
  const meal = findMealDayLog(daily.mealDayLogs, date)
  if (meal && (meal.breakfast.checkedAt || meal.lunch.checkedAt || meal.dinner.checkedAt || meal.snacks.some((item) => item.checkedAt))) {
    return true
  }
  if ((findWaterLog(daily.waterLogs, date)?.ml ?? 0) > 0) return true
  if ((findBowelLog(daily.bowelLogs, date)?.entries.length ?? 0) > 0) return true
  const schedule = findScheduleLog(daily.scheduleLogs, date)
  if (schedule && (schedule.lemonWaterAm || schedule.lemonWaterPm || schedule.sleepPrep)) return true
  return false
}

export function addCatalogFoodToMeal(item: FoodPreset, grams = item.defaultGrams): MealPlanItem {
  const entry = createFoodEntry(item, grams)
  return {
    id: uid('meal'),
    presetId: entry.presetId,
    name: entry.name,
    grams: entry.grams,
    kcalPer100g: entry.kcalPer100g,
    proteinPer100g: entry.proteinPer100g,
    carbsPer100g: entry.carbsPer100g,
    fatPer100g: entry.fatPer100g,
  }
}
