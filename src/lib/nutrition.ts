import type {
  ActivityLevel,
  BodyMeasurement,
  CardioActivity,
  DailyState,
  DayKind,
  EnergyOverride,
  FoodEntry,
  FoodLog,
  FoodPreset,
  GoalMode,
  HealthLog,
  MealSlot,
  MealTimes,
  NutritionSettings,
  NutritionSex,
  SupplementCategory,
  SupplementItem,
  SupplementLog,
  SupplementMealGroup,
  SupplementSlot,
  Workout,
} from '../types'
import { isIsoDate, uid } from './ids'
import { isCardioWorkout } from './workoutKind'

const DEFAULT_MEAL_TIMES: MealTimes = {
  breakfast: '10:00',
  lunch: '14:00',
  dinner: '17:30',
  dinnerFinishBy: '18:00',
  lemonWaterAm: '11:00',
  lemonWaterPm: '15:00',
  workout: '15:30',
  sleepPrep: '22:30',
}

const V18_MEAL_TIMES = {
  breakfast: '10:00',
  lunch: '13:00',
  dinner: '17:00',
  dinnerFinishBy: '18:00',
}
const DEFAULT_WATER_TARGET_ML = 3000

export const ACTIVITY_LEVELS: ActivityLevel[] = ['sedentary', 'light', 'moderate', 'active', 'very_active']
export const GOAL_MODES: GoalMode[] = ['cut', 'maintain', 'bulk']
export const SUPPLEMENT_SLOTS: SupplementSlot[] = [
  'morning',
  'preworkout',
  'postworkout',
  'evening',
  'bedtime',
  'any',
]
export const SUPPLEMENT_CATEGORIES: SupplementCategory[] = ['supplement', 'medication']

export const ACTIVITY_LABELS: Record<ActivityLevel, string> = {
  sedentary: '久坐',
  light: '轻度活动',
  moderate: '中度活动',
  active: '高度活动',
  very_active: '非常活跃',
}

export const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
}

export const GOAL_LABELS: Record<GoalMode, string> = {
  cut: '减脂',
  maintain: '维持',
  bulk: '增肌',
}

export const SEX_LABELS: Record<NutritionSex, string> = {
  male: '男',
  female: '女',
}

export const SLOT_LABELS: Record<SupplementSlot, string> = {
  morning: '上午',
  preworkout: '训练前',
  postworkout: '训练后',
  evening: '晚间',
  bedtime: '睡前',
  any: '随时',
}

export const CATEGORY_LABELS: Record<SupplementCategory, string> = {
  supplement: '补剂',
  medication: '药品',
}

export const DEFAULT_GOAL_DELTA: Record<GoalMode, number> = {
  cut: 400,
  maintain: 0,
  bulk: 250,
}

export const DEFAULT_PROTEIN_G_PER_KG: Record<GoalMode, number> = {
  cut: 2,
  maintain: 1.6,
  bulk: 1.8,
}

const CARDIO_MET: Record<CardioActivity, number> = {
  treadmill: 8,
  incline_walk: 6,
  bike: 7,
  elliptical: 6,
  rower: 7,
  stair: 8.8,
  other: 6,
}

export interface MacroTotals {
  kcal: number
  protein: number
  carbs: number
  fat: number
}

export type BurnSource = 'manual' | 'recorded' | 'health' | 'estimate' | 'mixed' | 'none'

export interface ExerciseBurnResult {
  kcal: number
  source: BurnSource
  estimated: boolean
  label: string
}

export interface EnergyBalance {
  intakeKcal: number
  macros: MacroTotals
  baseKcal: number | null
  baseSource: 'override' | 'mifflin' | 'missing'
  exercise: ExerciseBurnResult
  expenditureKcal: number | null
  /** Positive = deficit (burned more than eaten). Negative = surplus. */
  deficitKcal: number | null
}

export type GuidanceStatus = 'incomplete' | 'on_track' | 'too_large' | 'over_target'

