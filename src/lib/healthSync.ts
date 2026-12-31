import type { HealthLog, WatchWorkoutSummary } from '../types'
import { emptyHealthLog, mergeHealthLogs, normalizeHealthLog, normalizeSpo2 } from './health'
import { isIsoDate, todayIsoDate } from './ids'
import { parseWatchWorkout, watchWorkoutId } from './watchWorkouts'

export const HEALTH_SYNC_PAGE_URL = 'https://jamesku2023.github.io/gym-tracker/'
export const HEALTH_SYNC_LINK_TEMPLATE =
  'https://jamesku2023.github.io/gym-tracker/?health_sync=1&sleep=...&rhr=...&steps=...'
export const HEALTH_SYNC_FULL_LINK_TEMPLATE =
  'https://jamesku2023.github.io/gym-tracker/?health_sync=1&date=YYYY-MM-DD&sleep=...&deep=...&rem=...&awake=...&rhr=...&hrv=...&resp=...&spo2=...&vo2max=...&steps=...&activeKcal=...&exerciseMin=...&weight=...'
export const HEALTH_SYNC_WORKOUT_LINK_TEMPLATE =
  'https://jamesku2023.github.io/gym-tracker/?health_sync=1&date=YYYY-MM-DD&sleep=...&rhr=...&steps=...&wk_n=1&wk1_type=...&wk1_start=...&wk1_end=...&wk1_dur=...&wk1_kcal=...&wk1_dist=...&wk1_hr=...'
export const HEALTH_SYNC_CHROME_LINK_TEMPLATE =
  'googlechromes://jamesku2023.github.io/gym-tracker/?health_sync=1&date=YYYY-MM-DD&sleep=...&deep=...&rem=...&awake=...&rhr=...&hrv=...&resp=...&spo2=...&vo2max=...&steps=...&activeKcal=...&exerciseMin=...&weight=...&wk_n=1&wk1_type=...&wk1_start=...&wk1_end=...&wk1_dur=...&wk1_kcal=...&wk1_dist=...&wk1_hr=...'

const SYNC_PARAM_KEYS = [
  'health_sync',
  'date',
  'sleep',
  'deep',
  'rem',
  'awake',
  'rhr',
  'hrv',
  'resp',
  'spo2',
  'vo2max',
  'steps',
  'activeKcal',
  'exerciseMin',
  'weight',
  'wk',
  'wk_n',
  'workouts',
] as const

export interface HealthSyncParseResult {
  requested: boolean
  date: string
  log: HealthLog | null
  workouts: WatchWorkoutSummary[]
  error: string | null
}

export function toChromeIosUrl(httpsUrl: string): string {
  return httpsUrl.replace(/^https:\/\//i, 'googlechromes://')
}

export function parseSyncDate(raw: string): string | null {
  const text = raw.trim()
  if (!text) return null
  if (isIsoDate(text)) return text
  const dashed = text.match(/^(\d{4})[/.年](\d{1,2})[/.月](\d{1,2})/)
  if (dashed) {
    const iso = `${dashed[1]}-${dashed[2]!.padStart(2, '0')}-${dashed[3]!.padStart(2, '0')}`
    return isIsoDate(iso) ? iso : null
  }
  const compact = text.match(/^(\d{4})(\d{2})(\d{2})$/)
  if (compact) {
    const iso = `${compact[1]}-${compact[2]}-${compact[3]}`
    return isIsoDate(iso) ? iso : null
  }
  return null
}

function asFiniteNumber(value: string | null): number | null {
  if (value === null) return null
  const trimmed = value.trim()
  if (!trimmed || trimmed === '...') return null
  const normalized = trimmed.replace(/,/g, '').replace(/[^\d.+-]/g, '')
  if (!normalized || normalized === '+' || normalized === '-' || normalized === '.') return null
  const n = Number(normalized)
  return Number.isFinite(n) ? n : null
}

function isSyncRequested(value: string | null): boolean {
  if (value === null) return false
  const normalized = value.trim().toLowerCase()
  return normalized === '1' || normalized === 'true' || normalized === 'yes'
}

function asPositive(value: string | null): number | null {
  const n = asFiniteNumber(value)
  return n !== null && n > 0 ? n : null
}

function asNonNegative(value: string | null): number | null {
  const n = asFiniteNumber(value)
  return n !== null && n >= 0 ? n : null
}

/** Values > 24 are treated as minutes; values <= 24 are treated as hours. */
export function normalizeSleepHours(raw: number | null): number | null {
  if (raw === null || !Number.isFinite(raw) || raw <= 0) return null
  const hours = raw > 24 ? raw / 60 : raw
  return Math.round(hours * 10) / 10
}

function hashQuery(hash: string): string {
  const raw = hash.startsWith('#') ? hash.slice(1) : hash
  if (!raw) return ''
  const queryIndex = raw.indexOf('?')
  if (queryIndex >= 0) return raw.slice(queryIndex + 1)
  return raw.includes('=') ? raw : ''
}

export function collectHealthSyncParams(search: string, hash: string): URLSearchParams {
  const merged = new URLSearchParams(hashQuery(hash))
  const searchParams = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search)
  for (const [key, value] of searchParams.entries()) {
    merged.set(key, value)
  }
  return merged
}

