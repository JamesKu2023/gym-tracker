import { describe, expect, it } from 'vitest'
import { parseHealthLogs } from './health'
import { assessTodayRecovery, TODAY_RECOVERY_BADGES } from './recoveryAssess'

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