export interface NutritionGuidance {
  status: GuidanceStatus
  badge: string
  title: string
  advice: string
  proteinHint: string | null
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

function asPositive(value: unknown): number | null {
  const n = asOptionalNumber(value)
  return n !== null && n > 0 ? n : null
}

function asNonNegative(value: unknown): number | null {
  const n = asOptionalNumber(value)
  return n !== null && n >= 0 ? n : null
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback
}

export function round1(value: number): number {
  return Math.round(value * 10) / 10
}

export function round0(value: number): number {
  return Math.round(value)
}

export function defaultFoodPresets(): FoodPreset[] {
  return [
    preset('food-oats', '燕麦(干)', 50, 389, 16.9, 66.3, 6.9, 0),
    preset('food-skim-milk', '脱脂奶', 400, 34, 3.4, 5, 0.1, 1),
    preset('food-egg', '鸡蛋', 100, 144, 13.3, 0.7, 9.5, 2),
    preset('food-almond', '扁桃仁', 10, 579, 21.2, 21.6, 49.9, 3),
    preset('food-black-coffee', '纯黑咖啡', 240, 2, 0.1, 0, 0, 4),
    preset('food-chicken', '鸡胸肉(生重)', 150, 120, 22.5, 0, 2.6, 5),
    preset('food-sweet-potato', '红薯(生重)', 300, 86, 1.6, 20.1, 0.1, 6),
    preset('food-mantou', '馒头', 60, 223, 7, 47, 1.1, 7),
    preset('food-veg', '蔬菜', 300, 25, 1.8, 4, 0.3, 8),
    preset('food-olive-oil', '橄榄油', 10, 884, 0, 0, 100, 9),
    preset('food-tilapia', '罗非鱼柳(生重)', 150, 96, 20.1, 0, 1.7, 10),
    preset('food-firm-tofu', '老豆腐', 100, 98, 12.2, 3.3, 4.8, 11),
    preset('food-taro', '芋头(生重)', 150, 112, 1.5, 26.5, 0.2, 12),
    preset('food-avocado', '牛油果', 45, 160, 2, 8.5, 14.7, 13),
    preset('food-beef', '瘦牛肉', 120, 176, 26, 0, 7.5, 14),
    preset('food-shrimp', '虾仁', 150, 99, 24, 0.2, 0.3, 15),
    preset('food-salmon', '三文鱼', 120, 208, 20, 0, 13, 16),
    preset('food-basa', '巴沙鱼', 150, 90, 18, 0, 2, 17),
    preset('food-soft-tofu', '嫩豆腐', 150, 57, 6.6, 2.4, 2.7, 18),
    preset('food-rice', '熟米饭', 150, 116, 2.6, 25.9, 0.3, 19),
    preset('food-yam', '山药', 150, 57, 1.9, 12.4, 0.2, 20),
    preset('food-wheat-bread', '全麦面包', 60, 246, 9, 46, 3.4, 21),
    preset('food-millet', '小米粥', 250, 46, 1.4, 8.4, 0.7, 22),
    preset('food-whey', '乳清蛋白粉', 30, 400, 80, 8, 6, 23),
    preset('food-yogurt', '无糖酸奶', 150, 59, 10, 3.6, 0.4, 24),
    preset('food-prunes', '西梅干', 30, 240, 2.2, 64, 0.4, 25),
    preset('food-broccoli', '西兰花', 300, 34, 2.8, 6.6, 0.4, 26),
    preset('food-greens', '绿叶菜', 300, 23, 2.9, 3.6, 0.4, 27),
    preset('food-milk', '牛奶', 250, 54, 3.3, 5, 3.2, 28),
    preset('food-nuts', '坚果', 20, 607, 20, 21, 54, 29),
    preset('food-whole-egg', '全蛋', 100, 143, 12.6, 0.7, 9.5, 30),
    preset('food-badam', '巴旦木', 10, 579, 21.2, 21.6, 49.9, 31),
    preset('food-pumpkin-seed', '南瓜籽', 10, 559, 30.2, 10.7, 49.1, 32),
    preset('food-potato', '土豆', 100, 77, 2.0, 17.5, 0.1, 33),
    preset('food-fish-fillet', '鱼柳', 200, 96, 20.1, 0, 1.7, 34),
    preset('food-tofu', '豆腐', 200, 76, 8.1, 1.9, 4.8, 35),
  ]
}

export function mergeFoodCatalog(existing: FoodPreset[]): FoodPreset[] {
  const defaults = defaultFoodPresets()
  const seen = new Set(existing.map((item) => item.id))
  const names = new Set(existing.map((item) => item.name))
  const extras = defaults.filter((item) => !seen.has(item.id) && !names.has(item.name))
  return [...existing, ...extras].map((item, index) => ({ ...item, order: index }))
}

function preset(
  id: string,
  name: string,
  defaultGrams: number,
  kcalPer100g: number,
  proteinPer100g: number,
  carbsPer100g: number,
  fatPer100g: number,
  order: number,
): FoodPreset {
  return { id, name, defaultGrams, kcalPer100g, proteinPer100g, carbsPer100g, fatPer100g, order }
}

const V17_SUPPLEMENT_IDS = ['supp-whey', 'supp-creatine', 'supp-fish-oil', 'supp-d3', 'supp-magnesium', 'supp-zinc']
const V18_SUPPLEMENT_IDS = [
  'supp-fish-oil',
  'supp-coq10',
  'supp-b-complex',
  'supp-vit-c',
  'supp-curcumin',
  'supp-creatine',
  'supp-cal-mag-d3',
]

export function defaultSupplementItems(): SupplementItem[] {
  return [
    supp('supp-fish-oil', '鱼油', 'supplement', '1粒', 'morning', 'breakfast', false, '', 0),
    supp('supp-coq10', '辅酶Q10', 'supplement', '150mg', 'morning', 'breakfast', false, '', 1),
    supp('supp-ala', 'α-硫辛酸', 'supplement', '1粒', 'morning', 'breakfast', false, '', 2),
    supp('supp-curcumin', '姜黄素', 'supplement', '2粒', 'preworkout', 'lunch', false, '', 3),
    supp('supp-creatine', '肌酸', 'supplement', '3g', 'preworkout', 'lunch', true, '仅训练日', 4),
    supp('supp-b-complex', '维生素B', 'supplement', '1粒', 'preworkout', 'lunch', false, '', 5),
    supp('supp-vit-c', '维生素C', 'supplement', '0.1g', 'preworkout', 'lunch', false, '', 6),
    supp('supp-cal-mag-d3', '钙镁D3片', 'supplement', '2粒', 'evening', 'evening', false, '', 7),
  ]
}

function supp(
  id: string,
  name: string,
  category: SupplementCategory,
  dose: string,
  slot: SupplementSlot,
  mealGroup: SupplementMealGroup,
  trainingOnly: boolean,
  note: string,
  order: number,
): SupplementItem {
  return { id, name, category, dose, slot, note, enabled: true, order, mealGroup, trainingOnly }
}

export function isLegacyDefaultSupplements(items: SupplementItem[]): boolean {
  const ids = new Set(items.map((item) => item.id))
  if (items.length === V17_SUPPLEMENT_IDS.length && V17_SUPPLEMENT_IDS.every((id) => ids.has(id))) return true
  if (items.length === V18_SUPPLEMENT_IDS.length && V18_SUPPLEMENT_IDS.every((id) => ids.has(id))) return true
  return false
}

export function defaultNutritionSettings(): NutritionSettings {
  return {
    weightKg: null,
    heightCm: null,
    age: null,
    sex: null,
    activityLevel: 'light',
    baseExpenditureOverride: null,
    goalMode: 'maintain',
    targetDeltaKcal: DEFAULT_GOAL_DELTA.maintain,
    proteinGPerKg: DEFAULT_PROTEIN_G_PER_KG.maintain,
    proteinTargetGrams: null,
    waterTargetMl: DEFAULT_WATER_TARGET_ML,
    mealTimes: { ...DEFAULT_MEAL_TIMES },
    weightUpdatedAt: null,
    settingsSaved: false,
    restingHr: null,
    maxHr: null,
  }
}

export function defaultNutritionState(): Pick<
  DailyState,
  'foodPresets' | 'foodLogs' | 'supplementItems' | 'supplementLogs' | 'nutrition' | 'energyOverrides'
> {
  return {
    foodPresets: defaultFoodPresets(),
    foodLogs: [],
    supplementItems: defaultSupplementItems(),
    supplementLogs: [],
    nutrition: defaultNutritionSettings(),
    energyOverrides: [],
  }
}

export function parseFoodPreset(raw: unknown, index: number): FoodPreset | null {
  if (!raw || typeof raw !== 'object') return null
  const item = raw as Record<string, unknown>
  const name = asString(item.name).trim()
  if (!name) return null
  const defaultGrams = asPositive(item.defaultGrams) ?? 100
  return {
    id: asString(item.id).trim() || `food-${index + 1}`,
    name,
    defaultGrams,
    kcalPer100g: Math.max(0, asNumber(item.kcalPer100g, 0)),
    proteinPer100g: Math.max(0, asNumber(item.proteinPer100g, 0)),
    carbsPer100g: Math.max(0, asNumber(item.carbsPer100g, 0)),
    fatPer100g: Math.max(0, asNumber(item.fatPer100g, 0)),
    order: Number.isFinite(Number(item.order)) ? Number(item.order) : index,
  }
}

export function parseFoodPresets(raw: unknown): FoodPreset[] {
  if (!Array.isArray(raw)) return defaultFoodPresets()
  return raw
    .map((item, index) => parseFoodPreset(item, index))
    .filter((item): item is FoodPreset => item !== null)
    .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id))
    .map((item, index) => ({ ...item, order: index }))
}

