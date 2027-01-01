export type MuscleGroup = '胸' | '背' | '肩' | '腿' | '其他'

export type ExerciseLibraryGroup = '胸' | '背' | '腿' | '肩' | '手臂' | '核心' | '有氧'

export type ExerciseMode = 'barbell' | 'dumbbell_single' | 'machine' | 'bodyweight'

export type WorkoutKind = 'strength' | 'cardio'

export type CardioActivity =
  | 'treadmill'
  | 'incline_walk'
  | 'bike'
  | 'elliptical'
  | 'rower'
  | 'stair'
  | 'other'

export type AutoCloseReason = 'complete' | 'idle' | 'next_day'

export interface CardioMetrics {
  activity: CardioActivity
  durationMinutes: number | null
  inclinePercent: number | null
  paceMinPerKm: number | null
  speedKmh: number | null
  distanceKm: number | null
  avgHr: number | null
  activeKcal: number | null
}

export interface WatchWorkoutSummary {
  id: string
  type: string
  start: string | null
  end: string | null
  durationMinutes: number | null
  activeKcal: number | null
  distanceKm: number | null
  avgHr: number | null
  date: string
}

export type RestTierId =
  | 'lower_heavy'
  | 'upper_compound'
  | 'machine_medium'
  | 'isolation'
  | 'cardio'
  | 'fallback'

export type RestAudioMode = 'voice' | 'beep' | 'mute'

export interface WorkoutSet {
  weightKg: number
  reps: number
  rir: number | null
  completed: boolean
  /** ISO time when this set was checked. Missing on historical records. */
  completedAt?: string | null
}

export interface Exercise {
  id: string
  name: string
  equipment: string
  mode: ExerciseMode
  sets: WorkoutSet[]
  /** Optional per-exercise rest override in seconds. */
  restSeconds?: number
}

export interface Workout {
  id: string
  date: string
  muscleGroup: MuscleGroup
  durationMinutes: number
  cardioNote: string
  bodyWeightKg: number | null
  notes: string
  exercises: Exercise[]
  /** Missing on historical records; treat as strength. */
  kind?: WorkoutKind
  cardio?: CardioMetrics | null
  startedAt?: string | null
  /** When the first set began. Missing records fall back to startedAt. */
  firstSetStartedAt?: string | null
  endedAt?: string | null
  watch?: WatchWorkoutSummary | null
  autoClosed?: boolean
  autoCloseReason?: AutoCloseReason | null
}

export type HabitScope = 'all' | 'training' | 'rest'
export type DayKind = 'training' | 'rest'

export interface HabitItem {
  id: string
  title: string
  hint: string
  scope: HabitScope
  enabled: boolean
  order: number
}

export interface DailyLog {
  date: string
  kind: DayKind
  checkedIds: string[]
}

export interface BodyMeasurement {
  id: string
  date: string
  weightKg: number
  waistCm: number
  hipCm: number | null
  note: string
}

export interface BodyGoals {
  targetWeightKg: number | null
  targetWaistCm: number | null
}

export interface FoodPreset {
  id: string
  name: string
  defaultGrams: number
  kcalPer100g: number
  proteinPer100g: number
  carbsPer100g: number
  fatPer100g: number
  order: number
}

export type MealSlot = 'breakfast' | 'lunch' | 'dinner' | 'snack'

export interface FoodEntry {
  id: string
  presetId: string | null
  name: string
  grams: number
  kcalPer100g: number
  proteinPer100g: number
  carbsPer100g: number
  fatPer100g: number
  mealSlot?: MealSlot | null
}

export interface FoodLog {
  date: string
  entries: FoodEntry[]
}

export type SupplementCategory = 'supplement' | 'medication'
export type SupplementSlot = 'morning' | 'preworkout' | 'postworkout' | 'evening' | 'bedtime' | 'any'
export type SupplementMealGroup = 'breakfast' | 'lunch' | 'evening'

