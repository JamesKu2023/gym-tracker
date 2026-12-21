import { describe, expect, it } from 'vitest'
import type { Exercise, WorkoutSet } from '../types'
import {
  exerciseCompletedReps,
  exerciseMetric,
  exerciseVolume,
  setVolume,
  workoutVolume,
} from './volume'

const set = (weightKg: number, reps: number, completed = true): WorkoutSet => ({
  weightKg,
  reps,
  rir: 2,
  completed,
})

const exercise = (partial: Partial<Exercise> & Pick<Exercise, 'mode' | 'sets'>): Exercise => ({
  id: 'ex-1',
  name: '测试动作',
  equipment: '',
  ...partial,
})

describe('volume calculation', () => {
  it('computes barbell volume as weightKg * reps for completed sets', () => {
    expect(setVolume(set(50, 10), 'barbell')).toBe(500)
    expect(setVolume(set(50, 10, false), 'barbell')).toBe(0)
  })

  it('computes machine volume as weightKg * reps', () => {
    expect(setVolume(set(40, 12), 'machine')).toBe(480)
  })

  it('computes dumbbell_single volume as single-hand weight * 2 * reps', () => {
    expect(setVolume(set(20, 10), 'dumbbell_single')).toBe(400)
  })

  it('tracks unweighted bodyweight by reps and weighted bodyweight by volume', () => {
    const pullups = exercise({
      mode: 'bodyweight',
      sets: [set(0, 8), set(0, 7), set(0, 6, false)],
    })
    expect(exerciseVolume(pullups)).toBe(0)
    expect(exerciseCompletedReps(pullups)).toBe(15)
    expect(exerciseMetric(pullups)).toEqual({ kind: 'reps', value: 15 })

    const weighted = exercise({
      mode: 'bodyweight',
      sets: [set(10, 6), set(10, 5)],
    })
    expect(exerciseVolume(weighted)).toBe(110)
    expect(exerciseMetric(weighted)).toEqual({ kind: 'volume', value: 110 })
  })

  it('sums session volume across exercises', () => {
    const volume = workoutVolume({
      id: 'w-1',
      date: '2026-12-18',
      muscleGroup: '胸',
      durationMinutes: 60,
      cardioNote: '',
      bodyWeightKg: null,
      notes: '',
      exercises: [
        exercise({ mode: 'barbell', sets: [set(50, 10)] }),
        exercise({ mode: 'dumbbell_single', sets: [set(16, 12)] }),
      ],
    })
    expect(volume).toBe(500 + 384)
  })
})
