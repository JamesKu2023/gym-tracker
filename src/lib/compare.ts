import type { CardioMetrics, Exercise, ExerciseMetric, ProgressBadge, Workout } from '../types'
import { findPreviousCardioWorkout } from './cardio'
import { canonicalExerciseName } from './exercises'
import { isCardioWorkout } from './workoutKind'
import {
  exerciseCompletedReps,
  exerciseMetric,
  exerciseVolume,
  hasCompletedSets,
  round1,
  workoutVolume,
} from './volume'

export function exerciseKey(name: string, equipment: string): string {
  return `${canonicalExerciseName(name)}||${(equipment ?? '').trim()}`
}

export function percentDelta(current: number, previous: number): number | null {
  if (!Number.isFinite(current) || !Number.isFinite(previous) || previous === 0) return null
  return round1(((current - previous) / previous) * 100)
}

export function progressBadge(
  current: number,
  previous: number | null,
  isPr: boolean,
): ProgressBadge {
  if (previous === null) {
    return { kind: 'first', label: '首次记录', deltaPct: null }
  }
  const deltaPct = percentDelta(current, previous)
  if (isPr && current > previous) {
    return { kind: 'pr', label: 'PR', deltaPct }
  }
  if (current > previous) {
    const pct = deltaPct ?? 0
    return { kind: 'up', label: `进步 +${pct.toFixed(1)}%`, deltaPct: pct }
  }
  if (current < previous) {
    const pct = deltaPct ?? 0
    return { kind: 'down', label: `退步 ${pct.toFixed(1)}%`, deltaPct: pct }
  }
  return { kind: 'flat', label: '持平', deltaPct: 0 }
}

function workoutSortKey(workout: Workout): string {
  return `${workout.date}#${workout.id}`
}

export function findPreviousWorkout(
  workouts: Workout[],
  current: Workout,
  predicate: (workout: Workout) => boolean,
): Workout | null {
  const currentKey = workoutSortKey(current)
  const candidates = workouts
    .filter((workout) => workout.id !== current.id && predicate(workout))
    .filter((workout) => workoutSortKey(workout) < currentKey)
    .sort((a, b) => workoutSortKey(b).localeCompare(workoutSortKey(a)))
  return candidates[0] ?? null
}

export function findPreviousExercise(
  workouts: Workout[],
  current: Workout,
  name: string,
  equipment: string,
): { workout: Workout; exercise: Exercise } | null {
  const key = exerciseKey(name, equipment)
  const previous = findPreviousWorkout(workouts, current, (workout) =>
    workout.exercises.some((exercise) => exerciseKey(exercise.name, exercise.equipment) === key),
  )
  if (!previous) return null
  const exercise = previous.exercises.find(
    (item) => exerciseKey(item.name, item.equipment) === key,
  )
  return exercise ? { workout: previous, exercise } : null
}

export function historicalBestMetric(
  workouts: Workout[],
  current: Workout,
  name: string,
  equipment: string,
): ExerciseMetric | null {
  const key = exerciseKey(name, equipment)
  let best: ExerciseMetric | null = null
  for (const workout of workouts) {
    if (workout.id === current.id) continue
    if (workoutSortKey(workout) >= workoutSortKey(current)) continue
    for (const exercise of workout.exercises) {
      if (exerciseKey(exercise.name, exercise.equipment) !== key) continue
      const metric = exerciseMetric(exercise)
      if (!best || (metric.kind === best.kind && metric.value > best.value)) {
        best = metric
      }
    }
  }
  return best
}

export function isPersonalRecord(
  workouts: Workout[],
  current: Workout,
  exercise: Exercise,
): boolean {
  const metric = exerciseMetric(exercise)
  if (metric.value <= 0) return false
  const best = historicalBestMetric(workouts, current, exercise.name, exercise.equipment)
  if (!best) return metric.value > 0
  if (best.kind !== metric.kind) return metric.value > 0
  return metric.value > best.value
}

export function previousSessionVolume(
  workouts: Workout[],
  current: Workout,
): number | null {
  const previous = findPreviousWorkout(
    workouts,
    current,
    (workout) => workout.muscleGroup === current.muscleGroup,
  )
  return previous ? workoutVolume(previous) : null
}

export function exerciseProgress(
  workouts: Workout[],
  current: Workout,
  exercise: Exercise,
): ProgressBadge {
  if (!hasCompletedSets(exercise)) {
    const previous = findPreviousExercise(workouts, current, exercise.name, exercise.equipment)
    return previous
      ? { kind: 'pending', label: '待完成', deltaPct: null }
      : { kind: 'first', label: '首次记录', deltaPct: null }
  }
  const metric = exerciseMetric(exercise)
  const previous = findPreviousExercise(workouts, current, exercise.name, exercise.equipment)
  if (!previous) return progressBadge(metric.value, null, false)
  const prevMetric = exerciseMetric(previous.exercise)
  const comparablePrevious =
    prevMetric.kind === metric.kind ? prevMetric.value : prevMetric.value
  const pr = isPersonalRecord(workouts, current, exercise)
  return progressBadge(metric.value, comparablePrevious, pr)
}