export function parseFoodEntry(raw: unknown, index: number): FoodEntry | null {
  if (!raw || typeof raw !== 'object') return null
  const item = raw as Record<string, unknown>
  const name = asString(item.name).trim()
  const grams = asPositive(item.grams)
  if (!name || grams === null) return null
  const presetId = asString(item.presetId).trim()
  const mealSlot = asMealSlot(item.mealSlot)
  return {
    id: asString(item.id).trim() || `entry-${index + 1}`,
    presetId: presetId || null,
    name,
    grams,
    kcalPer100g: Math.max(0, asNumber(item.kcalPer100g, 0)),
    proteinPer100g: Math.max(0, asNumber(item.proteinPer100g, 0)),
    carbsPer100g: Math.max(0, asNumber(item.carbsPer100g, 0)),
    fatPer100g: Math.max(0, asNumber(item.fatPer100g, 0)),
    ...(mealSlot ? { mealSlot } : {}),
  }
}

function asMealSlot(value: unknown): MealSlot | null {
  return value === 'breakfast' || value === 'lunch' || value === 'dinner' || value === 'snack' ? value : null
}

export function parseFoodLog(raw: unknown): FoodLog | null {
  if (!raw || typeof raw !== 'object') return null
  const item = raw as Record<string, unknown>
  const date = asString(item.date).trim()
  if (!isIsoDate(date)) return null
  const entries = Array.isArray(item.entries)
    ? item.entries
        .map((entry, index) => parseFoodEntry(entry, index))
        .filter((entry): entry is FoodEntry => entry !== null)
    : []
  return { date, entries }
}

export function parseFoodLogs(raw: unknown): FoodLog[] {
  if (!Array.isArray(raw)) return []
  const map = new Map<string, FoodLog>()
  for (const item of raw) {
    const log = parseFoodLog(item)
    if (log) map.set(log.date, log)
  }
  return [...map.values()].sort((a, b) => a.date.localeCompare(b.date))
}

function asCategory(value: unknown): SupplementCategory {
  return value === 'medication' ? 'medication' : 'supplement'
}

function asSlot(value: unknown): SupplementSlot {
  return SUPPLEMENT_SLOTS.includes(value as SupplementSlot) ? (value as SupplementSlot) : 'any'
}

function asMealGroup(value: unknown): SupplementMealGroup | undefined {
  return value === 'breakfast' || value === 'lunch' || value === 'evening' ? value : undefined
}

