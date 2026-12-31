import type { CardioActivity, WatchWorkoutSummary, Workout } from '../types'
import { emptyCardioMetrics } from './cardio'
import { isIsoDate, todayIsoDate, uid } from './ids'

function asOptionalNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  const n = typeof value === 'number' ? value : Number(String(value).replace(/[^\d.+-]/g, ''))
  return Number.isFinite(n) ? n : null
}

function asPositive(value: unknown): number | null {
  const n = asOptionalNumber(value)
  return n !== null && n > 0 ? Math.round(n * 10) / 10 : null
}

function asNonNegative(value: unknown): number | null {
  const n = asOptionalNumber(value)
  return n !== null && n >= 0 ? Math.round(n * 10) / 10 : null
}

function asText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

export function dateFromWatchTime(value: string | null, fallback: string): string {
  if (value) {
    const iso = value.trim().slice(0, 10)
    if (isIsoDate(iso)) return iso
  }
  return fallback
}

export function watchWorkoutId(input: {
  type: string
  start: string | null
  date: string
  durationMinutes: number | null
}): string {
  const stamp = (input.start || input.date).replace(/[^\d]/g, '').slice(0, 12)
  const typeKey = input.type.replace(/\s+/g, '').slice(0, 12) || 'watch'
  return `watch-${stamp}-${typeKey}-${input.durationMinutes ?? 0}`
}

export function parseWatchWorkout(raw: unknown, fallbackDate = todayIsoDate()): WatchWorkoutSummary | null {
  if (!raw || typeof raw !== 'object') return null
  const item = raw as Record<string, unknown>
  const type = asText(item.type) || asText(item.name) || '手表锻炼'
  const start = asText(item.start) || asText(item.startDate) || null
  const end = asText(item.end) || asText(item.endDate) || null
  const dateRaw = asText(item.date)
  const date = isIsoDate(dateRaw) ? dateRaw : dateFromWatchTime(start, fallbackDate)
  const durationMinutes = asPositive(item.durationMinutes ?? item.duration ?? item.dur)
  const activeKcal = asNonNegative(item.activeKcal ?? item.kcal ?? item.energy)
  const distanceKm = asPositive(item.distanceKm ?? item.distance ?? item.dist)
  const avgHr = asPositive(item.avgHr ?? item.hr ?? item.heartRate)
  if (!type && durationMinutes == null && activeKcal == null && distanceKm == null) return null
  const id = asText(item.id) || watchWorkoutId({ type, start, date, durationMinutes })
  return { id, type, start, end, durationMinutes, activeKcal, distanceKm, avgHr, date }
}

export function parseWatchWorkouts(raw: unknown, fallbackDate = todayIsoDate()): WatchWorkoutSummary[] {
  if (!Array.isArray(raw)) return []
  const map = new Map<string, WatchWorkoutSummary>()
  for (const item of raw) {
    const parsed = parseWatchWorkout(item, fallbackDate)
    if (parsed) map.set(parsed.id, parsed)
  }
  return [...map.values()]
}

function parseTimeMs(value: string | null | undefined): number | null {
  if (!value) return null
  const ms = Date.parse(value)
  return Number.isFinite(ms) ? ms : null
}

function workoutWindow(
  workout: Workout,
  now = Date.now(),
): { start: number | null; end: number | null } {
  const start = parseTimeMs(workout.startedAt)
  const end = parseTimeMs(workout.endedAt)
  if (start != null && end == null) return { start, end: now }
  if (start != null || end != null) return { start, end }
  return { start: null, end: null }
}

function sameStartTime(workout: Workout, watch: WatchWorkoutSummary): boolean {
  const workoutStart = parseTimeMs(workout.startedAt)
  const watchStart = parseTimeMs(watch.start)
  return workoutStart != null && watchStart != null && workoutStart === watchStart
}

function clearlySameSession(workout: Workout, watch: WatchWorkoutSummary, now = Date.now()): boolean {
  if (workout.watch?.id === watch.id) return true
  if (sameStartTime(workout, watch)) return true
  return windowsOverlap(workoutWindow(workout, now), watchWindow(watch))
}

function watchWindow(watch: WatchWorkoutSummary): { start: number | null; end: number | null } {
  return { start: parseTimeMs(watch.start), end: parseTimeMs(watch.end) }
}

export function windowsOverlap(
  a: { start: number | null; end: number | null },
  b: { start: number | null; end: number | null },
): boolean {
  if (a.start == null && a.end == null) return false
  if (b.start == null && b.end == null) return false
  const aStart = a.start ?? a.end ?? 0
  const aEnd = a.end ?? a.start ?? aStart
  const bStart = b.start ?? b.end ?? 0
  const bEnd = b.end ?? b.start ?? bStart
  return aStart <= bEnd && bStart <= aEnd
}

export function looksLikeCardioWatchType(type: string): boolean {
  return /跑|走|骑|单车|椭圆|划船|游泳|有氧|徒步|爬楼|treadmill|run|walk|cycle|bike|row|swim|hike|cardio/i.test(
    type,
  )
}

