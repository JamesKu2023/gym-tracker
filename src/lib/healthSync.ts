import type { HealthLog } from '../types'
import { emptyHealthLog, mergeHealthLogs, normalizeHealthLog, normalizeSpo2 } from './health'
import { isIsoDate, todayIsoDate } from './ids'

export const HEALTH_SYNC_PAGE_URL = 'https://jamesku2023.github.io/gym-tracker/'
export const HEALTH_SYNC_LINK_TEMPLATE =
  'https://jamesku2023.github.io/gym-tracker/?health_sync=1&sleep=...&rhr=...&steps=...'
export const HEALTH_SYNC_FULL_LINK_TEMPLATE =
  'https://jamesku2023.github.io/gym-tracker/?health_sync=1&date=YYYY-MM-DD&sleep=...&deep=...&rem=...&awake=...&rhr=...&hrv=...&resp=...&spo2=...&vo2max=...&steps=...&activeKcal=...&exerciseMin=...&weight=...'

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
] as const

export interface HealthSyncParseResult {
  requested: boolean
  date: string
  log: HealthLog | null
  error: string | null
}

function asFiniteNumber(value: string | null): number | null {
  if (value === null) return null
  const trimmed = value.trim()
  if (!trimmed || trimmed === '...') return null
  const n = Number(trimmed)
  return Number.isFinite(n) ? n : null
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
  if (params.get('health_sync') !== '1') return null

  const dateRaw = (params.get('date') ?? '').trim()
  const date = isIsoDate(dateRaw) ? dateRaw : today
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

  return {
    requested: true,
    date,
    log: hasMetric ? normalized : null,
    error: hasMetric ? null : '没有可同步的苹果健康数据',
  }
}

export function applyHealthSync(logs: HealthLog[], incoming: HealthLog): HealthLog[] {
  return mergeHealthLogs(logs, [incoming])
}

function stripSyncParams(params: URLSearchParams): URLSearchParams {
  const next = new URLSearchParams(params)
  for (const key of SYNC_PARAM_KEYS) next.delete(key)
  next.delete('vo2Max')
  next.delete('exerciseMinutes')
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

export function healthSyncToast(date: string): string {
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
  }
  return url.toString()
}
