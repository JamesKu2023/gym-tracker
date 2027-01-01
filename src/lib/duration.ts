import type { Workout } from '../types'
import { durationMinutesFromElapsed } from './rest'
import { isCardioWorkout } from './workoutKind'

function parseTimeMs(value: string | null | undefined): number | null {
  if (!value) return null
  const ms = Date.parse(value)
  return Number.isFinite(ms) ? ms : null
}

export function lastCompletedSetAt(workout: Workout): number | null {
  let latest: number | null = null
  for (const exercise of workout.exercises) {
    for (const set of exercise.sets) {
      if (!set.completed) continue
      const at = parseTimeMs(set.completedAt)
      if (at == null) continue
      if (latest == null || at > latest) latest = at
    }
  }
  return latest
}

export function workoutStartMs(workout: Workout, fallbackStartMs: number | null = null): number | null {
  return parseTimeMs(workout.startedAt) ?? fallbackStartMs
}

export function resolveWorkoutEndMs(input: {
  workout: Workout
  lastActiveAt: number | null
  now?: number
}): number | null {
  const lastSet = lastCompletedSetAt(input.workout)
  if (lastSet != null) return lastSet
  if (input.lastActiveAt != null && Number.isFinite(input.lastActiveAt)) return input.lastActiveAt
  const started = parseTimeMs(input.workout.startedAt)
  if (started != null) return started
  return input.now ?? null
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
  if (workout.durationMinutes > 0 && lastCompletedSetAt(workout) == null && !workout.startedAt) {
    return workout.durationMinutes
  }

  const start = workoutStartMs(workout, input.fallbackStartMs ?? null)
  const end = resolveWorkoutEndMs({ workout, lastActiveAt: input.lastActiveAt })
  if (start != null && end != null && end >= start) {
    return durationMinutesFromElapsed(end - start)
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