export type CompareDirection = 'up' | 'down' | 'same' | 'none'

export interface MetricCompare {
  current: number
  previous: number | null
  delta: number | null
  direction: CompareDirection
}

export interface ExerciseSessionStats {
  volume: number
  sets: number
  reps: number
}

export interface ExerciseSessionCompare {
  previousDate: string | null
  volume: MetricCompare
  sets: MetricCompare
  reps: MetricCompare
}

export interface CardioSessionCompare {
  previousDate: string | null
  durationMinutes: MetricCompare
  distanceKm: MetricCompare
  inclinePercent: MetricCompare
  paceMinPerKm: MetricCompare
}

export function exerciseSessionStats(exercise: Exercise): ExerciseSessionStats {
  return {
    volume: exerciseVolume(exercise),
    sets: exercise.sets.filter((set) => set.completed).length,
    reps: exerciseCompletedReps(exercise),
  }
}

export function compareMetric(current: number, previous: number | null): MetricCompare {
  if (previous === null || !Number.isFinite(previous)) {
    return { current, previous: null, delta: null, direction: 'none' }
  }
  const delta = round1(current - previous)
  if (delta > 0) return { current, previous, delta, direction: 'up' }
  if (delta < 0) return { current, previous, delta, direction: 'down' }
  return { current, previous, delta: 0, direction: 'same' }
}

export function formatMetricDelta(compare: MetricCompare, unit = ''): string {
  if (compare.direction === 'none' || compare.delta === null) return '无上次'
  if (compare.direction === 'same') return `持平${unit}`
  const sign = compare.delta > 0 ? '+' : ''
  return `${sign}${compare.delta}${unit}`
}

export function compareExerciseToPrevious(
  workouts: Workout[],
  current: Workout,
  exercise: Exercise,
): ExerciseSessionCompare {
  const stats = exerciseSessionStats(exercise)
  const previous = findPreviousExercise(workouts, current, exercise.name, exercise.equipment)
  const prevStats = previous ? exerciseSessionStats(previous.exercise) : null
  return {
    previousDate: previous?.workout.date ?? null,
    volume: compareMetric(stats.volume, prevStats ? prevStats.volume : null),
    sets: compareMetric(stats.sets, prevStats ? prevStats.sets : null),
    reps: compareMetric(stats.reps, prevStats ? prevStats.reps : null),
  }
}

function cardioNumber(cardio: CardioMetrics | null | undefined, key: keyof CardioMetrics): number {
  const value = cardio?.[key]
  return typeof value === 'number' && Number.isFinite(value) ? value : 0
}

export function compareCardioToPrevious(
  workouts: Workout[],
  current: Workout,
): CardioSessionCompare {
  const previous = findPreviousCardioWorkout(workouts, current)
  const prev = previous?.cardio
  const cardio = current.cardio
  return {
    previousDate: previous?.date ?? null,
    durationMinutes: compareMetric(
      cardioNumber(cardio, 'durationMinutes') || current.durationMinutes,
      previous ? cardioNumber(prev, 'durationMinutes') || previous.durationMinutes : null,
    ),
    distanceKm: compareMetric(cardioNumber(cardio, 'distanceKm'), previous ? cardioNumber(prev, 'distanceKm') : null),
    inclinePercent: compareMetric(
      cardioNumber(cardio, 'inclinePercent'),
      previous ? cardioNumber(prev, 'inclinePercent') : null,
    ),
    paceMinPerKm: compareMetric(
      cardioNumber(cardio, 'paceMinPerKm'),
      previous ? cardioNumber(prev, 'paceMinPerKm') : null,
    ),
  }
}

export function sessionProgress(
  workouts: Workout[],
  current: Workout,
): ProgressBadge {
  if (isCardioWorkout(current)) {
    const compared = compareCardioToPrevious(workouts, current)
    const currentDuration = compared.durationMinutes.current
    if (currentDuration <= 0) {
      return compared.previousDate
        ? { kind: 'pending', label: '待完成', deltaPct: null }
        : { kind: 'first', label: '首次记录', deltaPct: null }
    }
    return progressBadge(currentDuration, compared.durationMinutes.previous, false)
  }
  const anyCompleted = current.exercises.some((exercise) => hasCompletedSets(exercise))
  if (!anyCompleted) {
    const previous = previousSessionVolume(workouts, current)
    return previous === null
      ? { kind: 'first', label: '首次记录', deltaPct: null }
      : { kind: 'pending', label: '待完成', deltaPct: null }
  }
  const currentVolume = workoutVolume(current)
  const previous = previousSessionVolume(workouts, current)
  if (previous === null) return progressBadge(currentVolume, null, false)
  const priorSameGroup = workouts.filter(
    (workout) =>
      workout.id !== current.id &&
      workout.muscleGroup === current.muscleGroup &&
      workoutSortKey(workout) < workoutSortKey(current),
  )
  const best = priorSameGroup.reduce((max, workout) => Math.max(max, workoutVolume(workout)), 0)
  const pr = currentVolume > 0 && currentVolume > best
  return progressBadge(currentVolume, previous, pr)
}
