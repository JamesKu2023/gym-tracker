import type { AutoCloseReason, Workout } from '../types'
import { hasCardioProgress } from './cardio'
import { hasCompletedSets } from './volume'
import { isCardioWorkout } from './workoutKind'

export const IDLE_AUTO_CLOSE_MS = 3 * 60 * 60 * 1000
export const COMPLETE_AUTO_CLOSE_DELAY_MS = 4000

export function completedSetCount(workout: Workout): number {
  return workout.exercises.reduce(
    (sum, exercise) => sum + exercise.sets.filter((set) => set.completed).length,
    0,
  )
}

export function hasSavableProgress(workout: Workout): boolean {
  if (isCardioWorkout(workout)) {
    return (
      hasCardioProgress(workout.cardio) ||
      workout.durationMinutes > 0 ||
      Boolean(workout.watch) ||
      Boolean(workout.cardioNote.trim())
    )
  }
  if (workout.exercises.some((exercise) => exercise.sets.some((set) => set.completed))) return true
  return Boolean(workout.watch)
}

export function isSessionFullyComplete(workout: Workout): boolean {
  if (isCardioWorkout(workout)) {
    // Cardio has no planned sets; keep the session open until the user taps 完成,
    // or until idle / next-day auto-close saves the filled metrics.
    return false
  }
  if (workout.exercises.length === 0) return false
  return workout.exercises.every(
    (exercise) =>
      exercise.sets.length > 0 &&
      exercise.sets.every((set) => set.completed) &&
      hasCompletedSets(exercise),
  )
}

export interface AutoCloseDecision {
  close: boolean
  save: boolean
  reason: AutoCloseReason | null
}

export function evaluateAutoClose(input: {
  workout: Workout | null
  lastActiveAt: number | null
  now: number
  today: string
}): AutoCloseDecision {
  const { workout, lastActiveAt, now, today } = input
  if (!workout) return { close: false, save: false, reason: null }

  const savable = hasSavableProgress(workout)
  const complete = isSessionFullyComplete(workout)
  const nextDay = Boolean(workout.date && workout.date < today)
  const idle =
    lastActiveAt != null && Number.isFinite(lastActiveAt) && now - lastActiveAt >= IDLE_AUTO_CLOSE_MS

  if (complete && savable) {
    return { close: true, save: true, reason: nextDay ? 'next_day' : 'complete' }
  }
  if (nextDay) {
    return { close: true, save: savable, reason: 'next_day' }
  }
  if (idle) {
    return { close: true, save: savable, reason: 'idle' }
  }
  return { close: false, save: false, reason: null }
}

export function autoCloseToast(reason: AutoCloseReason, saved: boolean): string {
  if (!saved) {
    if (reason === 'next_day') return '隔夜未完成的训练已自动关闭'
    if (reason === 'idle') return '长时间未操作，训练已自动关闭'
    return '训练已自动关闭'
  }
  if (reason === 'complete') return '全部动作已完成，训练已自动结束并保存'
  if (reason === 'next_day') return '发现隔夜未结束的训练，已自动保存并关闭'
  return '长时间未操作，训练已自动保存并关闭'
}
