import { describe, expect, it } from 'vitest'
import {
  DEFAULT_MAX_HR,
  DEFAULT_RESTING_HR,
  defaultHeartRateStages,
  estimateMaxHrFromAge,
  heartRateStages,
  resolveHrBaseline,
  scaleHrTarget,
} from './heartRate'
import { defaultNutritionSettings } from './nutrition'

describe('heart rate dashboard data', () => {
  it('keeps the 4-stage zones at the 54 / 176 baseline', () => {
    const stages = defaultHeartRateStages()
    expect(stages).toHaveLength(4)
    expect(stages[0]).toMatchObject({ title: '晨间空腹有氧', targetLow: 110, targetHigh: 120, redLine: 125 })
    expect(stages[1]).toMatchObject({ title: '练前热身有氧', targetLow: 115, targetHigh: 125, redLine: 130 })
    expect(stages[2]).toMatchObject({
      title: '无氧力量训练',
      targetLow: 130,
      targetHigh: 150,
      recoverLow: 110,
      recoverHigh: 120,
      redLine: 160,
    })
    expect(stages[3]).toMatchObject({ title: '练后稳态有氧', targetLow: 125, targetHigh: 135, redLine: 135 })
  })

  it('uses settings, then health RHR / age, then the generic baseline', () => {
    const settings = defaultNutritionSettings()
    expect(resolveHrBaseline(settings, [], '2027-01-01')).toMatchObject({
      restingHr: DEFAULT_RESTING_HR,
      maxHr: DEFAULT_MAX_HR,
      restingSource: 'default',
      maxSource: 'default',
    })
    expect(
      resolveHrBaseline(
        { ...settings, age: 40 },
        [
          {
            date: '2026-12-30',
            sleepHours: null,
            deepSleepMinutes: null,
            remSleepMinutes: null,
            awakeMinutes: null,
            restingHr: 58,
            hrv: null,
            respiratoryRate: null,
            spo2: null,
            steps: null,
            activeKcal: null,
            exerciseMinutes: null,
            mindfulMinutes: null,
            energy: null,
            morningWeightKg: null,
            vo2Max: null,
          },
        ],
        '2027-01-01',
      ),
    ).toMatchObject({
      restingHr: 58,
      maxHr: 180,
      restingSource: 'health',
      maxSource: 'age',
    })
    expect(resolveHrBaseline({ ...settings, restingHr: 52, maxHr: 178, age: 40 }, [], '2027-01-01')).toMatchObject({
      restingHr: 52,
      maxHr: 178,
      restingSource: 'settings',
      maxSource: 'settings',
    })
    expect(estimateMaxHrFromAge(44)).toBe(176)
  })

  it('scales zone targets when the baseline changes', () => {
    expect(scaleHrTarget(120, { restingHr: 54, maxHr: 176 })).toBe(120)
    const scaled = heartRateStages({ restingHr: 60, maxHr: 180 })
    expect(scaled[0]?.targetLow).toBeGreaterThan(110)
    expect(scaled[3]?.redLine).toBe(scaled[3]?.targetHigh)
  })
})
