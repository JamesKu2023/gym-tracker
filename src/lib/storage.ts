import type { AppData, RestTimerState, SessionClock, Workout } from '../types'

export const STORAGE_KEY = 'gym-tracker.v1'

const EMPTY: AppData = {
  workouts: [],
  draft: null,
  sessionClock: null,
  restTimer: null,
  restMuted: false,
  restEnabled: true,
}

function asClock(value: unknown): SessionClock | null {
  if (!value || typeof value !== 'object') return null
  const item = value as Partial<SessionClock>
  if (typeof item.workoutId !== 'string') return null
  const elapsedBeforeMs = Number(item.elapsedBeforeMs)
  const runningSince =
    item.runningSince === null || item.runningSince === undefined ? null : Number(item.runningSince)
  if (!Number.isFinite(elapsedBeforeMs)) return null
  if (runningSince !== null && !Number.isFinite(runningSince)) return null
  return { workoutId: item.workoutId, elapsedBeforeMs, runningSince }
}

function asRestTimer(value: unknown): RestTimerState | null {
  if (!value || typeof value !== 'object') return null
  const item = value as Partial<RestTimerState>
  if (typeof item.workoutId !== 'string' || typeof item.exerciseName !== 'string') return null
  const durationSeconds = Number(item.durationSeconds)
  const startedAt = Number(item.startedAt)
  const endsAt = Number(item.endsAt)
  if (![durationSeconds, startedAt, endsAt].every(Number.isFinite)) return null
  return {
    workoutId: item.workoutId,
    exerciseId: typeof item.exerciseId === 'string' ? item.exerciseId : '',
    exerciseName: item.exerciseName,
    durationSeconds,
    startedAt,
    endsAt,
    alerted: Boolean(item.alerted),
  }
}

export function loadAppData(): AppData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return { ...EMPTY }
    const parsed = JSON.parse(raw) as Partial<AppData>
    return {
      workouts: Array.isArray(parsed.workouts) ? parsed.workouts : [],
      draft: parsed.draft ?? null,
      sessionClock: asClock(parsed.sessionClock),
      restTimer: asRestTimer(parsed.restTimer),
      restMuted: Boolean(parsed.restMuted),
      restEnabled: parsed.restEnabled !== false,
    }
  } catch {
    return { ...EMPTY }
  }
}

export function saveAppData(data: AppData): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
}

export function saveWorkouts(
  workouts: Workout[],
  draft: Workout | null,
  extras: Omit<AppData, 'workouts' | 'draft'> = {},
): void {
  saveAppData({ workouts, draft, ...extras })
}
