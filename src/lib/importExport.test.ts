import { describe, expect, it } from 'vitest'
import type { Workout } from '../types'
import {
  buildExportPayload,
  mergeWorkoutsById,
  parseImportJson,
  replaceWorkouts,
  smartMergeWorkouts,
  workoutCoverage,
} from './importExport'
import { defaultDailyState } from './daily'

const SAMPLE = `{
  "version": 1,
  "exportedAt": "2026-12-21T19:30:00+08:00",
  "workouts": [
    {
      "id": "w-2026-12-18-chest",
      "date": "2026-12-18",
      "muscleGroup": "胸",
      "durationMinutes": 60,
      "cardioNote": "快走20分钟",
      "bodyWeightKg": 81.4,
      "notes": "肩无不适",
      "exercises": [
        {
          "id": "ex-1",
          "name": "杠铃卧推",
          "equipment": "",
          "mode": "barbell",
          "sets": [
            { "weightKg": 50, "reps": 10, "rir": 2, "completed": true }
          ]
        }
      ]
    }
  ]
}`

describe('JSON import deduplication', () => {
  it('parses the version 1 schema', () => {
    const payload = parseImportJson(SAMPLE)
    expect(payload.version).toBe(1)
    expect(payload.workouts).toHaveLength(1)
    expect(payload.workouts[0]?.id).toBe('w-2026-12-18-chest')
    expect(payload.workouts[0]?.exercises[0]?.sets[0]?.weightKg).toBe(50)
    expect(payload.workouts[0]?.exercises[0]?.restSeconds).toBeUndefined()
  })

  it('keeps optional restSeconds when present and ignores missing values', () => {
    const withRest = SAMPLE.replace(
      '"mode": "barbell"',
      '"mode": "barbell", "restSeconds": 150',
    )
    const payload = parseImportJson(withRest)
    expect(payload.workouts[0]?.exercises[0]?.restSeconds).toBe(150)
  })

  it('does not duplicate workouts when the same file is imported twice', () => {
    const incoming = parseImportJson(SAMPLE).workouts
    const first = mergeWorkoutsById([], incoming)
    expect(first.added).toBe(1)
    expect(first.workouts).toHaveLength(1)

    const second = mergeWorkoutsById(first.workouts, incoming)
    expect(second.added).toBe(0)
    expect(second.skipped).toBe(1)
    expect(second.workouts).toHaveLength(1)
    expect(second.workouts[0]?.id).toBe('w-2026-12-18-chest')
  })

  it('adds only unseen ids during merge', () => {
    const existing: Workout[] = parseImportJson(SAMPLE).workouts
    const extra: Workout = {
      ...existing[0]!,
      id: 'w-2026-12-19-back',
      date: '2026-12-19',
      muscleGroup: '背',
    }
    const merged = mergeWorkoutsById(existing, [...existing, extra])
    expect(merged.added).toBe(1)
    expect(merged.skipped).toBe(1)
    expect(merged.workouts.map((workout) => workout.id).sort()).toEqual([
      'w-2026-12-18-chest',
      'w-2026-12-19-back',
    ])
  })

  it('still accepts older workout-only exports', () => {
    const payload = parseImportJson(SAMPLE)
    expect(payload.habits).toBeUndefined()
    expect(payload.dailyLogs).toBeUndefined()
    expect(payload.measurements).toBeUndefined()
  })

  it('round-trips daily checklist, measurements, goals, and health logs', () => {
    const daily = defaultDailyState()
    daily.dailyLogs = [{ date: '2026-12-22', kind: 'rest', checkedIds: ['habit-water'] }]
    daily.measurements = [
      { id: 'm-week-1', date: '2026-12-22', weightKg: 70, waistCm: 80, hipCm: 98, note: '晨起空腹' },
    ]
    daily.goals = { targetWeightKg: 68, targetWaistCm: 78 }
    daily.healthLogs = [
      {
        date: '2026-12-22',
        sleepHours: 7.2,
        restingHr: 55,
        hrv: 48,
        steps: 8200,
        activeKcal: 450,
        mindfulMinutes: 10,
        energy: 4,
        morningWeightKg: null,
        vo2Max: null,
        deepSleepMinutes: null,
        remSleepMinutes: null,
        awakeMinutes: null,
        respiratoryRate: null,
        spo2: null,
        exerciseMinutes: null,
      },
    ]
    const payload = buildExportPayload(parseImportJson(SAMPLE).workouts, new Date('2026-12-22T08:00:00'), daily)
    const parsed = parseImportJson(JSON.stringify(payload))
    expect(parsed.workouts).toHaveLength(1)
    expect(parsed.habits?.some((item) => item.id === 'habit-water')).toBe(true)
    expect(parsed.dailyLogs?.[0]?.checkedIds).toEqual(['habit-water'])
    expect(parsed.measurements?.[0]?.hipCm).toBe(98)
    expect(parsed.goals?.targetWaistCm).toBe(78)
    expect(parsed.healthLogs?.[0]?.sleepHours).toBe(7.2)
    expect(JSON.stringify(parsed)).not.toContain('phoneCleanup')
  })

  it('round-trips food logs, supplements, and nutrition settings', () => {
    const daily = defaultDailyState()
    daily.foodLogs = [
      {
        date: '2026-12-22',
        entries: [
          {
            id: 'entry-1',
            presetId: 'food-chicken',
            name: '鸡胸肉(生重)',
            grams: 180,
            kcalPer100g: 165,
            proteinPer100g: 31,
            carbsPer100g: 0,
            fatPer100g: 3.6,
          },
        ],
      },
    ]
    daily.supplementLogs = [{ date: '2026-12-22', checkedIds: ['supp-fish-oil'] }]
    daily.nutrition = { ...daily.nutrition, goalMode: 'cut', targetDeltaKcal: 350, baseExpenditureOverride: 2100 }
    const payload = buildExportPayload(parseImportJson(SAMPLE).workouts, new Date('2026-12-22T08:00:00'), daily)
    const parsed = parseImportJson(JSON.stringify(payload))
    expect(parsed.foodLogs?.[0]?.entries[0]?.grams).toBe(180)
    expect(parsed.supplementLogs?.[0]?.checkedIds).toEqual(['supp-fish-oil'])
    expect(parsed.nutrition?.goalMode).toBe('cut')
    expect(parsed.nutrition?.baseExpenditureOverride).toBe(2100)
    expect(parsed.foodPresets?.some((item) => item.name === '鸡胸肉(生重)')).toBe(true)
  })

  it('smart-merges missing history by id or date+muscle group without overwriting', () => {
    const existing = parseImportJson(SAMPLE).workouts
    const missing: Workout = {
      ...existing[0]!,
      id: 'w-chatgpt-back',
      date: '2026-12-10',
      muscleGroup: '背',
      notes: '补录历史',
    }
    const sameDayDifferentId: Workout = {
      ...existing[0]!,
      id: 'w-other-id-same-day',
      notes: '不应覆盖已有记录',
    }
    const merged = smartMergeWorkouts(existing, [missing, sameDayDifferentId, existing[0]!])
    expect(merged.added).toBe(1)
    expect(merged.skipped).toBe(2)
    expect(merged.workouts).toHaveLength(2)
    expect(merged.workouts.find((workout) => workout.id === 'w-2026-12-18-chest')?.notes).toBe('肩无不适')
    expect(merged.workouts.some((workout) => workout.id === 'w-chatgpt-back')).toBe(true)
  })

  it('summarizes stored workout count and date range', () => {
    const workouts = parseImportJson(SAMPLE).workouts
    expect(workoutCoverage([]).label).toBe('共 0 次 · 暂无日期范围')
    expect(workoutCoverage(workouts).label).toBe('共 1 次 · 2026-12-18 至 2026-12-18')
    expect(replaceWorkouts(workouts)).toHaveLength(1)
  })
})
