import { describe, expect, it } from 'vitest'
import { EXERCISE_LIBRARY } from './exercises'
import { TEMPLATES } from './templates'
import {
  durationMinutesFromElapsed,
  exerciseCompleteSpeech,
  formatMmSs,
  formatOvertime,
  formatSessionClock,
  nextIncompleteSetNumber,
  nextRestCue,
  recommendRest,
  remainingSeconds,
  resolveRestSeconds,
  restAdviceLabel,
  restDoneSpeech,
  restProgress,
  tenSecondSpeech,
} from './rest'
import {
  pauseSessionClock,
  resumeSessionClock,
  sessionElapsedMs,
  startSessionClock,
} from './sessionClock'

describe('per-exercise rest recommendations', () => {
  it('gives every library exercise its own rest seconds and tier label', () => {
    expect(EXERCISE_LIBRARY).toHaveLength(69)
    for (const exercise of EXERCISE_LIBRARY) {
      const rec = recommendRest(exercise.name)
      expect(rec.defaultSeconds).toBe(exercise.restSeconds)
      expect(rec.tier).toBe(exercise.restTier)
      expect(rec.label).toBe(exercise.restLabel)
      expect(resolveRestSeconds(exercise)).toBe(exercise.restSeconds)
      expect(restAdviceLabel(exercise)).toBe(`建议休 ${exercise.restSeconds}s · ${exercise.restLabel}`)
    }
  })

  it('uses 180 seconds for heavy lower-body compounds and 60 seconds for pec-deck isolation', () => {
    expect(recommendRest('杠铃深蹲').defaultSeconds).toBe(180)
    expect(recommendRest('杠铃深蹲').label).toBe('重型复合')
    expect(recommendRest('硬拉').defaultSeconds).toBe(180)
    expect(recommendRest('倒蹬腿举').defaultSeconds).toBe(180)
    expect(recommendRest('保加利亚分腿蹲').defaultSeconds).toBe(180)
    expect(recommendRest('蝴蝶机夹胸').defaultSeconds).toBe(60)
    expect(recommendRest('蝴蝶机').defaultSeconds).toBe(60)
    expect(recommendRest('蝴蝶机夹胸').label).toBe('孤立动作')
  })

  it('maps upper compounds, machines, isolation, and cardio to their own bands', () => {
    expect(recommendRest('杠铃卧推').defaultSeconds).toBe(150)
    expect(recommendRest('上斜哑铃卧推').defaultSeconds).toBe(120)
    expect(recommendRest('自重引体向上').defaultSeconds).toBe(150)
    expect(recommendRest('坐姿划船').defaultSeconds).toBe(120)
    expect(recommendRest('高位下拉').defaultSeconds).toBe(90)
    expect(recommendRest('器械推胸').defaultSeconds).toBe(90)
    expect(recommendRest('坐姿腿弯举').defaultSeconds).toBe(90)
    expect(recommendRest('坐姿腿屈伸').defaultSeconds).toBe(90)
    expect(recommendRest('哑铃侧平举').defaultSeconds).toBe(60)
    expect(recommendRest('卷腹').defaultSeconds).toBe(60)
    expect(recommendRest('坡度快走').tier).toBe('cardio')
    expect(recommendRest('坡度快走').defaultSeconds).toBe(45)
  })

  it('classifies every built-in template exercise from the library defaults', () => {
    for (const exercises of Object.values(TEMPLATES)) {
      for (const exercise of exercises) {
        expect(resolveRestSeconds(exercise)).toBe(recommendRest(exercise.name).defaultSeconds)
      }
    }
  })

  it('falls back for unrecognized custom names', () => {
    const rec = recommendRest('自定义动作甲')
    expect(rec.tier).toBe('fallback')
    expect(rec.defaultSeconds).toBe(90)
  })

  it('prefers a per-exercise restSeconds override', () => {
    expect(resolveRestSeconds({ name: '杠铃卧推', restSeconds: 90 })).toBe(90)
    expect(resolveRestSeconds({ name: '杠铃卧推' })).toBe(150)
  })
})

describe('rest countdown cues', () => {
  it('fires the 10-second warning once, then the done cue at zero', () => {
    expect(nextRestCue(11, false, false)).toBe('none')
    expect(nextRestCue(10, false, false)).toBe('ten')
    expect(nextRestCue(10, true, false)).toBe('none')
    expect(nextRestCue(1, true, false)).toBe('none')
    expect(nextRestCue(0, true, false)).toBe('done')
    expect(nextRestCue(0, true, true)).toBe('none')
  })

  it('does not start another rest when every set of the exercise is done', () => {
    expect(nextIncompleteSetNumber([{ completed: false }, { completed: false }, { completed: false }], 0)).toBe(2)
    expect(nextIncompleteSetNumber([{ completed: false }, { completed: false }, { completed: false }], 1)).toBe(3)
    expect(nextIncompleteSetNumber([{ completed: true }, { completed: true }, { completed: false }], 2)).toBeNull()
    expect(nextIncompleteSetNumber([{ completed: false }, { completed: true }, { completed: true }], 2)).toBe(1)
  })

  it('builds Chinese coach lines for warning, next set, and exercise completion', () => {
    expect(tenSecondSpeech()).toBe('还有十秒，准备下一组')
    expect(restDoneSpeech('杠铃深蹲', 3)).toBe('休息结束，开始第 3 组杠铃深蹲')
    expect(restDoneSpeech('杠铃深蹲', null)).toBe('这组练完了，这个动作全部完成！')
    expect(exerciseCompleteSpeech()).toContain('全部完成')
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
