import { describe, expect, it } from 'vitest'
import type { Workout } from '../types'
import {
  firstCompletedSetAt,
  lastCompletedSetAt,
  resolveWorkoutDurationMinutes,
  resolveWorkoutEndedAt,
  resolveWorkoutStartMs,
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

describe('workout duration from first set start to last set end', () => {
  it('uses the recorded first-set start and the last completed-set end', () => {
    const current = workout({
      startedAt: '2026-12-31T10:00:00.000Z',
      firstSetStartedAt: '2026-12-31T10:05:00.000Z',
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
    expect(resolveWorkoutStartMs({ workout: current })).toBe(Date.parse('2026-12-31T10:05:00.000Z'))
    expect(firstCompletedSetAt(current)).toBe(Date.parse('2026-12-31T10:20:00.000Z'))
    expect(lastCompletedSetAt(current)).toBe(Date.parse('2026-12-31T10:48:00.000Z'))
    expect(
      resolveWorkoutDurationMinutes({
        workout: current,
        lastActiveAt: Date.parse('2026-12-31T12:10:00.000Z'),
      }),
    ).toBe(43)
    expect(
      resolveWorkoutEndedAt({
        workout: current,
        lastActiveAt: Date.parse('2026-12-31T12:10:00.000Z'),
      }),
    ).toBe('2026-12-31T10:48:00.000Z')
  })

  it('falls back to workout start when the first set start was not recorded', () => {
    const current = workout({
      startedAt: '2026-12-31T10:00:00.000Z',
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
    expect(resolveWorkoutStartMs({ workout: current })).toBe(Date.parse('2026-12-31T10:00:00.000Z'))
    expect(
      resolveWorkoutDurationMinutes({
        workout: current,
        lastActiveAt: Date.parse('2026-12-31T12:10:00.000Z'),
      }),
    ).toBe(48)
  })

  it('does not use the first set completion time as the start', () => {
    const current = workout({
      startedAt: '2026-12-31T10:00:00.000Z',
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
    const duration = resolveWorkoutDurationMinutes({
      workout: current,
      lastActiveAt: Date.parse('2026-12-31T12:10:00.000Z'),
    })
    expect(duration).not.toBe(28)
    expect(duration).toBe(48)
  })

  it('does not add later auto-save wait after the last set', () => {
    const current = workout({
      startedAt: '2026-12-31T09:00:00.000Z',
      firstSetStartedAt: '2026-12-31T09:10:00.000Z',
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
    ).toBe(80)
  })

  it('uses the session clock start when neither first-set start nor startedAt exists', () => {
    const current = workout({
      startedAt: null,
      exercises: [
        {
          id: 'ex-1',
          name: '杠铃卧推',
          equipment: '',
          mode: 'barbell',
          sets: [{ weightKg: 50, reps: 10, rir: 2, completed: true, completedAt: '2026-12-31T10:40:00.000Z' }],
        },
      ],
    })
    expect(
      resolveWorkoutDurationMinutes({
        workout: current,
        lastActiveAt: Date.parse('2026-12-31T12:00:00.000Z'),
        fallbackStartMs: Date.parse('2026-12-31T10:00:00.000Z'),
      }),
    ).toBe(40)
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
