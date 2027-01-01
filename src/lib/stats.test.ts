import { describe, expect, it } from 'vitest'
import type { Workout } from '../types'
import { exerciseTrend, uniqueExercises } from './stats'

function workout(partial: Partial<Workout> & Pick<Workout, 'id' | 'date' | 'exercises'>): Workout {
  return {
    muscleGroup: '腿',
    durationMinutes: 50,
    cardioNote: '',
    bodyWeightKg: null,
    notes: '',
    ...partial,
  }
}

describe('alias-aware trend grouping', () => {
  const history: Workout[] = [
    workout({
      id: 'w-1',
      date: '2026-12-04',
      exercises: [
        {
          id: 'ex-1',
          name: '杠铃颈后深蹲',
          equipment: '',
          mode: 'barbell',
          sets: [{ weightKg: 80, reps: 8, rir: 2, completed: true }],
        },
        {
          id: 'ex-1b',
          name: '坐姿划船',
          equipment: '旧器械',
          mode: 'machine',
          sets: [{ weightKg: 40, reps: 12, rir: 2, completed: true }],
        },
      ],
    }),
    workout({
      id: 'w-2',
      date: '2026-12-11',
      exercises: [
        {
          id: 'ex-2',
          name: '深蹲',
          equipment: '',
          mode: 'barbell',
          sets: [{ weightKg: 82.5, reps: 8, rir: 2, completed: true }],
        },
        {
          id: 'ex-2b',
          name: '坐姿划船',
          equipment: '新器械',
          mode: 'machine',
          sets: [{ weightKg: 50, reps: 10, rir: 1, completed: true }],
        },
        {
          id: 'ex-2c',
          name: '泽奇深蹲',
          equipment: '',
          mode: 'barbell',
          sets: [{ weightKg: 60, reps: 8, rir: 2, completed: true }],
        },
      ],
    }),
    workout({
      id: 'w-3',
      date: '2026-12-18',
      exercises: [
        {
          id: 'ex-3',
          name: '杠铃深蹲',
          equipment: '',
          mode: 'barbell',
          sets: [{ weightKg: 85, reps: 8, rir: 2, completed: true }],
        },
        {
          id: 'ex-3b',
          name: '俯卧腿弯举',
          equipment: '',
          mode: 'machine',
          sets: [{ weightKg: 30, reps: 12, rir: 2, completed: true }],
        },
        {
          id: 'ex-3c',
          name: '坐姿腿弯举',
          equipment: '',
          mode: 'machine',
          sets: [{ weightKg: 35, reps: 12, rir: 2, completed: true }],
        },
      ],
    }),
  ]

  it('lists equivalent names once under the canonical library name', () => {
    const listed = uniqueExercises(history)
    const squatEntries = listed.filter((item) => item.name === '杠铃深蹲' && item.equipment === '')
    expect(squatEntries).toHaveLength(1)
    expect(listed.some((item) => item.name === '杠铃颈后深蹲')).toBe(false)
    expect(listed.some((item) => item.name === '深蹲')).toBe(false)
    expect(listed.filter((item) => item.name === '坐姿划船')).toHaveLength(2)
    expect(listed.some((item) => item.name === '泽奇深蹲')).toBe(true)
    expect(listed.some((item) => item.name === '俯卧腿弯举')).toBe(true)
    expect(listed.some((item) => item.name === '坐姿腿弯举')).toBe(true)
  })

  it('combines alias sessions into one trend series', () => {
    const points = exerciseTrend(history, '杠铃深蹲', '')
    expect(points.map((point) => point.date)).toEqual(['2026-12-04', '2026-12-11', '2026-12-18'])
    expect(points.map((point) => point.value)).toEqual([640, 660, 680])

    const fromAlias = exerciseTrend(history, '杠铃颈后深蹲', '')
    expect(fromAlias).toEqual(points)
  })

  it('keeps equipment tags and distinct variants on separate trend series', () => {
    expect(exerciseTrend(history, '坐姿划船', '旧器械').map((point) => point.value)).toEqual([480])
    expect(exerciseTrend(history, '坐姿划船', '新器械').map((point) => point.value)).toEqual([500])
    expect(exerciseTrend(history, '泽奇深蹲', '').map((point) => point.value)).toEqual([480])
    expect(exerciseTrend(history, '俯卧腿弯举', '').map((point) => point.value)).toEqual([360])
    expect(exerciseTrend(history, '坐姿腿弯举', '').map((point) => point.value)).toEqual([420])
  })
})
