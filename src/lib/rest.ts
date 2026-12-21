export type RestTierId = 'heavy' | 'medium' | 'isolation' | 'fallback'

export interface RestRecommendation {
  tier: RestTierId
  label: string
  rangeLabel: string
  defaultSeconds: number
}

export const REST_PRESETS = [60, 75, 90, 120, 150, 180] as const

export const REST_TIERS: Record<RestTierId, RestRecommendation> = {
  heavy: {
    tier: 'heavy',
    label: '大重量复合动作',
    rangeLabel: '2.5–3 分钟',
    defaultSeconds: 180,
  },
  medium: {
    tier: 'medium',
    label: '中等复合/固定器械',
    rangeLabel: '1.5–2 分钟',
    defaultSeconds: 120,
  },
  isolation: {
    tier: 'isolation',
    label: '孤立/小肌群动作',
    rangeLabel: '60–90 秒',
    defaultSeconds: 75,
  },
  fallback: {
    tier: 'fallback',
    label: '未识别动作',
    rangeLabel: '90–120 秒',
    defaultSeconds: 90,
  },
}

const TIER_KEYWORDS: Array<{ tier: RestTierId; keyword: string }> = [
  { tier: 'heavy', keyword: '杠铃颈后深蹲' },
  { tier: 'heavy', keyword: '平板杠铃卧推' },
  { tier: 'heavy', keyword: '罗马尼亚硬拉' },
  { tier: 'heavy', keyword: '泽奇深蹲' },
  { tier: 'heavy', keyword: '颈后深蹲' },
  { tier: 'heavy', keyword: '杠铃卧推' },
  { tier: 'heavy', keyword: '负重引体' },
  { tier: 'heavy', keyword: '引体向上' },
  { tier: 'heavy', keyword: '杠铃划船' },
  { tier: 'heavy', keyword: '自重引体' },
  { tier: 'heavy', keyword: '杠铃深蹲' },
  { tier: 'medium', keyword: '上斜哑铃卧推' },
  { tier: 'medium', keyword: '坐姿哑铃推肩' },
  { tier: 'medium', keyword: '单臂哑铃划船' },
  { tier: 'medium', keyword: '器械推胸' },
  { tier: 'isolation', keyword: '单臂绳索侧平举' },
  { tier: 'isolation', keyword: '俯身反向飞鸟' },
  { tier: 'isolation', keyword: '蝴蝶机夹胸' },
  { tier: 'isolation', keyword: '反向蝴蝶机' },
  { tier: 'isolation', keyword: '绳索侧平举' },
  { tier: 'isolation', keyword: '哑铃侧平举' },
  { tier: 'isolation', keyword: '龙门架夹胸' },
  { tier: 'medium', keyword: '哑铃推举' },
  { tier: 'medium', keyword: '高位下拉' },
  { tier: 'medium', keyword: '坐姿划船' },
  { tier: 'medium', keyword: '腿弯举' },
  { tier: 'medium', keyword: '箭步蹲' },
  { tier: 'isolation', keyword: '绳索面拉' },
  { tier: 'isolation', keyword: '二头弯举' },
  { tier: 'isolation', keyword: '三头下压' },
  { tier: 'isolation', keyword: '直臂下压' },
  { tier: 'isolation', keyword: '腿屈伸' },
  { tier: 'heavy', keyword: '深蹲' },
  { tier: 'heavy', keyword: '硬拉' },
  { tier: 'heavy', keyword: '卧推' },
  { tier: 'heavy', keyword: '引体' },
  { tier: 'medium', keyword: '推肩' },
  { tier: 'medium', keyword: '推举' },
  { tier: 'medium', keyword: '下拉' },
  { tier: 'medium', keyword: '划船' },
  { tier: 'medium', keyword: '腿举' },
  { tier: 'medium', keyword: '倒蹬' },
  { tier: 'isolation', keyword: '侧平举' },
  { tier: 'isolation', keyword: '蝴蝶机' },
  { tier: 'isolation', keyword: '夹胸' },
  { tier: 'isolation', keyword: '面拉' },
  { tier: 'isolation', keyword: '飞鸟' },
  { tier: 'isolation', keyword: '弯举' },
  { tier: 'isolation', keyword: '下压' },
  { tier: 'isolation', keyword: '提踵' },
]

TIER_KEYWORDS.sort((a, b) => b.keyword.length - a.keyword.length || a.keyword.localeCompare(b.keyword, 'zh-CN'))

export function normalizeExerciseName(name: string): string {
  return name.trim().replace(/\s+/g, '')
}

export function recommendRest(name: string): RestRecommendation {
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
