import type { RestTierId } from '../types'
import { findLibraryExercise } from './exercises'

export type { RestTierId }

export interface RestRecommendation {
  tier: RestTierId
  label: string
  rangeLabel: string
  defaultSeconds: number
}

export const REST_PRESETS = [30, 45, 60, 75, 90, 120, 150, 180] as const

export const REST_TIERS: Record<RestTierId, RestRecommendation> = {
  lower_heavy: {
    tier: 'lower_heavy',
    label: '重型复合',
    rangeLabel: '3 分钟',
    defaultSeconds: 180,
  },
  upper_compound: {
    tier: 'upper_compound',
    label: '上肢复合',
    rangeLabel: '2–2.5 分钟',
    defaultSeconds: 150,
  },
  machine_medium: {
    tier: 'machine_medium',
    label: '中等复合',
    rangeLabel: '90 秒',
    defaultSeconds: 90,
  },
  isolation: {
    tier: 'isolation',
    label: '孤立动作',
    rangeLabel: '60–75 秒',
    defaultSeconds: 60,
  },
  cardio: {
    tier: 'cardio',
    label: '有氧连续',
    rangeLabel: '30–60 秒',
    defaultSeconds: 45,
  },
  fallback: {
    tier: 'fallback',
    label: '未识别动作',
    rangeLabel: '90 秒',
    defaultSeconds: 90,
  },
}

const TIER_KEYWORDS: Array<{ tier: RestTierId; keyword: string }> = [
  { tier: 'lower_heavy', keyword: '保加利亚分腿蹲' },
  { tier: 'lower_heavy', keyword: '罗马尼亚硬拉' },
  { tier: 'lower_heavy', keyword: '杠铃颈后深蹲' },
  { tier: 'lower_heavy', keyword: '倒蹬腿举' },
  { tier: 'lower_heavy', keyword: '哈克深蹲' },
  { tier: 'lower_heavy', keyword: '杠铃深蹲' },
  { tier: 'lower_heavy', keyword: '颈后深蹲' },
  { tier: 'lower_heavy', keyword: '前蹲' },
  { tier: 'lower_heavy', keyword: '深蹲' },
  { tier: 'lower_heavy', keyword: '硬拉' },
  { tier: 'lower_heavy', keyword: '腿举' },
  { tier: 'lower_heavy', keyword: '倒蹬' },
  { tier: 'upper_compound', keyword: '上斜哑铃卧推' },
  { tier: 'upper_compound', keyword: '平板哑铃卧推' },
  { tier: 'upper_compound', keyword: '上斜杠铃卧推' },
  { tier: 'upper_compound', keyword: '自重引体向上' },
  { tier: 'upper_compound', keyword: '负重引体向上' },
  { tier: 'upper_compound', keyword: '单臂哑铃划船' },
  { tier: 'upper_compound', keyword: '坐姿哑铃推肩' },
  { tier: 'upper_compound', keyword: '杠铃卧推' },
  { tier: 'upper_compound', keyword: '杠铃划船' },
  { tier: 'upper_compound', keyword: '坐姿划船' },
  { tier: 'upper_compound', keyword: '哑铃推举' },
  { tier: 'upper_compound', keyword: '杠铃推举' },
  { tier: 'upper_compound', keyword: '引体向上' },
  { tier: 'upper_compound', keyword: '卧推' },
  { tier: 'upper_compound', keyword: '引体' },
  { tier: 'upper_compound', keyword: '划船' },
  { tier: 'upper_compound', keyword: '推举' },
  { tier: 'machine_medium', keyword: '辅助引体向上' },
  { tier: 'machine_medium', keyword: '坐姿腿弯举' },
  { tier: 'machine_medium', keyword: '坐姿腿屈伸' },
  { tier: 'machine_medium', keyword: '器械推胸' },
  { tier: 'machine_medium', keyword: '器械推肩' },
  { tier: 'machine_medium', keyword: '高位下拉' },
  { tier: 'machine_medium', keyword: '腿弯举' },
  { tier: 'machine_medium', keyword: '腿屈伸' },
  { tier: 'machine_medium', keyword: '下拉' },
  { tier: 'isolation', keyword: '蝴蝶机夹胸' },
  { tier: 'isolation', keyword: '龙门架夹胸' },
  { tier: 'isolation', keyword: '反向蝴蝶机' },
  { tier: 'isolation', keyword: '哑铃侧平举' },
  { tier: 'isolation', keyword: '绳索三头下压' },
  { tier: 'isolation', keyword: '平板支撑' },
  { tier: 'isolation', keyword: '蝴蝶机' },
  { tier: 'isolation', keyword: '夹胸' },
  { tier: 'isolation', keyword: '侧平举' },
  { tier: 'isolation', keyword: '弯举' },
  { tier: 'isolation', keyword: '下压' },
  { tier: 'isolation', keyword: '提踵' },
  { tier: 'isolation', keyword: '卷腹' },
  { tier: 'isolation', keyword: '面拉' },
  { tier: 'isolation', keyword: '飞鸟' },
  { tier: 'cardio', keyword: '坡度快走' },
  { tier: 'cardio', keyword: '跑步机' },
  { tier: 'cardio', keyword: '椭圆机' },
  { tier: 'cardio', keyword: '动感单车' },
  { tier: 'cardio', keyword: '划船机' },
  { tier: 'cardio', keyword: '爬楼机' },
  { tier: 'cardio', keyword: '快走' },
]

