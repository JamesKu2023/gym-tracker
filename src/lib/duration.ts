import type { Workout } from '../types'
import { durationMinutesFromElapsed } from './rest'
import { isCardioWorkout } from './workoutKind'

function parseTimeMs(value: string | null | undefined): number | null {
  if (!value) return null
  const ms = Date.parse(value)
  return Number.isFinite(ms) ? ms : null
}

function completedSetTimes(workout: Workout): number[] {
  const times: number[] = []
  for (const exercise of workout.exercises) {
    for (const set of exercise.sets) {
      if (!set.completed) continue
      const at = parseTimeMs(set.completedAt)
      if (at != null) times.push(at)
    }
  }
  return times.sort((a, b) => a - b)
}

export function firstCompletedSetAt(workout: Workout): number | null {
  return completedSetTimes(workout)[0] ?? null
}

export function lastCompletedSetAt(workout: Workout): number | null {
  const times = completedSetTimes(workout)
  return times.length > 0 ? times[times.length - 1]! : null
}

export function resolveWorkoutEndMs(input: {
  workout: Workout
  lastActiveAt: number | null
}): number | null {
  const lastSet = lastCompletedSetAt(input.workout)
  if (lastSet != null) return lastSet
  if (input.lastActiveAt != null && Number.isFinite(input.lastActiveAt)) return input.lastActiveAt
  return null
}

export function resolveWorkoutDurationMinutes(input: {
  workout: Workout
  lastActiveAt: number | null
  fallbackStartMs?: number | null
}): number {
  const { workout } = input
  if (isCardioWorkout(workout)) {
    const typed = workout.cardio?.durationMinutes ?? workout.durationMinutes
    return typed && typed > 0 ? typed : 0
  }

  const first = firstCompletedSetAt(workout)
  const last = lastCompletedSetAt(workout)
  if (first != null && last != null && last >= first) {
    return durationMinutesFromElapsed(last - first)
  }

  if (workout.durationMinutes > 0) return workout.durationMinutes
  return 0
}

export function resolveWorkoutEndedAt(input: {
  workout: Workout
  lastActiveAt: number | null
}): string | null {
  if (input.workout.endedAt) return input.workout.endedAt
  const end = resolveWorkoutEndMs(input)
  return end != null ? new Date(end).toISOString() : null
}
