import { describe, expect, it } from 'vitest'
import type { Workout } from '../types'
import {
  compareExerciseToPrevious,
  exerciseKey,
  exerciseProgress,
  findPreviousExercise,
  percentDelta,
  progressBadge,
  sessionProgress,
} from './compare'

function workout(partial: Partial<Workout> & Pick<Workout, 'id' | 'date' | 'exercises'>): Workout {
  return {
    muscleGroup: '背',
    durationMinutes: 50,
    cardioNote: '',
    bodyWeightKg: null,
    notes: '',
    ...partial,
  }
}

describe('equipment-aware comparison', () => {
  it('builds distinct keys for the same exercise name with different equipment', () => {
    expect(exerciseKey('坐姿划船', '新器械')).not.toBe(exerciseKey('坐姿划船', '旧器械'))
  })

  it('never mixes previous-session sets across equipment labels', () => {
    const history: Workout[] = [
      workout({
        id: 'w-old',
        date: '2026-12-10',
        exercises: [
          {
            id: 'ex-old',
            name: '坐姿划船',
            equipment: '旧器械',
            mode: 'machine',
            sets: [{ weightKg: 40, reps: 12, rir: 2, completed: true }],
          },
        ],
      }),
      workout({
        id: 'w-new-eq',
        date: '2026-12-14',
        exercises: [
          {
            id: 'ex-new',
            name: '坐姿划船',
            equipment: '新器械',
            mode: 'machine',
            sets: [{ weightKg: 50, reps: 10, rir: 1, completed: true }],
          },
        ],
      }),
    ]

    const current = workout({
      id: 'w-today',
      date: '2026-12-18',
      exercises: [
        {
          id: 'ex-today',
          name: '坐姿划船',
          equipment: '新器械',
          mode: 'machine',
          sets: [{ weightKg: 55, reps: 10, rir: 1, completed: true }],
        },
      ],
    })

    const previous = findPreviousExercise(history, current, '坐姿划船', '新器械')
    expect(previous?.workout.id).toBe('w-new-eq')
    expect(previous?.exercise.sets[0]?.weightKg).toBe(50)

    const oldOnly = findPreviousExercise(history, current, '坐姿划船', '旧器械')
    expect(oldOnly?.workout.id).toBe('w-old')
    expect(oldOnly?.exercise.sets[0]?.weightKg).toBe(40)
  })
})

describe('progress/regression percentage', () => {
  it('computes signed percentage deltas to 1 decimal', () => {
    expect(percentDelta(550, 500)).toBe(10)
    expect(percentDelta(475, 500)).toBe(-5)
    expect(percentDelta(500, 500)).toBe(0)
  })

  it('labels first record, progress, regression, flat, and PR', () => {
    expect(progressBadge(500, null, false).label).toBe('首次记录')
    expect(progressBadge(550, 500, false).label).toBe('进步 +10.0%')
    expect(progressBadge(450, 500, false).label).toBe('退步 -10.0%')
    expect(progressBadge(500, 500, false).label).toBe('持平')
    expect(progressBadge(600, 500, true).label).toBe('PR')
  })

  it('compares an exercise against the previous matching session', () => {
    const history: Workout[] = [
      workout({
        id: 'w-prev',
        date: '2026-12-11',
        muscleGroup: '胸',
        exercises: [
          {
            id: 'ex-prev',
            name: '杠铃卧推',
            equipment: '',
            mode: 'barbell',
            sets: [{ weightKg: 50, reps: 10, rir: 2, completed: true }],
          },
        ],
      }),
    ]
    const current = workout({
      id: 'w-now',
      date: '2026-12-18',
      muscleGroup: '胸',
      exercises: [
        {
          id: 'ex-now',
          name: '杠铃卧推',
          equipment: '',
          mode: 'barbell',
          sets: [{ weightKg: 52.5, reps: 10, rir: 2, completed: true }],
        },
      ],
    })
    expect(exerciseProgress(history, current, current.exercises[0]!).label).toBe('PR')
    expect(sessionProgress(history, current).label).toBe('PR')
  })

  it('shows progress when beating last session without setting a PR', () => {
    const history: Workout[] = [
      workout({
        id: 'w-best',
        date: '2026-12-04',
        muscleGroup: '胸',
        exercises: [
          {
            id: 'ex-best',
            name: '杠铃卧推',
            equipment: '',
            mode: 'barbell',
            sets: [{ weightKg: 60, reps: 10, rir: 1, completed: true }],
          },
        ],
      }),
      workout({
        id: 'w-prev',
        date: '2026-12-11',
        muscleGroup: '胸',
        exercises: [
          {
            id: 'ex-prev',
            name: '杠铃卧推',
            equipment: '',
            mode: 'barbell',
            sets: [{ weightKg: 50, reps: 10, rir: 2, completed: true }],
          },
        ],
      }),
    ]
    const current = workout({
      id: 'w-now',
      date: '2026-12-18',
      muscleGroup: '胸',
      exercises: [
        {
          id: 'ex-now',
          name: '杠铃卧推',
          equipment: '',
          mode: 'barbell',
          sets: [{ weightKg: 52.5, reps: 10, rir: 2, completed: true }],
        },
      ],
    })
    expect(exerciseProgress(history, current, current.exercises[0]!).label).toBe('进步 +5.0%')
    expect(sessionProgress(history, current).label).toBe('进步 +5.0%')
  })

  it('does not treat an unfinished live session as a regression', () => {
    const history: Workout[] = [
      workout({
        id: 'w-prev',
        date: '2026-12-11',
        muscleGroup: '胸',
        exercises: [
          {
            id: 'ex-prev',
            name: '杠铃卧推',
            equipment: '',
            mode: 'barbell',
            sets: [{ weightKg: 50, reps: 10, rir: 2, completed: true }],
          },
        ],
      }),
    ]
    const current = workout({
      id: 'w-now',
      date: '2026-12-18',
      muscleGroup: '胸',
      exercises: [
        {
          id: 'ex-now',
          name: '杠铃卧推',
          equipment: '',
          mode: 'barbell',
          sets: [{ weightKg: 50, reps: 10, rir: 2, completed: false }],
        },
      ],
    })
    expect(exerciseProgress(history, current, current.exercises[0]!).label).toBe('待完成')
    expect(sessionProgress(history, current).label).toBe('待完成')
  })
})

