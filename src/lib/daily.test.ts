import { describe, expect, it } from 'vitest'
import type { Workout } from '../types'
import {
  PHONE_CLEANUP_STEPS,
  applicableHabits,
  dayProgress,
  defaultDailyState,
  defaultHabits,
  formatGap,
  inferDayKind,
  mergeDailyImport,
  parseDailyState,
  shouldNudgeCleanup,
  toggleCleanupStep,
  waistHipRatio,
  weekConsistency,
} from './daily'

const WORKOUT: Workout = {
  id: 'w-sample',
  date: '2026-12-21',
  muscleGroup: '胸',
  durationMinutes: 40,
  cardioNote: '',
  bodyWeightKg: null,
  notes: '',
  exercises: [],
}

describe('daily habits', () => {
  it('adapts the default template to training and rest days', () => {
    const habits = defaultHabits()
    const training = applicableHabits(habits, 'training').map((item) => item.id)
    const rest = applicableHabits(habits, 'rest').map((item) => item.id)
    expect(training).toContain('habit-train-creatine')
    expect(training).not.toContain('habit-rest-carb')
    expect(rest).toContain('habit-rest-carb')
    expect(rest).not.toContain('habit-train-creatine')
    expect(training).toContain('habit-water')
    expect(rest).toContain('habit-water')
  })

  it('counts only applicable checked items', () => {
    const habits = defaultHabits()
    const progress = dayProgress(
      habits,
      { date: '2026-12-22', kind: 'training', checkedIds: ['habit-water', 'habit-rest-carb'] },
      'training',
    )
    expect(progress.done).toBe(1)
    expect(progress.total).toBe(7)
  })

  it('infers training day from an existing workout when no log is saved', () => {
    expect(inferDayKind('2026-12-21', [], [WORKOUT])).toBe('training')
    expect(inferDayKind('2026-12-22', [], [WORKOUT])).toBe('rest')
  })

  it('builds a 7-day consistency window', () => {
    const days = weekConsistency(defaultHabits(), [], [], '2026-12-22')
    expect(days).toHaveLength(7)
    expect(days[0]?.date).toBe('2026-12-16')
    expect(days[6]?.date).toBe('2026-12-22')
  })
})

describe('body measurements helpers', () => {
  it('calculates waist-to-hip ratio only when hip is present', () => {
    expect(waistHipRatio(80, 100)).toBe(0.8)
    expect(waistHipRatio(80, null)).toBeNull()
  })

  it('describes remaining gap to a user-set target', () => {
    expect(formatGap(72, 70, 'kg')).toBe('距目标还差 2kg')
    expect(formatGap(70, 70, 'kg')).toBe('已达目标 70kg')
    expect(formatGap(72, null, 'kg')).toBeNull()
  })
})

describe('phone cleanup', () => {
  it('marks completion when all four steps are checked', () => {
    let state: { lastCompletedDate: string | null; checkedSteps: number[] } = {
      lastCompletedDate: null,
      checkedSteps: [],
    }
    for (const step of [0, 1, 2, 3]) {
      state = toggleCleanupStep(state, step, '2026-12-22')
    }
    expect(state.lastCompletedDate).toBe('2026-12-22')
    expect(shouldNudgeCleanup(state, '2026-12-22')).toBe(false)
    expect(shouldNudgeCleanup(state, '2027-01-21')).toBe(true)
  })

  it('exposes one-tap iOS launch links for each cleanup step', () => {
    expect(PHONE_CLEANUP_STEPS.map((step) => step.actionHref)).toEqual([
      'weixin://',
      'shortcuts://run-shortcut?name=%E6%89%8B%E6%9C%BA%E5%87%8F%E8%B4%9F',
      'photos-redirect://',
      'shareddocuments://',
    ])
    expect(PHONE_CLEANUP_STEPS[1]?.title).toBe('排查大体积 & 长期不用的无效 App')
    expect(PHONE_CLEANUP_STEPS[1]?.actionLabel).toBe('运行快捷指令')
    expect(PHONE_CLEANUP_STEPS[1]?.hint).toContain('上次使用时间')
    expect(PHONE_CLEANUP_STEPS[1]?.helper).toContain('prefs:root=General&path=STORAGE_MGMT')
  })
})

describe('daily persistence compatibility', () => {
  it('seeds generic habits when loading workout-only storage', () => {
    const daily = parseDailyState({ workouts: [] }, true)
    expect(daily.habits.length).toBeGreaterThan(0)
    expect(daily.measurements).toEqual([])
    expect(daily.goals.targetWeightKg).toBeNull()
  })

  it('leaves local daily data unchanged when importing workout-only JSON', () => {
    const current = defaultDailyState()
    current.dailyLogs = [{ date: '2026-12-20', kind: 'rest', checkedIds: ['habit-water'] }]
    const merged = mergeDailyImport(current, { version: 1, workouts: [] })
    expect(merged.dailyLogs).toEqual(current.dailyLogs)
    expect(merged.habits).toEqual(current.habits)
  })

  it('merges incoming daily logs and measurements by date or id', () => {
    const current = defaultDailyState()
    current.measurements = [
      { id: 'm-1', date: '2026-12-01', weightKg: 70, waistCm: 80, hipCm: null, note: '' },
    ]
    const merged = mergeDailyImport(current, {
      dailyLogs: [{ date: '2026-12-22', kind: 'training', checkedIds: ['habit-water'] }],
      measurements: [
        { id: 'm-2', date: '2026-12-08', weightKg: 69.5, waistCm: 79, hipCm: 98, note: '' },
      ],
      goals: { targetWeightKg: 68, targetWaistCm: 78 },
    })
    expect(merged.dailyLogs).toHaveLength(1)
    expect(merged.measurements.map((item) => item.id)).toEqual(['m-1', 'm-2'])
    expect(merged.goals.targetWeightKg).toBe(68)
  })
})