export interface SupplementItem {
  id: string
  name: string
  category: SupplementCategory
  dose: string
  slot: SupplementSlot
  note: string
  enabled: boolean
  order: number
  trainingOnly?: boolean
  mealGroup?: SupplementMealGroup
}

export interface SupplementLog {
  date: string
  checkedIds: string[]
  checkedAt?: Record<string, string>
}

export type NutritionSex = 'male' | 'female'
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active'
export type GoalMode = 'cut' | 'maintain' | 'bulk'

export interface MealTimes {
  breakfast: string
  lunch: string
  dinner: string
  dinnerFinishBy: string
  lemonWaterAm: string
  lemonWaterPm: string
  workout: string
  sleepPrep: string
}

export interface NutritionSettings {
  weightKg: number | null
  heightCm: number | null
  age: number | null
  sex: NutritionSex | null
  activityLevel: ActivityLevel
  baseExpenditureOverride: number | null
  goalMode: GoalMode
  targetDeltaKcal: number
  proteinGPerKg: number | null
  proteinTargetGrams: number | null
  waterTargetMl: number
  mealTimes: MealTimes
  weightUpdatedAt: string | null
  settingsSaved: boolean
  restingHr: number | null
  maxHr: number | null
}

export interface MealPlanItem {
  id: string
  presetId: string | null
  name: string
  grams: number
  optional?: boolean
  kcalPer100g: number
  proteinPer100g: number
  carbsPer100g: number
  fatPer100g: number
}

export interface MealPresets {
  breakfast: MealPlanItem[]
  lunchTraining: MealPlanItem[]
  lunchRest: MealPlanItem[]
  dinnerTraining: MealPlanItem[]
  dinnerRest: MealPlanItem[]
}

export interface MealCheckState {
  checkedAt: string | null
  items: MealPlanItem[]
}

export interface MealDayLog {
  date: string
  breakfast: MealCheckState
  lunch: MealCheckState
  dinner: MealCheckState
  snacks: MealCheckState[]
}

export type BowelNote = '正常' | '偏硬' | '偏稀' | ''

export interface WaterLog {
  date: string
  ml: number
  checkedAt: string | null
}

export interface BowelEntry {
  id: string
  time: string
  note: BowelNote
}

export interface BowelLog {
  date: string
  entries: BowelEntry[]
}

export interface ScheduleLog {
  date: string
  lemonWaterAm: string | null
  lemonWaterPm: string | null
  sleepPrep: string | null
}

export interface EnergyOverride {
  date: string
  exerciseBurnKcal: number | null
}

export interface HealthLog {
  date: string
  sleepHours: number | null
  deepSleepMinutes: number | null
  remSleepMinutes: number | null
  awakeMinutes: number | null
  restingHr: number | null
  hrv: number | null
  respiratoryRate: number | null
  spo2: number | null
  steps: number | null
  activeKcal: number | null
  exerciseMinutes: number | null
  mindfulMinutes: number | null
  energy: number | null
  morningWeightKg: number | null
  vo2Max: number | null
}

export interface PlanExercise {
  name: string
  equipment: string
  mode: ExerciseMode
  restSeconds?: number
  setCount?: number
  rir?: number
}

export type PlanTemplates = Record<Exclude<MuscleGroup, '其他'>, PlanExercise[]>

export interface DailyState {
  habits: HabitItem[]
  dailyLogs: DailyLog[]
  measurements: BodyMeasurement[]
  goals: BodyGoals
  healthLogs: HealthLog[]
  foodPresets: FoodPreset[]
  foodLogs: FoodLog[]
  supplementItems: SupplementItem[]
  supplementLogs: SupplementLog[]
  nutrition: NutritionSettings
  energyOverrides: EnergyOverride[]
  mealPresets: MealPresets
  mealDayLogs: MealDayLog[]
  waterLogs: WaterLog[]
  bowelLogs: BowelLog[]
  scheduleLogs: ScheduleLog[]
}

