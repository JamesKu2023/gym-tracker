export type MuscleGroup = '胸' | '背' | '肩' | '腿' | '其他'

export type ExerciseMode = 'barbell' | 'dumbbell_single' | 'machine' | 'bodyweight'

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

export interface ExportPayload {
  version: 1
  exportedAt: string
  workouts: Workout[]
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
}

export interface AppData {
  workouts: Workout[]
  draft: Workout | null
  sessionClock?: SessionClock | null
  restTimer?: RestTimerState | null
  restMuted?: boolean
  restEnabled?: boolean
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

export const MODE_LABELS: Record<ExerciseMode, string> = {
  barbell: '杠铃',
  dumbbell_single: '哑铃',
  machine: '器械',
  bodyweight: '自重',
}