export function parseSupplementItem(raw: unknown, index: number): SupplementItem | null {
  if (!raw || typeof raw !== 'object') return null
  const item = raw as Record<string, unknown>
  const name = asString(item.name).trim()
  if (!name) return null
  return {
    id: asString(item.id).trim() || `supp-${index + 1}`,
    name,
    category: asCategory(item.category),
    dose: asString(item.dose).trim(),
    slot: asSlot(item.slot),
    note: asString(item.note),
    enabled: item.enabled !== false,
    order: Number.isFinite(Number(item.order)) ? Number(item.order) : index,
    trainingOnly: item.trainingOnly === true,
    mealGroup: asMealGroup(item.mealGroup),
  }
}

export function parseSupplementItems(raw: unknown): SupplementItem[] {
  if (!Array.isArray(raw)) return defaultSupplementItems()
  const parsed = raw
    .map((item, index) => parseSupplementItem(item, index))
    .filter((item): item is SupplementItem => item !== null)
    .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id))
    .map((item, index) => ({ ...item, order: index }))
  return isLegacyDefaultSupplements(parsed) ? defaultSupplementItems() : parsed
}

export function parseSupplementLog(raw: unknown): SupplementLog | null {
  if (!raw || typeof raw !== 'object') return null
  const item = raw as Record<string, unknown>
  const date = asString(item.date).trim()
  if (!isIsoDate(date)) return null
  const checkedIds = Array.isArray(item.checkedIds)
    ? item.checkedIds.filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
    : []
  const checkedAtRaw = item.checkedAt && typeof item.checkedAt === 'object' ? (item.checkedAt as Record<string, unknown>) : {}
  const checkedAt: Record<string, string> = {}
  for (const [id, time] of Object.entries(checkedAtRaw)) {
    if (typeof time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(time)) checkedAt[id] = time
  }
  return {
    date,
    checkedIds: [...new Set(checkedIds)],
    ...(Object.keys(checkedAt).length > 0 ? { checkedAt } : {}),
  }
}

export function parseSupplementLogs(raw: unknown): SupplementLog[] {
  if (!Array.isArray(raw)) return []
  const map = new Map<string, SupplementLog>()
  for (const item of raw) {
    const log = parseSupplementLog(item)
    if (log) map.set(log.date, log)
  }
  return [...map.values()].sort((a, b) => a.date.localeCompare(b.date))
}

function asActivity(value: unknown): ActivityLevel {
  return ACTIVITY_LEVELS.includes(value as ActivityLevel) ? (value as ActivityLevel) : 'light'
}

function asGoal(value: unknown): GoalMode {
  return GOAL_MODES.includes(value as GoalMode) ? (value as GoalMode) : 'maintain'
}

function asSex(value: unknown): NutritionSex | null {
  return value === 'male' || value === 'female' ? value : null
}

export function parseNutritionSettings(raw: unknown): NutritionSettings {
  const fallback = defaultNutritionSettings()
  if (!raw || typeof raw !== 'object') return fallback
  const item = raw as Record<string, unknown>
  const goalMode = asGoal(item.goalMode)
  const targetDelta = asNonNegative(item.targetDeltaKcal)
  const proteinGPerKg = asPositive(item.proteinGPerKg)
  return {
    weightKg: asPositive(item.weightKg),
    heightCm: asPositive(item.heightCm),
    age: asPositive(item.age),
    sex: asSex(item.sex),
    activityLevel: asActivity(item.activityLevel),
    baseExpenditureOverride: asPositive(item.baseExpenditureOverride),
    goalMode,
    targetDeltaKcal: targetDelta ?? DEFAULT_GOAL_DELTA[goalMode],
    proteinGPerKg: proteinGPerKg ?? fallback.proteinGPerKg,
    proteinTargetGrams: asPositive(item.proteinTargetGrams),
    waterTargetMl: asPositive(item.waterTargetMl) ?? DEFAULT_WATER_TARGET_ML,
    mealTimes: parseMealTimesSafe(item.mealTimes),
    weightUpdatedAt: isIsoDate(asString(item.weightUpdatedAt)) ? asString(item.weightUpdatedAt) : null,
    settingsSaved: item.settingsSaved === true || Boolean(asPositive(item.heightCm) && asPositive(item.age) && asSex(item.sex)),
    restingHr: asPositive(item.restingHr),
    maxHr: asPositive(item.maxHr),
  }
}

function parseMealTimesSafe(raw: unknown): MealTimes {
  const fallback = { ...DEFAULT_MEAL_TIMES }
  if (!raw || typeof raw !== 'object') return fallback
  const item = raw as Record<string, unknown>
  const hm = (value: unknown, next: string) =>
    typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value) ? value : next
  const parsed: MealTimes = {
    breakfast: hm(item.breakfast, fallback.breakfast),
    lunch: hm(item.lunch, fallback.lunch),
    dinner: hm(item.dinner, fallback.dinner),
    dinnerFinishBy: hm(item.dinnerFinishBy, fallback.dinnerFinishBy),
    lemonWaterAm: hm(item.lemonWaterAm, fallback.lemonWaterAm),
    lemonWaterPm: hm(item.lemonWaterPm, fallback.lemonWaterPm),
    workout: hm(item.workout, fallback.workout),
    sleepPrep: hm(item.sleepPrep, fallback.sleepPrep),
  }
  if (
    parsed.breakfast === V18_MEAL_TIMES.breakfast &&
    parsed.lunch === V18_MEAL_TIMES.lunch &&
    parsed.dinner === V18_MEAL_TIMES.dinner &&
    parsed.dinnerFinishBy === V18_MEAL_TIMES.dinnerFinishBy
  ) {
    return { ...fallback }
  }
  return parsed
}

