import { describe, expect, it } from 'vitest'
import { parseHealthLogs } from './health'
import {
  applyHealthSync,
  collectHealthSyncParams,
  normalizeSleepHours,
  parseHealthSyncParams,
  stripHealthSyncFromUrl,
} from './healthSync'

describe('health sync URL parsing', () => {
  it('reads search params and defaults the date to today', () => {
    const parsed = parseHealthSyncParams(
      '?health_sync=1&sleep=7.2&rhr=56&hrv=48&resp=14&steps=8000',
      '',
      '2026-12-28',
    )
    expect(parsed?.date).toBe('2026-12-28')
    expect(parsed?.log?.sleepHours).toBe(7.2)
    expect(parsed?.log?.restingHr).toBe(56)
    expect(parsed?.log?.hrv).toBe(48)
    expect(parsed?.log?.respiratoryRate).toBe(14)
    expect(parsed?.log?.steps).toBe(8000)
    expect(parsed?.log?.deepSleepMinutes).toBeNull()
    expect(parsed?.log?.morningWeightKg).toBeNull()
  })

  it('reads hash params and prefers search values when both exist', () => {
    const hashOnly = parseHealthSyncParams('', '#health_sync=1&date=2026-12-27&sleep=432&resp=15', '2026-12-28')
    expect(hashOnly?.date).toBe('2026-12-27')
    expect(hashOnly?.log?.sleepHours).toBe(7.2)
    expect(hashOnly?.log?.respiratoryRate).toBe(15)

    const mixed = collectHealthSyncParams('?health_sync=1&rhr=54', '#health_sync=1&rhr=70&hrv=40')
    expect(mixed.get('rhr')).toBe('54')
    expect(mixed.get('hrv')).toBe('40')
  })

  it('treats sleep values above 24 as minutes and values up to 24 as hours', () => {
    expect(normalizeSleepHours(7.5)).toBe(7.5)
    expect(normalizeSleepHours(24)).toBe(24)
    expect(normalizeSleepHours(432)).toBe(7.2)
    expect(normalizeSleepHours(390)).toBe(6.5)
    const parsed = parseHealthSyncParams('?health_sync=1&sleep=450', '', '2026-12-28')
    expect(parsed?.log?.sleepHours).toBe(7.5)
  })

  it('keeps optional fields empty and still accepts a partial payload', () => {
    const parsed = parseHealthSyncParams('?health_sync=1&date=2026-12-28&steps=6400', '', '2026-12-20')
    expect(parsed?.log?.steps).toBe(6400)
    expect(parsed?.log?.sleepHours).toBeNull()
    expect(parsed?.log?.restingHr).toBeNull()
    expect(parsed?.error).toBeNull()
  })

  it('overwrites the same date without creating a duplicate record', () => {
    const current = parseHealthLogs([
      { date: '2026-12-28', sleepHours: 6.8, restingHr: 58, steps: 5000, respiratoryRate: 16 },
    ])
    const incoming = parseHealthSyncParams(
      '?health_sync=1&date=2026-12-28&sleep=7.4&rhr=55&hrv=50&resp=14&steps=8200',
      '',
      '2026-12-28',
    )?.log
    expect(incoming).toBeTruthy()
    const merged = applyHealthSync(current, incoming!)
    expect(merged).toHaveLength(1)
    expect(merged[0]?.sleepHours).toBe(7.4)
    expect(merged[0]?.restingHr).toBe(55)
    expect(merged[0]?.hrv).toBe(50)
    expect(merged[0]?.respiratoryRate).toBe(14)
    expect(merged[0]?.steps).toBe(8200)
  })

  it('parses the extra Apple Watch metrics and converts fractional SpO2 to percent', () => {
    const parsed = parseHealthSyncParams(
      '?health_sync=1&date=2026-12-28&sleep=7.2&deep=90&rem=110&awake=22&rhr=56&hrv=48&resp=14&spo2=0.98&vo2max=38&steps=8000&activeKcal=420&exerciseMin=45&weight=70',
      '',
      '2026-12-28',
    )
    expect(parsed?.log?.deepSleepMinutes).toBe(90)
    expect(parsed?.log?.remSleepMinutes).toBe(110)
    expect(parsed?.log?.awakeMinutes).toBe(22)
    expect(parsed?.log?.spo2).toBe(98)
    expect(parsed?.log?.vo2Max).toBe(38)
    expect(parsed?.log?.activeKcal).toBe(420)
    expect(parsed?.log?.exerciseMinutes).toBe(45)
    expect(parsed?.log?.morningWeightKg).toBe(70)

    const percent = parseHealthSyncParams('?health_sync=1&spo2=97', '', '2026-12-28')
    expect(percent?.log?.spo2).toBe(97)
  })

  it('rounds long Apple Health sync floats to display precision', () => {
    const parsed = parseHealthSyncParams(
      '?health_sync=1&date=2026-12-28&sleep=9.333333&rhr=52.4&hrv=36.82562030527057&resp=14.46&spo2=97.84&vo2max=40.43&steps=8200.7&activeKcal=419.6&weight=81.44',
      '',
      '2026-12-28',
    )
    expect(parsed?.log?.sleepHours).toBe(9.3)
    expect(parsed?.log?.restingHr).toBe(52)
    expect(parsed?.log?.hrv).toBe(36.8)
    expect(parsed?.log?.respiratoryRate).toBe(14.5)
    expect(parsed?.log?.spo2).toBe(97.8)
    expect(parsed?.log?.vo2Max).toBe(40.4)
    expect(parsed?.log?.steps).toBe(8201)
    expect(parsed?.log?.activeKcal).toBe(420)
    expect(parsed?.log?.morningWeightKg).toBe(81.4)
  })

  it('strips sync params from search and hash so refresh does not repeat the toast', () => {
    expect(
      stripHealthSyncFromUrl(
        'https://jamesku2023.github.io/gym-tracker/?health_sync=1&sleep=7.2&rhr=56&keep=1',
      ),
    ).toBe('/gym-tracker/?keep=1')
    expect(
      stripHealthSyncFromUrl('https://jamesku2023.github.io/gym-tracker/#health_sync=1&sleep=420&resp=14'),
    ).toBe('/gym-tracker/')
    expect(
      stripHealthSyncFromUrl(
        'https://jamesku2023.github.io/gym-tracker/?health_sync=1&wk_n=1&wk1_type=室内步行&wk1_dur=30',
      ),
    ).toBe('/gym-tracker/')
  })

  it('keeps the original daily health URL working and also reads watch workouts', () => {
    const parsed = parseHealthSyncParams(
      '?health_sync=1&date=2026-12-28&sleep=7.2&rhr=56&steps=8000&wk_n=1&wk1_type=室内步行&wk1_start=2026-12-28T18:00:00&wk1_end=2026-12-28T18:30:00&wk1_dur=30&wk1_kcal=180&wk1_dist=2.4&wk1_hr=118',
      '',
      '2026-12-28',
    )
    expect(parsed?.log?.sleepHours).toBe(7.2)
    expect(parsed?.workouts).toHaveLength(1)
    expect(parsed?.workouts[0]?.type).toBe('室内步行')
    expect(parsed?.workouts[0]?.durationMinutes).toBe(30)
    expect(parsed?.workouts[0]?.avgHr).toBe(118)
  })

  it('accepts slash dates and numeric values that include units', () => {
    const parsed = parseHealthSyncParams(
      '?health_sync=1&date=2026/12/28&sleep=7.2小时&steps=8,000步',
      '',
      '2026-12-20',
    )
    expect(parsed?.date).toBe('2026-12-28')
    expect(parsed?.log?.sleepHours).toBe(7.2)
    expect(parsed?.log?.steps).toBe(8000)
  })

  it('still accepts a health-only payload with no watch fields', () => {
    const parsed = parseHealthSyncParams('?health_sync=1&date=2026-12-28&steps=6400', '', '2026-12-20')
    expect(parsed?.log?.steps).toBe(6400)
    expect(parsed?.workouts).toEqual([])
    expect(parsed?.error).toBeNull()
  })
})