TIER_KEYWORDS.sort((a, b) => b.keyword.length - a.keyword.length || a.keyword.localeCompare(b.keyword, 'zh-CN'))

export function normalizeExerciseName(name: string): string {
  return name.trim().replace(/\s+/g, '')
}

export function recommendRest(name: string): RestRecommendation {
  const library = findLibraryExercise(name)
  if (library) {
    const tier = REST_TIERS[library.restTier]
    return { ...tier, defaultSeconds: library.restSeconds, label: library.restLabel }
  }
  const normalized = normalizeExerciseName(name)
  if (!normalized) return REST_TIERS.fallback
  for (const rule of TIER_KEYWORDS) {
    if (normalized.includes(rule.keyword)) return REST_TIERS[rule.tier]
  }
  return REST_TIERS.fallback
}

export function resolveRestSeconds(exercise: { name: string; restSeconds?: number }): number {
  const override = exercise.restSeconds
  if (typeof override === 'number' && Number.isFinite(override) && override > 0) {
    return Math.round(override)
  }
  return recommendRest(exercise.name).defaultSeconds
}

export function restAdviceLabel(exercise: { name: string; restSeconds?: number }): string {
  const recommendation = recommendRest(exercise.name)
  return `建议休 ${resolveRestSeconds(exercise)}s · ${recommendation.label}`
}

export function remainingMs(endsAt: number, now: number): number {
  return Math.max(0, endsAt - now)
}

export function overtimeMs(endsAt: number, now: number): number {
  return Math.max(0, now - endsAt)
}

export function remainingSeconds(endsAt: number, now: number): number {
  return Math.ceil(remainingMs(endsAt, now) / 1000)
}

export function restProgress(startedAt: number, endsAt: number, now: number): number {
  const total = endsAt - startedAt
  if (total <= 0) return 1
  return Math.min(1, Math.max(0, (now - startedAt) / total))
}

export function formatMmSs(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds))
  const minutes = Math.floor(safe / 60)
  const seconds = safe % 60
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

export function formatOvertime(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000))
  const minutes = Math.floor(total / 60)
  const seconds = total % 60
  return `+${minutes}:${String(seconds).padStart(2, '0')}`
}

export function formatSessionClock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000))
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const seconds = total % 60
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

export function durationMinutesFromElapsed(ms: number): number {
  if (!Number.isFinite(ms) || ms <= 0) return 0
  return Math.max(1, Math.round(ms / 60000))
}

export function adjustRestEndsAt(endsAt: number, deltaSeconds: number): number {
  return endsAt + deltaSeconds * 1000
}

export type RestCueKind = 'none' | 'ten' | 'done'

export function nextRestCue(
  remaining: number,
  warnedTen: boolean,
  alerted: boolean,
): RestCueKind {
  if (remaining <= 0) return alerted ? 'none' : 'done'
  if (remaining <= 10 && !warnedTen) return 'ten'
  return 'none'
}

export function nextIncompleteSetNumber(
  sets: Array<{ completed: boolean }>,
  completedIndex: number,
): number | null {
  const next = sets.map((set, index) => (index === completedIndex ? { ...set, completed: true } : set))
  for (let index = completedIndex + 1; index < next.length; index += 1) {
    if (!next[index]?.completed) return index + 1
  }
  for (let index = 0; index < completedIndex; index += 1) {
    if (!next[index]?.completed) return index + 1
  }
  return null
}

export function tenSecondSpeech(): string {
  return '还有十秒，准备下一组'
}

export function restDoneSpeech(exerciseName: string, nextSetNumber: number | null): string {
  if (nextSetNumber == null) return '这组练完了，这个动作全部完成！'
  return `休息结束，开始第 ${nextSetNumber} 组${exerciseName}`
}

export function exerciseCompleteSpeech(): string {
  return '这组练完了，这个动作全部完成！'
}
