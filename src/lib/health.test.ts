import { describe, expect, it } from 'vitest'
import {
  buildRecoveryGuidance,
  formatHealthValue,
  mergeHealthLogs,
  parseHealthImportJson,
  parseHealthLog,
  parseHealthLogs,
  roundHealthValue,
} from './health'

const SNAPSHOT = `{
  "healthLogs": [
    { "date": "2026-12-16", "sleepHours": 7.4, "restingHr": 54, "steps": 8000, "mindfulMinutes": 8 },
    { "date": "2026-12-17", "sleepHours": 7.1, "restingHr": 55, "steps": 7600, "mindfulMinutes": 10 },
    { "date": "2026-12-18", "sleepHours": 7.3, "restingHr": 54, "steps": 8100, "mindfulMinutes": 6 },
    { "date": "2026-12-19", "sleepHours": 7.0, "restingHr": 55, "steps": 7900, "mindfulMinutes": 8 },
    { "date": "2026-12-20", "sleepHours": 7.2, "restingHr": 54, "steps": 8200, "mindfulMinutes": 10 },
    { "date": "2026-12-21", "sleepHours": 5.6, "restingHr": 55, "steps": 6400, "mindfulMinutes": 0 },
    { "date": "2026-12-22", "sleepHours": 5.4, "restingHr": 61, "hrv": 40, "steps": 5100, "activeKcal": 280, "mindfulMinutes": 0 }
  ]
}`

describe('health snapshot import', () => {
  it('accepts object, array, and backup-shaped JSON', () => {
    expect(parseHealthImportJson(SNAPSHOT)).toHaveLength(7)
    expect(parseHealthImportJson(JSON.stringify(JSON.parse(SNAPSHOT).healthLogs))).toHaveLength(7)
    expect(
      parseHealthImportJson(
        JSON.stringify({ version: 1, workouts: [], healthLogs: JSON.parse(SNAPSHOT).healthLogs }),
      ),
    ).toHaveLength(7)
  })

  it('merges by date without dropping earlier fields', () => {
    const current = parseHealthLogs([
      { date: '2026-12-22', sleepHours: 7.2, restingHr: 55, steps: 8200 },
    ])
    const merged = mergeHealthLogs(current, parseHealthLogs([{ date: '2026-12-22', hrv: 48 }]))
    expect(merged).toHaveLength(1)
    expect(merged[0]?.sleepHours).toBe(7.2)
    expect(merged[0]?.hrv).toBe(48)
  })

  it('accepts Apple Health alias fields and keeps morning weight / VO2 max', () => {
    const logs = parseHealthImportJson(
      JSON.stringify({
        healthLogs: [
          {
            date: '2026-12-22T08:00:00',
            sleep: 7.1,
            restingHeartRate: 54,
            heartRateVariability: 46,
            stepCount: 9000,
            bodyMass: 70.2,
            vo2max: 38.5,
            respiratoryRate: 14.5,
            deep: 88,
            rem: 100,
            awake: 18,
            spo2: 0.97,
            exerciseMin: 40,
          },
        ],
      }),
    )
    expect(logs).toHaveLength(1)
    expect(logs[0]?.sleepHours).toBe(7.1)
    expect(logs[0]?.restingHr).toBe(54)
    expect(logs[0]?.hrv).toBe(46)
    expect(logs[0]?.steps).toBe(9000)
    expect(logs[0]?.morningWeightKg).toBe(70.2)
    expect(logs[0]?.vo2Max).toBe(38.5)
    expect(logs[0]?.respiratoryRate).toBe(14.5)
    expect(logs[0]?.deepSleepMinutes).toBe(88)
    expect(logs[0]?.remSleepMinutes).toBe(100)
    expect(logs[0]?.awakeMinutes).toBe(18)
    expect(logs[0]?.spo2).toBe(97)
    expect(logs[0]?.exerciseMinutes).toBe(40)
  })

  it('rounds long Apple Health floats on import so stored values stay display-clean', () => {
    const log = parseHealthLog({
      date: '2026-12-28',
      sleepHours: 9.333333,
      restingHr: 52.4,
      hrv: 36.82562030527057,
      respiratoryRate: 14.46,
      spo2: 97.84,
      vo2Max: 40.43,
      steps: 8200.7,
      activeKcal: 419.6,
      morningWeightKg: 81.44,
    })
    expect(log?.sleepHours).toBe(9.3)
    expect(log?.restingHr).toBe(52)
    expect(log?.hrv).toBe(36.8)
    expect(log?.respiratoryRate).toBe(14.5)
    expect(log?.spo2).toBe(97.8)
    expect(log?.vo2Max).toBe(40.4)
    expect(log?.steps).toBe(8201)
    expect(log?.activeKcal).toBe(420)
    expect(log?.morningWeightKg).toBe(81.4)
  })
})