export function parseEnergyOverride(raw: unknown): EnergyOverride | null {
  if (!raw || typeof raw !== 'object') return null
  const item = raw as Record<string, unknown>
  const date = asString(item.date).trim()
  if (!isIsoDate(date)) return null
  return { date, exerciseBurnKcal: asNonNegative(item.exerciseBurnKcal) }
}

export function parseEnergyOverrides(raw: unknown): EnergyOverride[] {
  if (!Array.isArray(raw)) return []
  const map = new Map<string, EnergyOverride>()
  for (const item of raw) {
    const log = parseEnergyOverride(item)
    if (log) map.set(log.date, log)
  }
  return [...map.values()].sort((a, b) => a.date.localeCompare(b.date))
}

export function parseNutritionState(
  raw: Record<string, unknown>,
  seedMissing = true,
): Pick<
  DailyState,
  'foodPresets' | 'foodLogs' | 'supplementItems' | 'supplementLogs' | 'nutrition' | 'energyOverrides'
> {
  return {
    foodPresets: Array.isArray(raw.foodPresets)
      ? seedMissing
        ? mergeFoodCatalog(parseFoodPresets(raw.foodPresets))
        : parseFoodPresets(raw.foodPresets)
      : seedMissing
        ? defaultFoodPresets()
        : [],
    foodLogs: parseFoodLogs(raw.foodLogs),
    supplementItems: Array.isArray(raw.supplementItems)
      ? parseSupplementItems(raw.supplementItems)
      : seedMissing
        ? defaultSupplementItems()
        : [],
    supplementLogs: parseSupplementLogs(raw.supplementLogs),
    nutrition: parseNutritionSettings(raw.nutrition),
    energyOverrides: parseEnergyOverrides(raw.energyOverrides),
  }
}

export function hasNutritionPayload(raw: Record<string, unknown>): boolean {
  return (
    raw.foodPresets !== undefined ||
    raw.foodLogs !== undefined ||
    raw.supplementItems !== undefined ||
    raw.supplementLogs !== undefined ||
    raw.nutrition !== undefined ||
    raw.energyOverrides !== undefined
  )
}

export function portionMacros(entry: Pick<FoodEntry, 'grams' | 'kcalPer100g' | 'proteinPer100g' | 'carbsPer100g' | 'fatPer100g'>): MacroTotals {
  const factor = Math.max(0, entry.grams) / 100
  return {
    kcal: round1(entry.kcalPer100g * factor),
    protein: round1(entry.proteinPer100g * factor),
    carbs: round1(entry.carbsPer100g * factor),
    fat: round1(entry.fatPer100g * factor),
  }
}

export function sumMacros(entries: FoodEntry[]): MacroTotals {
  return entries.reduce<MacroTotals>(
    (sum, entry) => {
      const part = portionMacros(entry)
      return {
        kcal: round1(sum.kcal + part.kcal),
        protein: round1(sum.protein + part.protein),
        carbs: round1(sum.carbs + part.carbs),
        fat: round1(sum.fat + part.fat),
      }
    },
    { kcal: 0, protein: 0, carbs: 0, fat: 0 },
  )
}

export function findFoodLog(logs: FoodLog[], date: string): FoodLog | undefined {
  return logs.find((log) => log.date === date)
}

export function upsertFoodLog(logs: FoodLog[], next: FoodLog): FoodLog[] {
  const others = logs.filter((log) => log.date !== next.date)
  if (next.entries.length === 0) return others.sort((a, b) => a.date.localeCompare(b.date))
  return [...others, next].sort((a, b) => a.date.localeCompare(b.date))
}

export function findSupplementLog(logs: SupplementLog[], date: string): SupplementLog | undefined {
  return logs.find((log) => log.date === date)
}

export function upsertSupplementLog(logs: SupplementLog[], next: SupplementLog): SupplementLog[] {
  const others = logs.filter((log) => log.date !== next.date)
  return [...others, next].sort((a, b) => a.date.localeCompare(b.date))
}

export function findEnergyOverride(logs: EnergyOverride[], date: string): EnergyOverride | undefined {
  return logs.find((log) => log.date === date)
}

export function upsertEnergyOverride(logs: EnergyOverride[], next: EnergyOverride): EnergyOverride[] {
  const others = logs.filter((log) => log.date !== next.date)
  if (next.exerciseBurnKcal === null) return others.sort((a, b) => a.date.localeCompare(b.date))
  return [...others, next].sort((a, b) => a.date.localeCompare(b.date))
}

export function createFoodPreset(input: Omit<FoodPreset, 'id' | 'order'> & { order: number }): FoodPreset {
  return {
    id: uid('food'),
    name: input.name.trim(),
    defaultGrams: input.defaultGrams,
    kcalPer100g: input.kcalPer100g,
    proteinPer100g: input.proteinPer100g,
    carbsPer100g: input.carbsPer100g,
    fatPer100g: input.fatPer100g,
    order: input.order,
  }
}

