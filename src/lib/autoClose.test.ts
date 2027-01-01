import { describe, expect, it } from 'vitest'
import type { Workout } from '../types'
import {
  autoCloseToast,
  COMPLETE_AUTO_CLOSE_DELAY_MS,
  completeSaveHint,
  evaluateAutoClose,
  hasSavableProgress,
  IDLE_AUTO_CLOSE_MS,
  isSessionFullyComplete,
} from './autoClose'

function strength(partial: Partial<Workout> & Pick<Workout, 'id' | 'date' | 'exercises'>): Workout {
  return {
    muscleGroup: '胸',
    durationMinutes: 40,
    cardioNote: '',
    bodyWeightKg: null,
    notes: '',
    ...partial,
  }
}

const completeExercise = {
  id: 'ex-1',
  name: '杠铃卧推',
  equipment: '',
  mode: 'barbell' as const,
  sets: [
    { weightKg: 50, reps: 10, rir: 2, completed: true },
    { weightKg: 50, reps: 8, rir: 2, completed: true },
  ],
}

describe('session auto-close', () => {
  it('treats a session as complete only when every planned set is checked', () => {
    const done = strength({
      id: 'w-done',
      date: '2026-12-18',
      exercises: [completeExercise],
    })
    const pending = strength({
      id: 'w-pending',
      date: '2026-12-18',
      exercises: [
        {
          ...completeExercise,
          sets: [
            { weightKg: 50, reps: 10, rir: 2, completed: true },
            { weightKg: 50, reps: 8, rir: 2, completed: false },
          ],
        },
      ],
    })
    expect(isSessionFullyComplete(done)).toBe(true)
    expect(isSessionFullyComplete(pending)).toBe(false)
    expect(hasSavableProgress(pending)).toBe(true)
  })

  it('waits 15 minutes after every planned set is checked before auto-saving', () => {
    const draft = strength({
      id: 'w-done',
      date: '2026-12-18',
      exercises: [completeExercise],
    })
    const completeSince = 1_000_000
    expect(
      evaluateAutoClose({
        workout: draft,
        lastActiveAt: completeSince,
        completeSince,
        now: completeSince + 4_000,
        today: '2026-12-18',
      }).close,
    ).toBe(false)
    expect(
      evaluateAutoClose({
        workout: draft,
        lastActiveAt: completeSince,
        completeSince,
        now: completeSince + COMPLETE_AUTO_CLOSE_DELAY_MS - 1,
        today: '2026-12-18',
      }).close,
    ).toBe(false)
    expect(
      evaluateAutoClose({
        workout: draft,
        lastActiveAt: completeSince,
        completeSince,
        now: completeSince + COMPLETE_AUTO_CLOSE_DELAY_MS,
        today: '2026-12-18',
      }),
    ).toEqual({ close: true, save: true, reason: 'complete' })
    expect(completeSaveHint(completeSince, completeSince)).toContain('分钟后自动保存')
    expect(completeSaveHint(completeSince, completeSince)).toContain('仍可继续修改')
  })

  it('auto-closes a forgotten open session the next day and keeps completed data', () => {
    const draft = strength({
      id: 'w-draft',
      date: '2026-12-18',
      exercises: [
        {
          ...completeExercise,
          sets: [{ weightKg: 50, reps: 10, rir: 2, completed: true }],
        },
      ],
    })
    const decision = evaluateAutoClose({
      workout: draft,
      lastActiveAt: Date.parse('2026-12-18T20:00:00'),
      now: Date.parse('2026-12-19T09:00:00'),
      today: '2026-12-19',
    })
    expect(decision).toEqual({ close: true, save: true, reason: 'next_day' })
    expect(autoCloseToast('next_day', true)).toContain('自动保存并关闭')
  })

  it('auto-closes after 1 hour idle without discarding completed sets', () => {
    const draft = strength({
      id: 'w-idle',
      date: '2026-12-18',
      exercises: [
        {
          ...completeExercise,
          sets: [
            { weightKg: 50, reps: 10, rir: 2, completed: true },
            { weightKg: 50, reps: 8, rir: 2, completed: false },
          ],
        },
      ],
    })
    const lastActiveAt = 1_000_000
    expect(IDLE_AUTO_CLOSE_MS).toBe(60 * 60 * 1000)
    const decision = evaluateAutoClose({
      workout: draft,
      lastActiveAt,
      now: lastActiveAt + IDLE_AUTO_CLOSE_MS,
      today: '2026-12-18',
    })
    expect(decision.close).toBe(true)
    expect(decision.save).toBe(true)
    expect(decision.reason).toBe('idle')
  })

  it('does not close an active unfinished session', () => {
    const draft = strength({
      id: 'w-live',
      date: '2026-12-18',
      exercises: [
        {
          ...completeExercise,
          sets: [{ weightKg: 50, reps: 10, rir: 2, completed: false }],
        },
      ],
    })
    const decision = evaluateAutoClose({
      workout: draft,
      lastActiveAt: Date.now(),
      now: Date.now() + 10 * 60 * 1000,
      today: '2026-12-18',
    })
    expect(decision.close).toBe(false)
  })
})
