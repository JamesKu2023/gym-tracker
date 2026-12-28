import { describe, expect, it } from 'vitest'
import { TEMPLATES } from './templates'
import {
  durationMinutesFromElapsed,
  formatMmSs,
  formatOvertime,
  formatSessionClock,
  recommendRest,
  remainingSeconds,
  resolveRestSeconds,
  restProgress,
} from './rest'
import {
  pauseSessionClock,
  resumeSessionClock,
  sessionElapsedMs,
  startSessionClock,
} from './sessionClock'

describe('per-exercise rest recommendations', () => {
  it('maps heavy compound lifts to 180 seconds', () => {
    for (const name of [
      '深蹲',
      '杠铃颈后深蹲',
      '泽奇深蹲',
      '硬拉',
      '罗马尼亚硬拉',
      '平板杠铃卧推',
      '杠铃卧推',
      '负重引体',
      '引体向上',
      '杠铃划船',
      '杠铃深蹲',
      '自重引体',
    ]) {
      const rec = recommendRest(name)
      expect(rec.tier).toBe('heavy')
      expect(rec.defaultSeconds).toBe(180)
      expect(rec.rangeLabel).toBe('2.5–3 分钟')
    }
  })

  it('maps medium compounds and machines to 120 seconds', () => {
    for (const name of [
      '上斜哑铃卧推',
      '坐姿哑铃推肩',
      '哑铃推举',
      '高位下拉',
      '坐姿划船',
      '单臂哑铃划船',
      '腿举',
      '倒蹬',
      '箭步蹲',
      '腿弯举',
      '器械推胸',
    ]) {
      const rec = recommendRest(name)
      expect(rec.tier).toBe('medium')
      expect(rec.defaultSeconds).toBe(120)
      expect(rec.rangeLabel).toBe('1.5–2 分钟')
    }
  })

  it('maps isolation and small-muscle work to 75 seconds', () => {
    for (const name of [
      '哑铃侧平举',
      '绳索侧平举',
      '单臂绳索侧平举',
      '蝴蝶机夹胸',
      '反向蝴蝶机',
      '俯身反向飞鸟',
      '绳索面拉',
      '腿屈伸',
      '二头弯举',
      '三头下压',
      '直臂下压',
      '提踵',
      '龙门架夹胸',
      '蝴蝶机',
    ]) {
      const rec = recommendRest(name)
      expect(rec.tier).toBe('isolation')
      expect(rec.defaultSeconds).toBe(75)
      expect(rec.rangeLabel).toBe('60–90 秒')
    }
  })

  it('classifies every built-in template exercise', () => {
    const expected: Record<string, number> = {
      杠铃卧推: 180,
      上斜哑铃卧推: 120,
      龙门架夹胸: 75,
      蝴蝶机夹胸: 75,
      自重引体向上: 180,
      杠铃划船: 180,
      高位下拉: 120,
      反向蝴蝶机: 75,
      哑铃推举: 120,
      哑铃侧平举: 75,
      绳索面拉: 75,
      俯身反向飞鸟: 75,
      杠铃深蹲: 180,
      倒蹬腿举: 120,
      坐姿腿弯举: 90,
      站姿提踵: 75,
    }
    for (const exercises of Object.values(TEMPLATES)) {
      for (const exercise of exercises) {
        expect(resolveRestSeconds(exercise)).toBe(expected[exercise.name])
      }
    }
  })

  it('falls back for unrecognized custom names', () => {
    const rec = recommendRest('自定义动作甲')
    expect(rec.tier).toBe('fallback')
    expect(rec.defaultSeconds).toBe(90)
    expect(rec.rangeLabel).toBe('90–120 秒')
  })

  it('prefers a per-exercise restSeconds override', () => {
    expect(resolveRestSeconds({ name: '杠铃卧推', restSeconds: 150 })).toBe(150)
    expect(resolveRestSeconds({ name: '杠铃卧推' })).toBe(180)
  })

  it('does not treat incline dumbbell press as a heavy barbell press', () => {
    expect(recommendRest('上斜哑铃卧推').tier).toBe('medium')
    expect(recommendRest('杠铃划船').tier).toBe('heavy')
    expect(recommendRest('坐姿划船').tier).toBe('medium')
  })
})

describe('timestamp-based timer calculations', () => {
  it('computes remaining rest from Date.now-style timestamps', () => {
    const endsAt = 1_000_000
    expect(remainingSeconds(endsAt, 1_000_000 - 180_000)).toBe(180)
    expect(remainingSeconds(endsAt, 1_000_000 - 1)).toBe(1)
    expect(remainingSeconds(endsAt, 1_000_000)).toBe(0)
    expect(remainingSeconds(endsAt, 1_000_000 + 12_000)).toBe(0)
  })

  it('formats countdown, overtime, and session clocks', () => {
    expect(formatMmSs(180)).toBe('03:00')
    expect(formatMmSs(75)).toBe('01:15')
    expect(formatOvertime(12_000)).toBe('+0:12')
    expect(formatSessionClock(12 * 60 * 1000 + 34 * 1000)).toBe('00:12:34')
  })

  it('computes rest progress from start and end timestamps', () => {
    expect(restProgress(0, 100_000, 0)).toBe(0)
    expect(restProgress(0, 100_000, 50_000)).toBe(0.5)
    expect(restProgress(0, 100_000, 120_000)).toBe(1)
  })

  it('keeps session elapsed time across pause and resume', () => {
    const started = startSessionClock('w-1', 1_000)
    expect(sessionElapsedMs(started, 6_000)).toBe(5_000)

    const paused = pauseSessionClock(started, 6_000)
    expect(sessionElapsedMs(paused, 20_000)).toBe(5_000)

    const resumed = resumeSessionClock(paused, 20_000)
    expect(sessionElapsedMs(resumed, 23_000)).toBe(8_000)
  })

  it('rounds elapsed session time to minutes with a 1 minute floor', () => {
    expect(durationMinutesFromElapsed(0)).toBe(0)
    expect(durationMinutesFromElapsed(20_000)).toBe(1)
    expect(durationMinutesFromElapsed(90_000)).toBe(2)
    expect(durationMinutesFromElapsed(45 * 60_000)).toBe(45)
  })
})
