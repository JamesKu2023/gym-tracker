import { describe, expect, it } from 'vitest'
import type { Workout } from '../types'
import { applyWatchWorkouts, findWatchMatch, parseWatchWorkout } from './watchWorkouts'

const strength: Workout = {
  id: 'w-strength',
  date: '2026-12-18',
  muscleGroup: '胸',
  durationMinutes: 55,
  cardioNote: '',
  bodyWeightKg: null,
  notes: '',
  exercises: [],
  kind: 'strength',
  startedAt: '2026-12-18T18:00:00',
  endedAt: '2026-12-18T19:00:00',
}

describe('watch workout ingest and matching', () => {
  it('parses a watch session summary', () => {
    const parsed = parseWatchWorkout({
      type: '室内步行',
      start: '2026-12-18T18:10:00',
      end: '2026-12-18T18:40:00',
      durationMinutes: 30,
      activeKcal: 180,
      distanceKm: 2.4,
      avgHr: 118,
    })
    expect(parsed?.date).toBe('2026-12-18')
    expect(parsed?.durationMinutes).toBe(30)
    expect(parsed?.avgHr).toBe(118)
  })

  it('attaches an overlapping watch workout to the matching tracker session', () => {
    const watch = parseWatchWorkout({
      type: '传统力量训练',
      start: '2026-12-18T18:05:00',
      end: '2026-12-18T18:50:00',
      durationMinutes: 45,
      activeKcal: 260,
      avgHr: 122,
    })!
    expect(findWatchMatch([strength], null, watch)).toEqual({ kind: 'workout', id: 'w-strength' })
    const applied = applyWatchWorkouts([strength], null, [watch])
    expect(applied.attached).toBe(1)
    expect(applied.workouts[0]?.watch?.activeKcal).toBe(260)
    expect(applied.workouts[0]?.id).toBe('w-strength')
  })

  it('creates a cardio record when no tracker session matches', () => {
    const watch = parseWatchWorkout({
      type: '跑步机',
      start: '2026-12-20T07:00:00',
      end: '2026-12-20T07:30:00',
      durationMinutes: 30,
      distanceKm: 4.1,
    })!
    const applied = applyWatchWorkouts([strength], null, [watch])
    expect(applied.created).toBe(1)
    expect(applied.workouts[0]?.kind).toBe('cardio')
    expect(applied.workouts[0]?.cardio?.distanceKm).toBe(4.1)
  })
})
