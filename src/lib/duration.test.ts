import { describe, expect, it } from 'vitest'
import type { Workout } from '../types'
import { lastCompletedSetAt, resolveWorkoutDurationMinutes, resolveWorkoutEndedAt } from './duration'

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

describe('workout duration ends at last completed set', () => {
  it('uses the last completed set time and ignores later idle wait', () => {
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
    expect(lastCompletedSetAt(current)).toBe(Date.parse('2026-12-31T10:48:00.000Z'))
    expect(
      resolveWorkoutDurationMinutes({
        workout: current,
        lastActiveAt: Date.parse('2026-12-31T12:10:00.000Z'),
      }),
    ).toBe(48)
    expect(
      resolveWorkoutEndedAt({
        workout: current,
        lastActiveAt: Date.parse('2026-12-31T12:10:00.000Z'),
      }),
    ).toBe('2026-12-31T10:48:00.000Z')
  })

  it('falls back to last activity when no set was completed, without counting later idle time', () => {
    const current = workout({
      exercises: [
        {
          id: 'ex-1',
          name: '杠铃卧推',
          equipment: '',
          mode: 'barbell',
          sets: [{ weightKg: 50, reps: 10, rir: 2, completed: false }],
        },
      ],
    })
    expect(
      resolveWorkoutDurationMinutes({
        workout: current,
        lastActiveAt: Date.parse('2026-12-31T10:12:00.000Z'),
      }),
    ).toBe(12)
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
