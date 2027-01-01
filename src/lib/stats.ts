import type { MuscleGroup, Workout } from '../types'
import { exerciseKey } from './compare'
import { canonicalExerciseName } from './exercises'
import { exerciseMetric, workoutVolume } from './volume'

export interface TrendPoint {
  date: string
  value: number
  label: string
}

export interface WeekSummary {
  weekStart: string
  totalVolume: number
  sessionCount: number
}

function startOfWeek(isoDate: string): string {
  const date = new Date(`${isoDate}T00:00:00`)
  const day = date.getDay()
  const diff = day === 0 ? 6 : day - 1
  date.setDate(date.getDate() - diff)
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${d}`
}

export function volumeTrend(
  workouts: Workout[],
  muscleGroup: MuscleGroup | '全部',
): TrendPoint[] {
  return [...workouts]
    .filter((workout) => muscleGroup === '全部' || workout.muscleGroup === muscleGroup)
    .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))
    .map((workout) => ({
      date: workout.date,
      value: workoutVolume(workout),
      label: workout.muscleGroup,
    }))
}

export function exerciseTrend(
  workouts: Workout[],
  name: string,
  equipment: string,
): TrendPoint[] {
  const key = exerciseKey(name, equipment)
  const points: TrendPoint[] = []
  const sorted = [...workouts].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))
  for (const workout of sorted) {
    for (const exercise of workout.exercises) {
      if (exerciseKey(exercise.name, exercise.equipment) !== key) continue
      const metric = exerciseMetric(exercise)
      points.push({
        date: workout.date,
        value: metric.value,
        label: metric.kind === 'reps' ? '次数' : '容量',
      })
    }
  }
  return points
}

export function weeklySummaries(workouts: Workout[]): WeekSummary[] {
  const map = new Map<string, WeekSummary>()
  for (const workout of workouts) {
    const weekStart = startOfWeek(workout.date)
    const current = map.get(weekStart) ?? { weekStart, totalVolume: 0, sessionCount: 0 }
    current.totalVolume += workoutVolume(workout)
    current.sessionCount += 1
    map.set(weekStart, current)
  }
  return [...map.values()].sort((a, b) => b.weekStart.localeCompare(a.weekStart))
}

export function uniqueExercises(workouts: Workout[]): { name: string; equipment: string }[] {
  const map = new Map<string, { name: string; equipment: string }>()
  for (const workout of workouts) {
    for (const exercise of workout.exercises) {
      const key = exerciseKey(exercise.name, exercise.equipment)
      if (!map.has(key)) {
        map.set(key, {
          name: canonicalExerciseName(exercise.name),
          equipment: (exercise.equipment ?? '').trim(),
        })
      }
    }
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'))
}