function firstParam(params: URLSearchParams, keys: string[]): string | null {
  for (const key of keys) {
    const value = params.get(key)
    if (value !== null) return value
  }
  return null
}

export function parseHealthSyncParams(
  search: string,
  hash: string,
  today = todayIsoDate(),
): HealthSyncParseResult | null {
  const params = collectHealthSyncParams(search, hash)
  if (!isSyncRequested(params.get('health_sync'))) return null

  const dateRaw = (params.get('date') ?? '').trim()
  const date = parseSyncDate(dateRaw) ?? today
  const log = emptyHealthLog(date)
  log.sleepHours = normalizeSleepHours(asPositive(params.get('sleep')))
  log.deepSleepMinutes = asNonNegative(params.get('deep'))
  log.remSleepMinutes = asNonNegative(params.get('rem'))
  log.awakeMinutes = asNonNegative(params.get('awake'))
  log.restingHr = asPositive(params.get('rhr'))
  log.hrv = asPositive(params.get('hrv'))
  log.respiratoryRate = asPositive(params.get('resp'))
  log.spo2 = normalizeSpo2(asFiniteNumber(params.get('spo2')))
  log.vo2Max = asPositive(firstParam(params, ['vo2max', 'vo2Max']))
  log.steps = asNonNegative(params.get('steps'))
  log.activeKcal = asNonNegative(params.get('activeKcal'))
  log.exerciseMinutes = asNonNegative(firstParam(params, ['exerciseMin', 'exerciseMinutes']))
  log.morningWeightKg = asPositive(params.get('weight'))

  const normalized = normalizeHealthLog(log)
  const hasMetric =
    normalized.sleepHours !== null ||
    normalized.deepSleepMinutes !== null ||
    normalized.remSleepMinutes !== null ||
    normalized.awakeMinutes !== null ||
    normalized.restingHr !== null ||
    normalized.hrv !== null ||
    normalized.respiratoryRate !== null ||
    normalized.spo2 !== null ||
    normalized.vo2Max !== null ||
    normalized.steps !== null ||
    normalized.activeKcal !== null ||
    normalized.exerciseMinutes !== null ||
    normalized.morningWeightKg !== null
  const workouts = parseWatchWorkoutsFromParams(params, date)
  const hasPayload = hasMetric || workouts.length > 0

  return {
    requested: true,
    date,
    log: hasMetric ? normalized : null,
    workouts,
    error: hasPayload ? null : '没有可同步的苹果健康数据',
  }
}

function firstNumberedParam(params: URLSearchParams, index: number, keys: string[]): string | null {
  for (const key of keys) {
    const value = params.get(`wk${index}_${key}`)
    if (value !== null) return value
  }
  return null
}

