import { describe, expect, it } from 'vitest'
import { LIBRARY_GROUPS } from '../types'
import { canonicalExerciseName, EXERCISE_LIBRARY, findLibraryExercise, searchLibrary } from './exercises'

describe('exercise library', () => {
  it('contains at least 60 common gym movements across all groups', () => {
    expect(EXERCISE_LIBRARY.length).toBeGreaterThanOrEqual(60)
    for (const group of LIBRARY_GROUPS) {
      expect(EXERCISE_LIBRARY.some((item) => item.group === group)).toBe(true)
    }
    const names = EXERCISE_LIBRARY.map((item) => item.name)
    for (const required of [
      '杠铃卧推',
      '上斜哑铃卧推',
      '龙门架夹胸',
      '蝴蝶机夹胸',
      '自重引体向上',
      '坐姿划船',
      '高位下拉',
      '杠铃划船',
      '反向蝴蝶机',
      '杠铃深蹲',
      '倒蹬腿举',
      '坐姿腿弯举',
      '坐姿腿屈伸',
      '站姿提踵',
      '哑铃推举',
      '哑铃侧平举',
      '绳索面拉',
      '哑铃弯举',
      '绳索三头下压',
      '卷腹',
      '平板支撑',
      '坡度快走',
    ]) {
      expect(names).toContain(required)
    }
  })

  it('filters by keyword and muscle group', () => {
    expect(searchLibrary('卧推').every((item) => item.name.includes('卧推') || item.aliases.some((alias) => alias.includes('卧推')))).toBe(true)
    expect(searchLibrary('', '腿').every((item) => item.group === '腿')).toBe(true)
    expect(searchLibrary('面拉', '肩').map((item) => item.name)).toContain('绳索面拉')
    expect(searchLibrary('不存在的动作xyz')).toHaveLength(0)
  })

  it('resolves common aliases to the library entry', () => {
    expect(findLibraryExercise('自重引体')?.name).toBe('自重引体向上')
    expect(findLibraryExercise('腿举')?.name).toBe('倒蹬腿举')
    expect(findLibraryExercise('蝴蝶机')?.name).toBe('蝴蝶机夹胸')
    expect(findLibraryExercise('杠铃颈后深蹲')?.name).toBe('杠铃深蹲')
    expect(findLibraryExercise('45°腿举')?.name).toBe('倒蹬腿举')
    expect(findLibraryExercise('杠铃俯身划船')?.name).toBe('杠铃划船')
    expect(findLibraryExercise('平板杠铃卧推')?.name).toBe('杠铃卧推')
    expect(findLibraryExercise('中立握引体向上')?.name).toBe('自重引体向上')
    expect(findLibraryExercise('中立握负重引体向上')?.name).toBe('负重引体向上')
    expect(findLibraryExercise('坐姿哑铃推肩')?.name).toBe('哑铃推举')
  })

  it('canonicalizes equivalent names and leaves unknown names trimmed', () => {
    expect(canonicalExerciseName(' 杠铃颈后深蹲 ')).toBe('杠铃深蹲')
    expect(canonicalExerciseName('深蹲')).toBe('杠铃深蹲')
    expect(canonicalExerciseName('自定义动作甲')).toBe('自定义动作甲')
    expect(canonicalExerciseName('  自定义动作甲  ')).toBe('自定义动作甲')
  })

  it('keeps library names and aliases unique so variants cannot collide', () => {
    const seen = new Map<string, string>()
    for (const exercise of EXERCISE_LIBRARY) {
      for (const label of [exercise.name, ...exercise.aliases]) {
        const key = label.trim().toLowerCase().replace(/\s+/g, '')
        const owner = seen.get(key)
        expect(owner, `${label} is claimed by both ${owner} and ${exercise.name}`).toBeUndefined()
        seen.set(key, exercise.name)
      }
    }
  })

  it('does not treat distinct movement variants as aliases of each other', () => {
    expect(findLibraryExercise('泽奇深蹲')).toBeUndefined()
    expect(findLibraryExercise('上斜杠铃卧推')?.name).toBe('上斜杠铃卧推')
    expect(findLibraryExercise('俯卧腿弯举')?.name).toBe('俯卧腿弯举')
    expect(findLibraryExercise('前蹲')?.name).toBe('前蹲')
    expect(canonicalExerciseName('泽奇深蹲')).toBe('泽奇深蹲')
    expect(canonicalExerciseName('上斜杠铃卧推')).not.toBe(canonicalExerciseName('平板杠铃卧推'))
    expect(canonicalExerciseName('俯卧腿弯举')).not.toBe(canonicalExerciseName('坐姿腿弯举'))
  })

  it('stores a dedicated rest tier on every library movement', () => {
    expect(EXERCISE_LIBRARY).toHaveLength(68)
    expect(EXERCISE_LIBRARY.every((item) => item.restSeconds > 0 && item.restLabel.length > 0)).toBe(true)
    expect(EXERCISE_LIBRARY.find((item) => item.name === '杠铃深蹲')?.restSeconds).toBe(180)
    expect(EXERCISE_LIBRARY.find((item) => item.name === '蝴蝶机夹胸')?.restSeconds).toBe(60)
  })
})