describe('quantitative exercise comparison', () => {
  it('compares volume, set count, and reps against the previous session of the same exercise', () => {
    const history: Workout[] = [
      workout({
        id: 'w-prev',
        date: '2026-12-11',
        muscleGroup: '胸',
        exercises: [
          {
            id: 'ex-prev',
            name: '杠铃卧推',
            equipment: '',
            mode: 'barbell',
            sets: [
              { weightKg: 50, reps: 10, rir: 2, completed: true },
              { weightKg: 50, reps: 8, rir: 2, completed: true },
            ],
          },
        ],
      }),
    ]
    const current = workout({
      id: 'w-now',
      date: '2026-12-18',
      muscleGroup: '胸',
      exercises: [
        {
          id: 'ex-now',
          name: '杠铃卧推',
          equipment: '',
          mode: 'barbell',
          sets: [
            { weightKg: 52.5, reps: 10, rir: 2, completed: true },
            { weightKg: 52.5, reps: 8, rir: 2, completed: true },
            { weightKg: 52.5, reps: 6, rir: 2, completed: true },
          ],
        },
      ],
    })

    const compared = compareExerciseToPrevious(history, current, current.exercises[0]!)
    expect(compared.previousDate).toBe('2026-12-11')
    expect(compared.volume.previous).toBe(900)
    expect(compared.volume.current).toBe(1260)
    expect(compared.volume.delta).toBe(360)
    expect(compared.volume.direction).toBe('up')
    expect(compared.sets.previous).toBe(2)
    expect(compared.sets.current).toBe(3)
    expect(compared.sets.delta).toBe(1)
    expect(compared.reps.previous).toBe(18)
    expect(compared.reps.current).toBe(24)
    expect(compared.reps.delta).toBe(6)
  })

  it('marks equal volume, sets, and reps as unchanged', () => {
    const history: Workout[] = [
      workout({
        id: 'w-prev',
        date: '2026-12-11',
        exercises: [
          {
            id: 'ex-prev',
            name: '坐姿划船',
            equipment: '',
            mode: 'machine',
            sets: [{ weightKg: 40, reps: 12, rir: 2, completed: true }],
          },
        ],
      }),
    ]
    const current = workout({
      id: 'w-now',
      date: '2026-12-18',
      exercises: [
        {
          id: 'ex-now',
          name: '坐姿划船',
          equipment: '',
          mode: 'machine',
          sets: [{ weightKg: 40, reps: 12, rir: 2, completed: true }],
        },
      ],
    })
    const compared = compareExerciseToPrevious(history, current, current.exercises[0]!)
    expect(compared.volume.direction).toBe('same')
    expect(compared.sets.direction).toBe('same')
    expect(compared.reps.direction).toBe('same')
    expect(compared.volume.delta).toBe(0)
  })
})
