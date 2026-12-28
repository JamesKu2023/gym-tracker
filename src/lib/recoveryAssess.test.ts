import { describe, expect, it } from 'vitest'
import { parseHealthLogs } from './health'
import { assessTodayRecovery, buildDailyTriadGuidance, TODAY_RECOVERY_BADGES } from './recoveryAssess'

describe('today recovery assessment', () => {
  it('returns a full-status badge when 7-day metrics stay steady', () => {
    const logs = parseHealthLogs([
      { date: '2026-12-22', sleepHours: 7.4, restingHr: 54, hrv: 50, respiratoryRate: 14 },
      { date: '2026-12-23', sleepHours: 7.3, restingHr: 54, hrv: 49, respiratoryRate: 14 },
      { date: '2026-12-24', sleepHours: 7.5, restingHr: 53, hrv: 51, respiratoryRate: 15 },
      { date: '2026-12-25', sleepHours: 7.2, restingHr: 54, hrv: 50, respiratoryRate: 14 },
      { date: '2026-12-26', sleepHours: 7.4, restingHr: 54, hrv: 48, respiratoryRate: 14 },
      { date: '2026-12-27', sleepHours: 7.3, restingHr: 55, hrv: 50, respiratoryRate: 15 },
      { date: '2026-12-28', sleepHours: 7.6, restingHr: 54, hrv: 51, respiratoryRate: 14 },
    ])
    const result = assessTodayRecovery(logs, '2026-12-28')
    expect(result.level).toBe('full')
    expect(result.badge).toBe(TODAY_RECOVERY_BADGES.full)
    expect(result.baseline).toBe('seven-day')
    expect(result.respiratoryRate).toBe(14)
  })

  it('flags tight recovery when sleep, resting heart rate, or HRV slip', () => {
    const logs = parseHealthLogs([
      { date: '2026-12-22', sleepHours: 7.4, restingHr: 54, hrv: 50, respiratoryRate: 14 },
      { date: '2026-12-23', sleepHours: 7.3, restingHr: 54, hrv: 49, respiratoryRate: 14 },
      { date: '2026-12-24', sleepHours: 7.5, restingHr: 53, hrv: 51, respiratoryRate: 14 },
      { date: '2026-12-25', sleepHours: 7.2, restingHr: 54, hrv: 50, respiratoryRate: 14 },
      { date: '2026-12-26', sleepHours: 7.4, restingHr: 54, hrv: 50, respiratoryRate: 14 },
      { date: '2026-12-27', sleepHours: 7.3, restingHr: 55, hrv: 49, respiratoryRate: 14 },
      { date: '2026-12-28', sleepHours: 5.6, restingHr: 61, hrv: 40, respiratoryRate: 18 },
    ])
    const result = assessTodayRecovery(logs, '2026-12-28')
    expect(result.level).toBe('tight')
    expect(result.badge).toBe(TODAY_RECOVERY_BADGES.tight)
    expect(result.advice).toContain('10–20%')
    expect(result.reasons.some((item) => item.includes('睡眠'))).toBe(true)
    expect(result.reasons.some((item) => item.includes('静息心率'))).toBe(true)
    expect(result.reasons.some((item) => item.includes('HRV'))).toBe(true)
  })

  it('uses general reference ranges when only one day of data exists', () => {
    const good = assessTodayRecovery(
      parseHealthLogs([{ date: '2026-12-28', sleepHours: 7.4, restingHr: 56, respiratoryRate: 14 }]),
      '2026-12-28',
    )
    expect(good.baseline).toBe('reference')
    expect(good.level).toBe('full')
    expect(good.badge).toBe(TODAY_RECOVERY_BADGES.full)

    const tight = assessTodayRecovery(
      parseHealthLogs([{ date: '2026-12-28', sleepHours: 5.5, restingHr: 72, respiratoryRate: 21 }]),
      '2026-12-28',
    )
    expect(tight.baseline).toBe('reference')
    expect(tight.level).toBe('tight')
    expect(tight.respiratoryRate).toBe(21)
  })

  it('does not throw when metrics are missing', () => {
    const empty = assessTodayRecovery([], '2026-12-28')
    expect(empty.level).toBeNull()
    expect(empty.badge).toBe('暂无评估')

    const partial = assessTodayRecovery(
      parseHealthLogs([{ date: '2026-12-28', steps: 8000 }]),
      '2026-12-28',
    )
    expect(partial.level).toBe('full')
    expect(partial.steps).toBe(8000)
  })
})

describe('daily triad guidance', () => {
  it('builds workout, diet, and sleep reminders from a full metric day', () => {
    const logs = parseHealthLogs([
      {
        date: '2026-12-28',
        sleepHours: 7.2,
        deepSleepMinutes: 90,
        remSleepMinutes: 110,
        awakeMinutes: 22,
        restingHr: 56,
        hrv: 48,
        respiratoryRate: 14,
        spo2: 98,
        vo2Max: 38,
        steps: 8000,
        activeKcal: 420,
        exerciseMinutes: 45,
        morningWeightKg: 70,
      },
    ])
    const guidance = buildDailyTriadGuidance(logs, '2026-12-28')
    expect(guidance.workout).toContain('60–80 分钟')
    expect(guidance.diet).toContain('进食窗口')
    expect(guidance.sleep).toContain('00:00 前入睡')
    expect(guidance.assessment.spo2).toBe(98)
    expect(guidance.assessment.remSleepMinutes).toBe(110)
  })

  it('warns on low SpO2, long night waking, and a previous long workout', () => {
    const logs = parseHealthLogs([
      { date: '2026-12-27', exerciseMinutes: 120, sleepHours: 7.1, restingHr: 55 },
      {
        date: '2026-12-28',
        sleepHours: 6.4,
        deepSleepMinutes: 42,
        awakeMinutes: 55,
        restingHr: 56,
        spo2: 93,
        steps: 4200,
        activeKcal: 180,
      },
    ])
    const guidance = buildDailyTriadGuidance(logs, '2026-12-28')
    expect(guidance.level).toBe('tight')
    expect(guidance.workout).toContain('血氧偏低')
    expect(guidance.diet).toContain('16:8')
    expect(guidance.sleep).toContain('23:30 前入睡')
    expect(guidance.assessment.reasons.some((item) => item.includes('血氧'))).toBe(true)
    expect(guidance.assessment.reasons.some((item) => item.includes('前日锻炼'))).toBe(true)
  })
})