export function createFoodEntry(presetItem: FoodPreset, grams = presetItem.defaultGrams): FoodEntry {
  return {
    id: uid('entry'),
    presetId: presetItem.id,
    name: presetItem.name,
    grams,
    kcalPer100g: presetItem.kcalPer100g,
    proteinPer100g: presetItem.proteinPer100g,
    carbsPer100g: presetItem.carbsPer100g,
    fatPer100g: presetItem.fatPer100g,
  }
}

export function createCustomFoodEntry(input: Omit<FoodEntry, 'id' | 'presetId'>): FoodEntry {
  return {
    id: uid('entry'),
    presetId: null,
    name: input.name.trim(),
    grams: input.grams,
    kcalPer100g: input.kcalPer100g,
    proteinPer100g: input.proteinPer100g,
    carbsPer100g: input.carbsPer100g,
    fatPer100g: input.fatPer100g,
  }
}

export function createSupplementItem(
  input: Omit<SupplementItem, 'id' | 'enabled' | 'order'> & { order: number },
): SupplementItem {
  return {
    id: uid('supp'),
    name: input.name.trim(),
    category: input.category,
    dose: input.dose.trim(),
    slot: input.slot,
    note: input.note.trim(),
    enabled: true,
    order: input.order,
    trainingOnly: input.trainingOnly,
    mealGroup: input.mealGroup,
  }
}

export function enabledSupplements(items: SupplementItem[]): SupplementItem[] {
  return items
    .filter((item) => item.enabled)
    .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id))
}

export function mifflinStJeorBmr(input: {
  weightKg: number
  heightCm: number
  age: number
  sex: NutritionSex
}): number {
  const base = 10 * input.weightKg + 6.25 * input.heightCm - 5 * input.age
  return round0(input.sex === 'male' ? base + 5 : base - 161)
}

export function tdeeFromBmr(bmr: number, activityLevel: ActivityLevel): number {
  return round0(bmr * ACTIVITY_MULTIPLIERS[activityLevel])
}

export type WeightSource = 'health' | 'measurement' | 'settings' | 'none'

export interface ResolvedWeight {
  kg: number | null
  source: WeightSource
  date: string | null
  synced: boolean
}

export function resolveDynamicWeight(
  settings: NutritionSettings,
  measurements: BodyMeasurement[],
  healthLogs: HealthLog[],
  date: string,
): ResolvedWeight {
  const candidates: { kg: number; source: WeightSource; date: string; rank: number }[] = []
  const health = [...healthLogs]
    .filter((log) => log.morningWeightKg && log.morningWeightKg > 0 && log.date <= date)
    .sort((a, b) => a.date.localeCompare(b.date))
    .at(-1)
  if (health?.morningWeightKg) {
    candidates.push({ kg: health.morningWeightKg, source: 'health', date: health.date, rank: 3 })
  }
  const measurement = [...measurements]
    .filter((item) => item.weightKg > 0 && item.date <= date)
    .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))
    .at(-1)
  if (measurement) {
    candidates.push({ kg: measurement.weightKg, source: 'measurement', date: measurement.date, rank: 2 })
  }
  if (settings.weightKg) {
    candidates.push({
      kg: settings.weightKg,
      source: 'settings',
      date: settings.weightUpdatedAt ?? '0000-00-00',
      rank: 1,
    })
  }
  candidates.sort((a, b) => a.date.localeCompare(b.date) || a.rank - b.rank)
  const latest = candidates.at(-1)
  if (!latest) return { kg: null, source: 'none', date: null, synced: false }
  return {
    kg: latest.kg,
    source: latest.source,
    date: latest.date === '0000-00-00' ? null : latest.date,
    synced: latest.source !== 'settings',
  }
}

export function resolveBodyWeightKg(
  settings: NutritionSettings,
  measurements: BodyMeasurement[],
  healthLogs: HealthLog[],
  date: string,
): number | null {
  return resolveDynamicWeight(settings, measurements, healthLogs, date).kg
}

export function resolveBaseExpenditure(
  settings: NutritionSettings,
  weightKg: number | null,
): { kcal: number | null; source: EnergyBalance['baseSource'] } {
  if (settings.baseExpenditureOverride) {
    return { kcal: round0(settings.baseExpenditureOverride), source: 'override' }
  }
  if (weightKg && settings.heightCm && settings.age && settings.sex) {
    const bmr = mifflinStJeorBmr({
      weightKg,
      heightCm: settings.heightCm,
      age: settings.age,
      sex: settings.sex,
    })
    return { kcal: tdeeFromBmr(bmr, settings.activityLevel), source: 'mifflin' }
  }
  return { kcal: null, source: 'missing' }
}

function completedSetCount(workout: Workout): number {
  return workout.exercises.reduce(
    (sum, exercise) => sum + exercise.sets.filter((set) => set.completed).length,
    0,
  )
}

export function recordedWorkoutKcal(workout: Workout): number | null {
  const cardio = workout.cardio?.activeKcal
  if (cardio != null && cardio >= 0) return cardio
  const watch = workout.watch?.activeKcal
  if (watch != null && watch >= 0) return watch
  return null
}