export interface ExportPayload {
  version: 1
  exportedAt: string
  workouts: Workout[]
  habits?: HabitItem[]
  dailyLogs?: DailyLog[]
  measurements?: BodyMeasurement[]
  goals?: BodyGoals
  healthLogs?: HealthLog[]
  foodPresets?: FoodPreset[]
  foodLogs?: FoodLog[]
  supplementItems?: SupplementItem[]
  supplementLogs?: SupplementLog[]
  nutrition?: NutritionSettings
  energyOverrides?: EnergyOverride[]
  mealPresets?: MealPresets
  mealDayLogs?: MealDayLog[]
  waterLogs?: WaterLog[]
  bowelLogs?: BowelLog[]
  scheduleLogs?: ScheduleLog[]
  templates?: PlanTemplates
  watchWorkouts?: WatchWorkoutSummary[]
}

export interface SessionClock {
  workoutId: string
  elapsedBeforeMs: number
  runningSince: number | null
}

export interface RestTimerState {
  workoutId: string
  exerciseId: string
  exerciseName: string
  durationSeconds: number
  startedAt: number
  endsAt: number
  alerted: boolean
  warnedTen: boolean
  nextSetNumber: number | null
}

export interface AppData {
  workouts: Workout[]
  draft: Workout | null
  sessionClock?: SessionClock | null
  restTimer?: RestTimerState | null
  restMuted?: boolean
  restEnabled?: boolean
  restAudioMode?: RestAudioMode
  wakeLockEnabled?: boolean
  habits?: HabitItem[]
  dailyLogs?: DailyLog[]
  measurements?: BodyMeasurement[]
  goals?: BodyGoals
  healthLogs?: HealthLog[]
  foodPresets?: FoodPreset[]
  foodLogs?: FoodLog[]
  supplementItems?: SupplementItem[]
  supplementLogs?: SupplementLog[]
  nutrition?: NutritionSettings
  energyOverrides?: EnergyOverride[]
  mealPresets?: MealPresets
  mealDayLogs?: MealDayLog[]
  waterLogs?: WaterLog[]
  bowelLogs?: BowelLog[]
  scheduleLogs?: ScheduleLog[]
  templates?: PlanTemplates
  watchWorkouts?: WatchWorkoutSummary[]
  draftUpdatedAt?: number | null
  draftCompleteSince?: number | null
}

export type MetricKind = 'volume' | 'reps'

export interface ExerciseMetric {
  kind: MetricKind
  value: number
}

export type ProgressKind = 'first' | 'pr' | 'up' | 'down' | 'flat' | 'pending'

export interface ProgressBadge {
  kind: ProgressKind
  label: string
  deltaPct: number | null
}

export const MUSCLE_GROUPS: MuscleGroup[] = ['胸', '背', '肩', '腿', '其他']

export const LIBRARY_GROUPS: ExerciseLibraryGroup[] = ['胸', '背', '腿', '肩', '手臂', '核心', '有氧']

export const PLAN_GROUPS: Exclude<MuscleGroup, '其他'>[] = ['胸', '背', '腿', '肩']

export const MODE_LABELS: Record<ExerciseMode, string> = {
  barbell: '杠铃',
  dumbbell_single: '哑铃',
  machine: '器械',
  bodyweight: '自重',
}

export const CARDIO_ACTIVITIES: CardioActivity[] = [
  'treadmill',
  'incline_walk',
  'bike',
  'elliptical',
  'rower',
  'stair',
  'other',
]

export const CARDIO_ACTIVITY_LABELS: Record<CardioActivity, string> = {
  treadmill: '跑步机',
  incline_walk: '坡度快走',
  bike: '单车',
  elliptical: '椭圆机',
  rower: '划船机',
  stair: '爬楼机',
  other: '其他有氧',
}
