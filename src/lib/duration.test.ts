import { describe, expect, it } from 'vitest'
import type { Workout } from '../types'
import {
  firstCompletedSetAt,
  lastCompletedSetAt,
  resolveWorkoutDurationMinutes,
  resolveWorkoutEndedAt,
} from './duration'

function workout(partial: Partial<Workout> & Pick<Workout, 'exercises'>): Workout {
  return {
    id: 'w-1',
    date: '2026-12-31',
    muscleGroup: '胸',
    durationMinutes: 0,
    cardioNote: '',
    bodyWeightKg: null,
    notes: '',
    startedAt: '2026-12-31T10:00:00.000Z',
    ...partial,
  }
}

describe('workout duration from first completed set to last completed set', () => {
  it('stores the difference between the first and last completed set times', () => {
    const current = workout({
      exercises: [
        {
          id: 'ex-1',
          name: '杠铃卧推',
          equipment: '',
          mode: 'barbell',
          sets: [
            { weightKg: 50, reps: 10, rir: 2, completed: true, completedAt: '2026-12-31T10:20:00.000Z' },
            { weightKg: 50, reps: 8, rir: 2, completed: true, completedAt: '2026-12-31T10:48:00.000Z' },
          ],
        },
      ],
    })
    expect(firstCompletedSetAt(current)).toBe(Date.parse('2026-12-31T10:20:00.000Z'))
    expect(lastCompletedSetAt(current)).toBe(Date.parse('2026-12-31T10:48:00.000Z'))
    expect(
      resolveWorkoutDurationMinutes({
        workout: current,
        lastActiveAt: Date.parse('2026-12-31T12:10:00.000Z'),
      }),
    ).toBe(28)
    expect(
      resolveWorkoutEndedAt({
        workout: current,
        lastActiveAt: Date.parse('2026-12-31T12:10:00.000Z'),
      }),
    ).toBe('2026-12-31T10:48:00.000Z')
  })

  it('does not use session start or later auto-save wait as duration', () => {
    const current = workout({
      startedAt: '2026-12-31T09:00:00.000Z',
      exercises: [
        {
          id: 'ex-1',
          name: '杠铃卧推',
          equipment: '',
          mode: 'barbell',
          sets: [
            { weightKg: 50, reps: 10, rir: 2, completed: true, completedAt: '2026-12-31T10:00:00.000Z' },
            { weightKg: 50, reps: 8, rir: 2, completed: true, completedAt: '2026-12-31T10:30:00.000Z' },
          ],
        },
      ],
    })
    expect(
      resolveWorkoutDurationMinutes({
        workout: current,
        lastActiveAt: Date.parse('2026-12-31T11:45:00.000Z'),
      }),
    ).toBe(30)
  })

  it('does not invent timestamps at close time when completed sets have none', () => {
    const current = workout({
      durationMinutes: 0,
      exercises: [
        {
          id: 'ex-1',
          name: '杠铃卧推',
          equipment: '',
          mode: 'barbell',
          sets: [{ weightKg: 50, reps: 10, rir: 2, completed: true }],
        },
      ],
    })
    expect(firstCompletedSetAt(current)).toBeNull()
    expect(
      resolveWorkoutDurationMinutes({
        workout: current,
        lastActiveAt: Date.parse('2026-12-31T12:00:00.000Z'),
      }),
    ).toBe(0)
  })

  it('keeps typed cardio duration', () => {
    const current = workout({
      kind: 'cardio',
      durationMinutes: 30,
      cardio: {
        activity: 'treadmill',
        durationMinutes: 30,
        inclinePercent: 6,
        paceMinPerKm: 6.5,
        speedKmh: 9.2,
        distanceKm: 3.2,
        avgHr: null,
        activeKcal: null,
      },
      exercises: [],
    })
    expect(
      resolveWorkoutDurationMinutes({
        workout: current,
        lastActiveAt: Date.parse('2026-12-31T12:00:00.000Z'),
      }),
    ).toBe(30)
  })
})