export function parseWatchWorkoutsFromParams(
  params: URLSearchParams,
  fallbackDate: string,
): WatchWorkoutSummary[] {
  const collected: WatchWorkoutSummary[] = []
  const compact = (params.get('workouts') ?? '').trim()
  if (compact) {
    for (const chunk of compact.split(';')) {
      const parts = chunk.split('|').map((part) => part.trim())
      if (parts.length === 0 || parts.every((part) => !part)) continue
      const parsed = parseWatchWorkout(
        {
          type: parts[0],
          start: parts[1] || null,
          end: parts[2] || null,
          durationMinutes: parts[3] || null,
          activeKcal: parts[4] || null,
          distanceKm: parts[5] || null,
          avgHr: parts[6] || null,
        },
        fallbackDate,
      )
      if (parsed) collected.push(parsed)
    }
  }

  const countRaw = Number(params.get('wk_n') ?? params.get('wk') ?? '')
  const maxIndex = Number.isFinite(countRaw) && countRaw > 0 ? Math.min(12, Math.round(countRaw)) : 12
  for (let index = 1; index <= maxIndex; index += 1) {
    const type = firstNumberedParam(params, index, ['type', 'name'])
    const start = firstNumberedParam(params, index, ['start', 'startDate'])
    const end = firstNumberedParam(params, index, ['end', 'endDate'])
    const dur = firstNumberedParam(params, index, ['dur', 'duration', 'durationMinutes'])
    const kcal = firstNumberedParam(params, index, ['kcal', 'activeKcal', 'energy'])
    const dist = firstNumberedParam(params, index, ['dist', 'distance', 'distanceKm'])
    const hr = firstNumberedParam(params, index, ['hr', 'avgHr', 'heartRate'])
    if (![type, start, end, dur, kcal, dist, hr].some((value) => value && value.trim() && value.trim() !== '...')) {
      continue
    }
    const parsed = parseWatchWorkout(
      {
        type: type ?? '手表锻炼',
        start,
        end,
        durationMinutes: dur,
        activeKcal: kcal,
        distanceKm: dist,
        avgHr: hr,
      },
      fallbackDate,
    )
    if (parsed) {
      parsed.id = watchWorkoutId(parsed)
      collected.push(parsed)
    }
  }

  const map = new Map<string, WatchWorkoutSummary>()
  for (const item of collected) map.set(item.id, item)
  return [...map.values()]
}

export function applyHealthSync(logs: HealthLog[], incoming: HealthLog): HealthLog[] {
  return mergeHealthLogs(logs, [incoming])
}

function stripSyncParams(params: URLSearchParams): URLSearchParams {
  const next = new URLSearchParams(params)
  for (const key of SYNC_PARAM_KEYS) next.delete(key)
  next.delete('vo2Max')
  next.delete('exerciseMinutes')
  for (const key of [...next.keys()]) {
    if (/^wk\d+_/.test(key)) next.delete(key)
  }
  return next
}

export function stripHealthSyncFromUrl(href: string): string {
  const url = new URL(href)
  const search = stripSyncParams(url.searchParams)
  url.search = search.toString() ? `?${search.toString()}` : ''

  const rawHash = url.hash.startsWith('#') ? url.hash.slice(1) : url.hash
  if (rawHash) {
    const queryIndex = rawHash.indexOf('?')
    if (queryIndex >= 0) {
      const path = rawHash.slice(0, queryIndex)
      const hashParams = stripSyncParams(new URLSearchParams(rawHash.slice(queryIndex + 1)))
      const hashQueryText = hashParams.toString()
      url.hash = hashQueryText ? `#${path}?${hashQueryText}` : path ? `#${path}` : ''
    } else if (rawHash.includes('=')) {
      const hashParams = stripSyncParams(new URLSearchParams(rawHash))
      const hashQueryText = hashParams.toString()
      url.hash = hashQueryText ? `#${hashQueryText}` : ''
    }
  }

  return `${url.pathname}${url.search}${url.hash}`
}

export function healthSyncToast(date: string, workoutCount = 0): string {
  if (workoutCount > 0) return `已同步 ${date} 苹果健康数据，并写入 ${workoutCount} 条手表锻炼`
  return `已同步 ${date} 苹果健康数据`
}

export function buildHealthSyncDemoUrl(baseUrl: string, date = todayIsoDate(), full = false): string {
  const url = new URL(baseUrl, 'https://jamesku2023.github.io')
  url.search = ''
  url.hash = ''
  url.searchParams.set('health_sync', '1')
  url.searchParams.set('date', date)
  url.searchParams.set('sleep', '7.2')
  url.searchParams.set('rhr', '56')
  url.searchParams.set('hrv', '48')
  url.searchParams.set('resp', '14')
  url.searchParams.set('steps', '8000')
  if (full) {
    url.searchParams.set('deep', '90')
    url.searchParams.set('rem', '110')
    url.searchParams.set('awake', '22')
    url.searchParams.set('spo2', '0.98')
    url.searchParams.set('vo2max', '38')
    url.searchParams.set('activeKcal', '420')
    url.searchParams.set('exerciseMin', '45')
    url.searchParams.set('weight', '70')
    url.searchParams.set('wk_n', '1')
    url.searchParams.set('wk1_type', '室内步行')
    url.searchParams.set('wk1_start', `${date}T18:00:00`)
    url.searchParams.set('wk1_end', `${date}T18:30:00`)
    url.searchParams.set('wk1_dur', '30')
    url.searchParams.set('wk1_kcal', '180')
    url.searchParams.set('wk1_dist', '2.4')
    url.searchParams.set('wk1_hr', '118')
  }
  return url.toString()
}
