import type {
  AutoCloseReason,
  CardioActivity,
  CardioMetrics,
  WatchWorkoutSummary,
  Workout,
  WorkoutKind,
} from '../types'
import { CARDIO_ACTIVITIES } from '../types'
import { emptyCardioMetrics, parseCardioMetrics } from './cardio'
import { parseWatchWorkout } from './watchWorkouts'

const AUTO_CLOSE_REASONS = new Set<AutoCloseReason>(['complete', 'idle', 'next_day'])

export function workoutKind(workout: Pick<Workout, 'kind'> | null | undefined): WorkoutKind {
  return workout?.kind === 'cardio' ? 'cardio' : 'strength'
}

export function isCardioWorkout(workout: Pick<Workout, 'kind'> | null | undefined): boolean {
  return workoutKind(workout) === 'cardio'
}

function asOptionalIso(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null
}

export function normalizeWorkout(raw: Workout): Workout {
  const kind = workoutKind(raw)
  const cardio =
    kind === 'cardio'
      ? parseCardioMetrics(raw.cardio) ?? emptyCardioMetrics('treadmill')
      : raw.cardio
        ? parseCardioMetrics(raw.cardio)
        : raw.cardio ?? null
  const watch = raw.watch ? parseWatchWorkout(raw.watch) : raw.watch ?? null
  const autoCloseReason =
    raw.autoCloseReason && AUTO_CLOSE_REASONS.has(raw.autoCloseReason) ? raw.autoCloseReason : null
  return {
    ...raw,
    kind,
    cardio: cardio ?? null,
    startedAt: asOptionalIso(raw.startedAt),
    firstSetStartedAt: asOptionalIso(raw.firstSetStartedAt),
    endedAt: asOptionalIso(raw.endedAt),
    watch,
    autoClosed: Boolean(raw.autoClosed),
    autoCloseReason,
    exercises: Array.isArray(raw.exercises) ? raw.exercises : [],
  }
}

export function isCardioActivity(value: unknown): value is CardioActivity {
  return typeof value === 'string' && (CARDIO_ACTIVITIES as string[]).includes(value)
}

export function cardioSummaryLine(cardio: CardioMetrics | null | undefined): string {
  if (!cardio) return ''
  const parts: string[] = []
  if (cardio.durationMinutes != null) parts.push(`${cardio.durationMinutes} 分钟`)
  if (cardio.distanceKm != null) parts.push(`${cardio.distanceKm} km`)
  if (cardio.inclinePercent != null) parts.push(`坡度 ${cardio.inclinePercent}%`)
  if (cardio.paceMinPerKm != null) parts.push(`配速 ${formatPace(cardio.paceMinPerKm)}`)
  else if (cardio.speedKmh != null) parts.push(`${cardio.speedKmh} km/h`)
  if (cardio.avgHr != null) parts.push(`心率 ${cardio.avgHr}`)
  if (cardio.activeKcal != null) parts.push(`${cardio.activeKcal} 千卡`)
  return parts.join(' · ')
}

export function formatPace(paceMinPerKm: number): string {
  if (!Number.isFinite(paceMinPerKm) || paceMinPerKm <= 0) return '--'
  const minutes = Math.floor(paceMinPerKm)
  const seconds = Math.round((paceMinPerKm - minutes) * 60)
  const adjMin = seconds === 60 ? minutes + 1 : minutes
  const adjSec = seconds === 60 ? 0 : seconds
  return `${adjMin}'${String(adjSec).padStart(2, '0')}"`
}

export function watchSummaryLine(watch: WatchWorkoutSummary | null | undefined): string {
  if (!watch) return ''
  const parts = [watch.type || '手表锻炼']
  if (watch.durationMinutes != null) parts.push(`${watch.durationMinutes} 分钟`)
  if (watch.distanceKm != null) parts.push(`${watch.distanceKm} km`)
  if (watch.activeKcal != null) parts.push(`${watch.activeKcal} 千卡`)
  if (watch.avgHr != null) parts.push(`心率 ${watch.avgHr}`)
  return parts.join(' · ')
}
