import type { AutoCloseReason, Workout } from '../types'
import { hasCardioProgress } from './cardio'
import { hasCompletedSets } from './volume'
import { isCardioWorkout } from './workoutKind'

export const IDLE_AUTO_CLOSE_MS = 60 * 60 * 1000
export const COMPLETE_AUTO_CLOSE_DELAY_MS = 15 * 60 * 1000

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

export function remainingCompleteSaveMs(completeSince: number | null, now: number): number {
  if (completeSince == null || !Number.isFinite(completeSince)) return COMPLETE_AUTO_CLOSE_DELAY_MS
  return Math.max(0, COMPLETE_AUTO_CLOSE_DELAY_MS - (now - completeSince))
}

export function completeSaveHint(completeSince: number | null, now: number): string {
  const remainingMs = remainingCompleteSaveMs(completeSince, now)
  const minutes = Math.max(1, Math.ceil(remainingMs / 60000))
  return `全部计划已完成，约 ${minutes} 分钟后自动保存。期间仍可继续修改、加减动作或取消打勾。`
}

export function evaluateAutoClose(input: {
  workout: Workout | null
  lastActiveAt: number | null
  completeSince?: number | null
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
  const completeSince = input.completeSince ?? null
  const completeWaitDone =
    complete &&
    savable &&
    completeSince != null &&
    Number.isFinite(completeSince) &&
    now - completeSince >= COMPLETE_AUTO_CLOSE_DELAY_MS

  if (nextDay) {
    return { close: true, save: savable, reason: 'next_day' }
  }
  if (idle) {
    return { close: true, save: savable, reason: 'idle' }
  }
  if (completeWaitDone) {
    return { close: true, save: true, reason: 'complete' }
  }
  return { close: false, save: false, reason: null }
}

export function autoCloseToast(reason: AutoCloseReason, saved: boolean): string {
  if (!saved) {
    if (reason === 'next_day') return '隔夜未完成的训练已自动关闭'
    if (reason === 'idle') return '1 小时未操作，训练已自动关闭'
    return '训练已自动关闭'
  }
  if (reason === 'complete') return '全部动作已完成，训练已自动保存'
  if (reason === 'next_day') return '发现隔夜未结束的训练，已自动保存并关闭'
  return '1 小时未操作，训练已自动保存并关闭'
}