export function cardioActivityFromWatchType(type: string): CardioActivity {
  if (/跑步机|treadmill/i.test(type)) return 'treadmill'
  if (/走|walk|徒步|hike/i.test(type)) return 'incline_walk'
  if (/骑|单车|cycle|bike/i.test(type)) return 'bike'
  if (/椭圆|elliptical/i.test(type)) return 'elliptical'
  if (/划船|row/i.test(type)) return 'rower'
  if (/爬楼|stair/i.test(type)) return 'stair'
  return 'other'
}

function alreadyHasWatch(workout: Workout, watchId: string): boolean {
  return workout.watch?.id === watchId
}

export function findWatchMatch(
  workouts: Workout[],
  draft: Workout | null,
  watch: WatchWorkoutSummary,
  now = Date.now(),
): { kind: 'draft' } | { kind: 'workout'; id: string } | null {
  const pool = [...(draft ? [draft] : []), ...workouts]
  const match = pool.find((workout) => {
    if (workout.watch && workout.watch.id !== watch.id) return false
    if (workout.date !== watch.date && workout.watch?.id !== watch.id) return false
    return clearlySameSession(workout, watch, now)
  })
  if (!match) return null
  if (draft && match.id === draft.id) return { kind: 'draft' }
  return { kind: 'workout', id: match.id }
}

function fillCardioFromWatch(workout: Workout, watch: WatchWorkoutSummary): Workout {
  if (workout.kind !== 'cardio') {
    return {
      ...workout,
      watch,
      durationMinutes: workout.durationMinutes || watch.durationMinutes || 0,
    }
  }
  const cardio = workout.cardio ?? emptyCardioMetrics(cardioActivityFromWatchType(watch.type))
  return {
    ...workout,
    watch,
    durationMinutes: workout.durationMinutes || watch.durationMinutes || cardio.durationMinutes || 0,
    cardio: {
      ...cardio,
      durationMinutes: cardio.durationMinutes ?? watch.durationMinutes,
      distanceKm: cardio.distanceKm ?? watch.distanceKm,
      avgHr: cardio.avgHr ?? watch.avgHr,
      activeKcal: cardio.activeKcal ?? watch.activeKcal,
    },
  }
}

export function workoutFromWatch(watch: WatchWorkoutSummary): Workout {
  const cardioLike = looksLikeCardioWatchType(watch.type)
  return {
    id: uid(`w-${watch.date}-watch`),
    date: watch.date,
    muscleGroup: '其他',
    durationMinutes: watch.durationMinutes ?? 0,
    cardioNote: cardioLike ? watch.type : '',
    bodyWeightKg: null,
    notes: `手表同步：${watch.type}`,
    exercises: [],
    kind: cardioLike ? 'cardio' : 'strength',
    cardio: cardioLike
      ? {
          ...emptyCardioMetrics(cardioActivityFromWatchType(watch.type)),
          durationMinutes: watch.durationMinutes,
          distanceKm: watch.distanceKm,
          avgHr: watch.avgHr,
          activeKcal: watch.activeKcal,
        }
      : null,
    startedAt: watch.start,
    endedAt: watch.end,
    watch,
    autoClosed: false,
    autoCloseReason: null,
  }
}

export interface ApplyWatchResult {
  workouts: Workout[]
  draft: Workout | null
  attached: number
  created: number
  skipped: number
}

export function applyWatchWorkouts(
  workouts: Workout[],
  draft: Workout | null,
  incoming: WatchWorkoutSummary[],
): ApplyWatchResult {
  let nextWorkouts = [...workouts]
  let nextDraft = draft
  let attached = 0
  let created = 0
  let skipped = 0

  for (const watch of incoming) {
    const existing =
      (nextDraft && alreadyHasWatch(nextDraft, watch.id) ? nextDraft : null) ||
      nextWorkouts.find((workout) => alreadyHasWatch(workout, watch.id))
    if (existing) {
      skipped += 1
      continue
    }

    const match = findWatchMatch(nextWorkouts, nextDraft, watch)
    if (match?.kind === 'draft' && nextDraft) {
      nextDraft = fillCardioFromWatch(nextDraft, watch)
      attached += 1
      continue
    }
    if (match?.kind === 'workout') {
      nextWorkouts = nextWorkouts.map((workout) =>
        workout.id === match.id ? fillCardioFromWatch(workout, watch) : workout,
      )
      attached += 1
      continue
    }

    nextWorkouts = [workoutFromWatch(watch), ...nextWorkouts]
    created += 1
  }

  return { workouts: nextWorkouts, draft: nextDraft, attached, created, skipped }
}

export function mergeWatchWorkoutLists(
  current: WatchWorkoutSummary[],
  incoming: WatchWorkoutSummary[],
): WatchWorkoutSummary[] {
  const map = new Map(current.map((item) => [item.id, item]))
  for (const item of incoming) map.set(item.id, { ...map.get(item.id), ...item })
  return [...map.values()].sort((a, b) => (b.start || b.date).localeCompare(a.start || a.date))
}