export function estimateWorkoutKcal(workout: Workout, weightKg: number | null): number {
  const duration =
    (isCardioWorkout(workout) ? workout.cardio?.durationMinutes : null) ??
    workout.watch?.durationMinutes ??
    workout.durationMinutes ??
    0
  const kg = weightKg && weightKg > 0 ? weightKg : 70
  if (isCardioWorkout(workout)) {
    const met = CARDIO_MET[workout.cardio?.activity ?? 'other']
    const minutes = duration > 0 ? duration : 20
    return round0((met * 3.5 * kg * minutes) / 200)
  }
  if (duration > 0) return round0(duration * kg * 0.08)
  const sets = completedSetCount(workout)
  return sets > 0 ? round0(sets * 8) : 0
}

export function workoutBurnForDate(
  workouts: Workout[],
  date: string,
  weightKg: number | null,
): { recorded: number; estimated: number; usedEstimate: boolean; count: number } {
  const day = workouts.filter((workout) => workout.date === date)
  let recorded = 0
  let estimated = 0
  let usedEstimate = false
  for (const workout of day) {
    const exact = recordedWorkoutKcal(workout)
    if (exact !== null) recorded += exact
    else {
      estimated += estimateWorkoutKcal(workout, weightKg)
      usedEstimate = true
    }
  }
  return { recorded: round0(recorded), estimated: round0(estimated), usedEstimate, count: day.length }
}

export function resolveExerciseBurn(input: {
  date: string
  workouts: Workout[]
  healthLogs: HealthLog[]
  overrideKcal: number | null
  weightKg: number | null
}): ExerciseBurnResult {
  if (input.overrideKcal !== null && input.overrideKcal >= 0) {
    return {
      kcal: round0(input.overrideKcal),
      source: 'manual',
      estimated: false,
      label: '手动填写的今日运动消耗',
    }
  }

  const workout = workoutBurnForDate(input.workouts, input.date, input.weightKg)
  const workoutTotal = workout.recorded + workout.estimated
  const health = input.healthLogs.find((log) => log.date === input.date)?.activeKcal ?? null

  if (health !== null && health > workoutTotal) {
    return {
      kcal: round0(health),
      source: 'health',
      estimated: false,
      label: '来自已同步的健康活动消耗',
    }
  }

  if (workout.count === 0 && (health === null || health === 0)) {
    return { kcal: 0, source: 'none', estimated: false, label: '今日暂无训练记录' }
  }

  if (workout.usedEstimate && workout.recorded > 0) {
    return {
      kcal: round0(workoutTotal),
      source: 'mixed',
      estimated: true,
      label: '部分训练按记录热量，其余为估算',
    }
  }

  if (workout.usedEstimate) {
    return {
      kcal: round0(workoutTotal),
      source: 'estimate',
      estimated: true,
      label: '训练未记录热量，当前为估算值',
    }
  }

  if (workout.recorded > 0) {
    return {
      kcal: round0(workout.recorded),
      source: 'recorded',
      estimated: false,
      label: '来自训练记录中的热量',
    }
  }

  if (health !== null) {
    return {
      kcal: round0(health),
      source: 'health',
      estimated: false,
      label: '来自已同步的健康活动消耗',
    }
  }

  return { kcal: 0, source: 'none', estimated: false, label: '今日暂无训练记录' }
}

export function buildEnergyBalance(input: {
  date: string
  foodLogs: FoodLog[]
  settings: NutritionSettings
  measurements: BodyMeasurement[]
  healthLogs: HealthLog[]
  workouts: Workout[]
  energyOverrides: EnergyOverride[]
}): EnergyBalance {
  const entries = findFoodLog(input.foodLogs, input.date)?.entries ?? []
  const macros = sumMacros(entries)
  const weightKg = resolveBodyWeightKg(input.settings, input.measurements, input.healthLogs, input.date)
  const base = resolveBaseExpenditure(input.settings, weightKg)
  const override = findEnergyOverride(input.energyOverrides, input.date)?.exerciseBurnKcal ?? null
  const exercise = resolveExerciseBurn({
    date: input.date,
    workouts: input.workouts,
    healthLogs: input.healthLogs,
    overrideKcal: override,
    weightKg,
  })
  const intakeKcal = round0(macros.kcal)
  const expenditureKcal = base.kcal === null ? null : round0(base.kcal + exercise.kcal)
  const deficitKcal = expenditureKcal === null ? null : expenditureKcal - intakeKcal
  return {
    intakeKcal,
    macros,
    baseKcal: base.kcal,
    baseSource: base.source,
    exercise,
    expenditureKcal,
    deficitKcal,
  }
}

export function proteinTargetGrams(settings: NutritionSettings, weightKg: number | null): number | null {
  if (settings.proteinTargetGrams) return round0(settings.proteinTargetGrams)
  if (settings.proteinGPerKg && weightKg) return round0(settings.proteinGPerKg * weightKg)
  return null
}

export function applyGoalMode(settings: NutritionSettings, goalMode: GoalMode): NutritionSettings {
  return {
    ...settings,
    goalMode,
    targetDeltaKcal: DEFAULT_GOAL_DELTA[goalMode],
    proteinGPerKg: DEFAULT_PROTEIN_G_PER_KG[goalMode],
  }
}

function statusForCut(deficit: number, target: number): GuidanceStatus {
  if (deficit > target + 200) return 'too_large'
  if (deficit < target - 150) return 'over_target'
  return 'on_track'
}

function statusForBulk(surplus: number, target: number): GuidanceStatus {
  if (surplus > target + 200) return 'too_large'
  if (surplus < target - 150) return 'over_target'
  return 'on_track'
}

