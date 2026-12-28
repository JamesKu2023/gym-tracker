export type MuscleGroup = '胸' | '背' | '肩' | '腿' | '其他'

export type ExerciseLibraryGroup = '胸' | '背' | '腿' | '肩' | '手臂' | '核心' | '有氧'

export type ExerciseMode = 'barbell' | 'dumbbell_single' | 'machine' | 'bodyweight'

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
  templates?: PlanTemplates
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
  templates?: PlanTemplates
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
