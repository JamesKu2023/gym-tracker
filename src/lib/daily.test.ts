import { describe, expect, it } from 'vitest'
import type { Workout } from '../types'
import {
  applicableHabits,
  dayProgress,
  defaultDailyState,
  defaultHabits,
  formatGap,
  inferDayKind,
  mergeDailyImport,
  parseDailyState,
  restoreLatestMealDefaults,
  waistHipRatio,
  weekConsistency,
} from './daily'
import { v18DefaultMealPresets } from './meals'
import { defaultFoodPresets } from './nutrition'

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

describe('daily persistence compatibility', () => {
  it('seeds generic habits when loading workout-only storage', () => {
    const daily = parseDailyState({ workouts: [] }, true)
    expect(daily.habits.length).toBeGreaterThan(0)
    expect(daily.measurements).toEqual([])
    expect(daily.goals.targetWeightKg).toBeNull()
    expect(daily.foodPresets.length).toBeGreaterThan(0)
    expect(daily.supplementItems.length).toBeGreaterThan(0)
    expect(daily.dailyLogs).toEqual([])
  })

  it('leaves local daily data unchanged when importing workout-only JSON', () => {
    const current = defaultDailyState()
    current.dailyLogs = [{ date: '2026-12-20', kind: 'rest', checkedIds: ['habit-water'] }]
    const merged = mergeDailyImport(current, { version: 1, workouts: [] })
    expect(merged.dailyLogs).toEqual(current.dailyLogs)
    expect(merged.habits).toEqual(current.habits)
    expect(merged.foodPresets).toEqual(current.foodPresets)
    expect(merged.supplementLogs).toEqual(current.supplementLogs)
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

  it('merges health logs by date and ignores leftover phone cleanup fields', () => {
    const current = defaultDailyState()
    current.healthLogs = [{ date: '2026-12-21', sleepHours: 7.1, deepSleepMinutes: null, remSleepMinutes: null, awakeMinutes: null, restingHr: 55, hrv: null, respiratoryRate: null, spo2: null, steps: null, activeKcal: null, exerciseMinutes: null, mindfulMinutes: 8, energy: null, morningWeightKg: null, vo2Max: null }]
    current.dailyLogs = [{ date: '2026-12-21', kind: 'rest', checkedIds: ['habit-water'] }]
    const merged = mergeDailyImport(current, {
      healthLogs: [{ date: '2026-12-22', sleepHours: 7.4, restingHr: 54 }],
      phoneCleanup: { lastCompletedDate: '2026-12-01', checkedSteps: [0] },
    })
    expect(merged.healthLogs.map((item) => item.date)).toEqual(['2026-12-21', '2026-12-22'])
    expect(merged.dailyLogs[0]?.checkedIds).toEqual(['habit-water'])
    expect('phoneCleanup' in merged).toBe(false)
  })

  it('keeps prior habit check-ins when merging food and supplement logs', () => {
    const current = defaultDailyState()
    current.dailyLogs = [{ date: '2026-12-20', kind: 'rest', checkedIds: ['habit-water'] }]
    current.foodLogs = [
      {
        date: '2026-12-20',
        entries: [
          {
            id: 'entry-1',
            presetId: 'food-chicken',
            name: '鸡胸肉',
            grams: 150,
            kcalPer100g: 165,
            proteinPer100g: 31,
            carbsPer100g: 0,
            fatPer100g: 3.6,
          },
        ],
      },
    ]
    const merged = mergeDailyImport(current, {
      dailyLogs: [{ date: '2026-12-20', kind: 'rest', checkedIds: ['habit-water', 'habit-meal-1'] }],
      foodLogs: [
        {
          date: '2026-12-21',
          entries: [
            {
              id: 'entry-2',
              presetId: 'food-rice',
              name: '熟米饭',
              grams: 150,
              kcalPer100g: 116,
              proteinPer100g: 2.6,
              carbsPer100g: 25.9,
              fatPer100g: 0.3,
            },
          ],
        },
      ],
      supplementLogs: [{ date: '2026-12-21', checkedIds: ['supp-creatine'] }],
    })
    expect(merged.dailyLogs[0]?.checkedIds).toEqual(['habit-water', 'habit-meal-1'])
    expect(merged.foodLogs.map((item) => item.date)).toEqual(['2026-12-20', '2026-12-21'])
    expect(merged.supplementLogs[0]?.checkedIds).toEqual(['supp-creatine'])
  })

  it('migrates stored v18 default meals and can restore the latest template', () => {
    const catalog = defaultFoodPresets()
    const migrated = parseDailyState(
      {
        foodPresets: catalog,
        mealPresets: v18DefaultMealPresets(catalog),
        nutrition: { mealTimes: { breakfast: '10:00', lunch: '13:00', dinner: '17:00', dinnerFinishBy: '18:00' } },
      },
      true,
    )
    expect(migrated.mealPresets.breakfast.find((item) => item.presetId === 'food-oats')?.grams).toBe(40)
    expect(migrated.nutrition.mealTimes.lunch).toBe('14:00')
    expect(migrated.nutrition.mealTimes.dinner).toBe('17:30')
    const restored = restoreLatestMealDefaults(
      { ...migrated, mealPresets: v18DefaultMealPresets(catalog) },
      '2027-01-01',
      'training',
    )
    expect(restored.mealPresets.dinnerTraining.some((item) => item.name === '鱼柳')).toBe(true)
    expect(restored.supplementItems.some((item) => item.name === 'α-硫辛酸')).toBe(true)
  })
})