function statusForMaintain(deficit: number): GuidanceStatus {
  if (deficit > 250) return 'too_large'
  if (deficit < -250) return 'over_target'
  return 'on_track'
}

export function buildNutritionGuidance(input: {
  goalMode: GoalMode
  targetDeltaKcal: number
  balance: EnergyBalance
  proteinTarget: number | null
  dayKind: DayKind
}): NutritionGuidance {
  const { balance, goalMode, targetDeltaKcal, proteinTarget, dayKind } = input
  const protein = balance.macros.protein
  const proteinGap =
    proteinTarget !== null ? Math.max(0, round0(proteinTarget - protein)) : null
  const proteinHint =
    proteinTarget === null
      ? '填写体重或蛋白质目标后，可对照今日蛋白进度。'
      : proteinGap && proteinGap > 0
        ? `蛋白质还差约 ${proteinGap} g，可加鸡胸、蛋白粉、酸奶或瘦肉。`
        : `蛋白质已达到约 ${round0(protein)} / ${proteinTarget} g。`

  if (balance.baseKcal === null) {
    return {
      status: 'incomplete',
      badge: '先完善消耗设置',
      title: '今日指导建议',
      advice: '点右上角齿轮填写身体参数后，即可核算热量缺口。',
      proteinHint,
    }
  }

  if (balance.macros.kcal <= 0) {
    const dayHint = dayKind === 'training' ? '训练日记得把主食和蛋白质记上。' : '休息日也可以从常吃清单快速记账。'
    return {
      status: 'incomplete',
      badge: '尚未记录饮食',
      title: '今日指导建议',
      advice: `今日还没有饮食记录。${dayHint}`,
      proteinHint,
    }
  }

  const deficit = balance.deficitKcal ?? 0
  const surplus = -deficit
  let status: GuidanceStatus
  if (goalMode === 'cut') status = statusForCut(deficit, targetDeltaKcal)
  else if (goalMode === 'bulk') status = statusForBulk(surplus, targetDeltaKcal)
  else status = statusForMaintain(deficit)

  const dayLabel = dayKind === 'training' ? '训练日' : '休息日'
  let advice = ''
  let badge = ''

  if (goalMode === 'cut') {
    if (status === 'on_track') {
      badge = '减脂进度正常'
      advice = `${dayLabel}减脂热量缺口约 ${round0(deficit)} kcal，接近目标 ${targetDeltaKcal} kcal。保持当前节奏即可。`
    } else if (status === 'too_large') {
      badge = '缺口偏大'
      advice =
        dayKind === 'training'
          ? `今日缺口约 ${round0(deficit)} kcal，高于目标。训练日可适量增加主食或训练后加餐，避免恢复不足。`
          : `今日缺口约 ${round0(deficit)} kcal，高于目标。若感到明显疲劳，可加一份主食或酸奶。`
    } else {
      badge = '摄入偏高'
      advice = `今日缺口约 ${round0(Math.max(deficit, 0))} kcal，未达到减脂目标 ${targetDeltaKcal} kcal。晚餐可减少油脂和主食，优先保证蛋白质。`
      if (deficit < 0) {
        advice = `今日出现约 ${round0(surplus)} kcal 盈余，偏离减脂目标。下一餐以蔬菜和蛋白质为主，少油少主食。`
      }
    }
  } else if (goalMode === 'bulk') {
    if (status === 'on_track') {
      badge = '增肌热量到位'
      advice = `${dayLabel}热量盈余约 ${round0(surplus)} kcal，接近目标 ${targetDeltaKcal} kcal。继续保证训练和蛋白质。`
    } else if (status === 'too_large') {
      badge = '盈余偏多'
      advice = `今日盈余约 ${round0(surplus)} kcal，高于增肌目标。可减少油脂和零食，把热量留给正餐和训练前后。`
    } else {
      badge = '热量不足'
      advice =
        dayKind === 'training'
          ? `今日盈余约 ${round0(surplus)} kcal，低于增肌目标 ${targetDeltaKcal} kcal。训练后可加一份主食或蛋白粉。`
          : `今日热量尚未形成足够盈余。休息日也可加一餐主食或乳制品，避免长期吃不够。`
    }
  } else if (status === 'on_track') {
    badge = '维持热量平稳'
    advice = `${dayLabel}摄入与消耗接近平衡（差额 ${round0(Math.abs(deficit))} kcal）。按当前饮食继续即可。`
  } else if (status === 'too_large') {
    badge = '消耗高于摄入'
    advice = `今日缺口约 ${round0(deficit)} kcal，偏离维持目标。可加一份主食或加餐，避免体重持续下降。`
  } else {
    badge = '摄入高于消耗'
    advice = `今日盈余约 ${round0(surplus)} kcal，偏离维持目标。下一餐可减少主食或油脂。`
  }

  return {
    status,
    badge,
    title: '今日指导建议',
    advice,
    proteinHint,
  }
}

export function formatKcal(value: number | null): string {
  return value === null ? '--' : `${round0(value)}`
}

export function deficitLabel(deficitKcal: number | null): string {
  if (deficitKcal === null) return '热量缺口 / 盈余'
  if (deficitKcal > 0) return '今日热量缺口'
  if (deficitKcal < 0) return '今日热量盈余'
  return '今日热量平衡'
}

export function deficitDisplay(deficitKcal: number | null): string {
  if (deficitKcal === null) return '--'
  return `${Math.abs(round0(deficitKcal))}`
}
