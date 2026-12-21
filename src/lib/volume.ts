import type { Exercise, ExerciseMetric, ExerciseMode, Workout, WorkoutSet } from '../types'

export function round1(value: number): number {
  return Math.round(value * 10) / 10
}

export function setVolume(set: WorkoutSet, mode: ExerciseMode): number {
  if (!set.completed) return 0
  const weight = Number(set.weightKg) || 0
  const reps = Number(set.reps) || 0
  if (reps <= 0) return 0
  if (mode === 'dumbbell_single') return weight * 2 * reps
  if (mode === 'bodyweight') return weight > 0 ? weight * reps : 0
  return weight * reps
}

export function exerciseVolume(exercise: Exercise): number {
  return exercise.sets.reduce((sum, set) => sum + setVolume(set, exercise.mode), 0)
}

export function exerciseCompletedReps(exercise: Exercise): number {
  return exercise.sets
    .filter((set) => set.completed)
    .reduce((sum, set) => sum + (Number(set.reps) || 0), 0)
}

export function hasCompletedSets(exercise: Exercise): boolean {
  return exercise.sets.some((set) => set.completed && (Number(set.reps) || 0) > 0)
}

export function isUnweightedBodyweight(exercise: Exercise): boolean {
  if (exercise.mode !== 'bodyweight') return false
  const relevant = exercise.sets.filter((set) => set.completed)
  const pool = relevant.length > 0 ? relevant : exercise.sets
  return pool.every((set) => !(Number(set.weightKg) > 0))
}

export function exerciseMetric(exercise: Exercise): ExerciseMetric {
  if (isUnweightedBodyweight(exercise)) {
    return { kind: 'reps', value: exerciseCompletedReps(exercise) }
  }
  return { kind: 'volume', value: exerciseVolume(exercise) }
}

export function workoutVolume(workout: Workout): number {
  return workout.exercises.reduce((sum, exercise) => sum + exerciseVolume(exercise), 0)
}

export function workoutCompletedReps(workout: Workout): number {
  return workout.exercises.reduce((sum, exercise) => sum + exerciseCompletedReps(exercise), 0)
}

export function formatVolume(value: number): string {
  if (!Number.isFinite(value)) return '0'
  if (Math.abs(value) >= 1000) return `${round1(value / 1000)}k`
  return Number.isInteger(value) ? String(value) : String(round1(value))
}

export function formatKg(value: number): string {
  if (!Number.isFinite(value)) return '0'
  return Number.isInteger(value) ? String(value) : String(round1(value))
}

export function volumeHint(mode: ExerciseMode): string {
  if (mode === 'dumbbell_single') return '单手重量 · 容量按双手合计'
  if (mode === 'bodyweight') return '自重记次数；负重时再计容量'
  if (mode === 'machine') return '器械重量 × 次数'
  return '杠铃重量 × 次数'
}