describe('daily health number formatting', () => {
  it('formats already-stored long floats without requiring a re-sync', () => {
    expect(formatHealthValue('restingHr', 52.4)).toBe('52')
    expect(formatHealthValue('hrv', 36.82562030527057)).toBe('36.8')
    expect(formatHealthValue('hrv', 40)).toBe('40')
    expect(formatHealthValue('respiratoryRate', 14.46)).toBe('14.5')
    expect(formatHealthValue('vo2Max', 40.43)).toBe('40.4')
    expect(formatHealthValue('sleepHours', 9.333333)).toBe('9.3')
    expect(formatHealthValue('spo2', 98)).toBe('98')
    expect(formatHealthValue('spo2', 97.84)).toBe('97.8')
    expect(formatHealthValue('steps', 8200.7)).toBe('8201')
    expect(formatHealthValue('activeKcal', 419.6)).toBe('420')
    expect(formatHealthValue('morningWeightKg', 81.44)).toBe('81.4')
    expect(roundHealthValue('hrv', 36.82562030527057)).toBe(36.8)
  })

  it('rounds 7-day chart points built from unrounded logs', () => {
    const logs = [
      {
        date: '2026-12-28',
        sleepHours: 9.333333,
        deepSleepMinutes: null,
        remSleepMinutes: null,
        awakeMinutes: null,
        restingHr: 52.4,
        hrv: 36.82562030527057,
        respiratoryRate: 14.46,
        spo2: 97.84,
        steps: 8200.7,
        activeKcal: 419.6,
        exerciseMinutes: null,
        mindfulMinutes: null,
        energy: null,
        morningWeightKg: 81.44,
        vo2Max: 40.43,
      },
    ]
    const guidance = buildRecoveryGuidance(logs, '2026-12-28', 'training')
    expect(guidance.hrvPoints[0]?.value).toBe(36.8)
    expect(guidance.vo2Points[0]?.value).toBe(40.4)
    expect(guidance.hrPoints[0]?.value).toBe(52)
    expect(guidance.sleepPoints[0]?.value).toBe(9.3)
    expect(guidance.weightPoints[0]?.value).toBe(81.4)
    expect(guidance.averages.hrv).toBe(36.8)
    expect(guidance.averages.vo2Max).toBe(40.4)
  })
})

describe('7-day recovery guidance', () => {
  it('flags low recovery after two short nights and elevated resting heart rate', () => {
    const guidance = buildRecoveryGuidance(parseHealthImportJson(SNAPSHOT), '2026-12-22', 'training')
    expect(guidance.status).toBe('low')
    expect(guidance.statusLabel).toBe('恢复偏低')
    expect(guidance.note).toContain('近 7 日趋势')
    expect(guidance.training).toContain('20%')
    expect(guidance.training).toContain('RIR 2–3')
    expect(guidance.diet).toContain('训练日')
    expect(guidance.diet).toContain('肌酸')
    expect(guidance.evening).toContain('呼吸')
    expect(guidance.sleepPoints).toHaveLength(7)
    expect(guidance.hrPoints).toHaveLength(7)
  })

  it('gives a green light when the 7-day trend is steady', () => {
    const logs = parseHealthLogs([
      { date: '2026-12-16', sleepHours: 7.4, restingHr: 54, mindfulMinutes: 8 },
      { date: '2026-12-17', sleepHours: 7.3, restingHr: 54, mindfulMinutes: 8 },
      { date: '2026-12-18', sleepHours: 7.5, restingHr: 53, mindfulMinutes: 10 },
      { date: '2026-12-19', sleepHours: 7.2, restingHr: 54, mindfulMinutes: 8 },
      { date: '2026-12-20', sleepHours: 7.4, restingHr: 54, mindfulMinutes: 9 },
      { date: '2026-12-21', sleepHours: 7.3, restingHr: 55, mindfulMinutes: 8 },
      { date: '2026-12-22', sleepHours: 7.6, restingHr: 54, mindfulMinutes: 10, energy: 4 },
    ])
    const guidance = buildRecoveryGuidance(logs, '2026-12-22', 'rest')
    expect(guidance.status).toBe('good')
    expect(guidance.statusLabel).toBe('恢复良好')
    expect(guidance.training).toContain('渐进超负荷')
    expect(guidance.diet).toContain('休息日')
    expect(guidance.diet).toContain('偏低碳水')
  })

  it('asks to keep RIR 2-3 when 7-day average sleep is under 6.5 hours', () => {
    const logs = parseHealthLogs([
      { date: '2026-12-16', sleepHours: 6.2, restingHr: 56 },
      { date: '2026-12-17', sleepHours: 6.1, restingHr: 56 },
      { date: '2026-12-18', sleepHours: 6.3, restingHr: 55 },
      { date: '2026-12-19', sleepHours: 6.0, restingHr: 56 },
      { date: '2026-12-20', sleepHours: 6.4, restingHr: 55 },
      { date: '2026-12-21', sleepHours: 6.2, restingHr: 56 },
      { date: '2026-12-22', sleepHours: 6.3, restingHr: 56 },
    ])
    const guidance = buildRecoveryGuidance(logs, '2026-12-22', 'training')
    expect(guidance.averages.sleepHours).toBeLessThan(6.5)
    expect(guidance.training).toContain('RIR 2–3')
    expect(guidance.training).toContain('不冲力竭')
  })
})
