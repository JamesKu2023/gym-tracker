import type { AppData, DailyState, PlanTemplates, RestTimerState, SessionClock, Workout } from '../types'
import { parseRestAudioMode } from './audio'
import { defaultDailyState, parseDailyState } from './daily'
import { defaultTemplates, parseTemplates } from './templates'
import { parseWatchWorkouts } from './watchWorkouts'
import { normalizeWorkout } from './workoutKind'

export const STORAGE_KEY = 'gym-tracker.v1'

const EMPTY: AppData = {
  workouts: [],
  draft: null,
  sessionClock: null,
  restTimer: null,
  restMuted: false,
  restEnabled: true,
  restAudioMode: 'voice',
  wakeLockEnabled: true,
  ...defaultDailyState(),
  templates: defaultTemplates(),
  watchWorkouts: [],
  draftUpdatedAt: null,
  draftCompleteSince: null,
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
    warnedTen: Boolean(item.warnedTen),
    nextSetNumber:
      item.nextSetNumber === null || item.nextSetNumber === undefined
        ? null
        : Number.isFinite(Number(item.nextSetNumber))
          ? Number(item.nextSetNumber)
          : null,
  }
}

export function dailyFromAppData(data: AppData): DailyState {
  return parseDailyState(data, true)
}

export function templatesFromAppData(data: AppData): PlanTemplates {
  return parseTemplates(data.templates)
}

export function loadAppData(): AppData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return { ...EMPTY, ...defaultDailyState(), templates: defaultTemplates() }
    const parsed = JSON.parse(raw) as Partial<AppData>
    const daily = parseDailyState(parsed, true)
    const workouts = Array.isArray(parsed.workouts)
      ? parsed.workouts.map((workout) => normalizeWorkout(workout))
      : []
    const draft = parsed.draft ? normalizeWorkout(parsed.draft) : null
    const draftUpdatedAt = Number(parsed.draftUpdatedAt)
    const draftCompleteSince = Number(parsed.draftCompleteSince)
    return {
      workouts,
      draft,
      sessionClock: asClock(parsed.sessionClock),
      restTimer: asRestTimer(parsed.restTimer),
      restMuted: Boolean(parsed.restMuted),
      restEnabled: parsed.restEnabled !== false,
      restAudioMode: parseRestAudioMode(parsed.restAudioMode, Boolean(parsed.restMuted)),
      wakeLockEnabled: parsed.wakeLockEnabled !== false,
      ...daily,
      templates: parseTemplates(parsed.templates),
      watchWorkouts: parseWatchWorkouts(parsed.watchWorkouts),
      draftUpdatedAt: Number.isFinite(draftUpdatedAt) ? draftUpdatedAt : null,
      draftCompleteSince: Number.isFinite(draftCompleteSince) ? draftCompleteSince : null,
    }
  } catch {
    return { ...EMPTY, ...defaultDailyState(), templates: defaultTemplates() }
  }
}

export function saveAppData(data: AppData): void {
  const daily = parseDailyState(data, true)
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      workouts: data.workouts,
      draft: data.draft,
      sessionClock: data.sessionClock ?? null,
      restTimer: data.restTimer ?? null,
      restMuted: data.restAudioMode === 'mute' || Boolean(data.restMuted),
      restEnabled: data.restEnabled !== false,
      restAudioMode: parseRestAudioMode(data.restAudioMode, Boolean(data.restMuted)),
      wakeLockEnabled: data.wakeLockEnabled !== false,
      habits: daily.habits,
      dailyLogs: daily.dailyLogs,
      measurements: daily.measurements,
      goals: daily.goals,
      healthLogs: daily.healthLogs,
      foodPresets: daily.foodPresets,
      foodLogs: daily.foodLogs,
      supplementItems: daily.supplementItems,
      supplementLogs: daily.supplementLogs,
      nutrition: daily.nutrition,
      energyOverrides: daily.energyOverrides,
      mealPresets: daily.mealPresets,
      mealDayLogs: daily.mealDayLogs,
      waterLogs: daily.waterLogs,
      bowelLogs: daily.bowelLogs,
      scheduleLogs: daily.scheduleLogs,
      templates: parseTemplates(data.templates),
      watchWorkouts: parseWatchWorkouts(data.watchWorkouts),
      draftUpdatedAt: data.draft ? data.draftUpdatedAt ?? Date.now() : null,
      draftCompleteSince: data.draft ? data.draftCompleteSince ?? null : null,
    }),
  )
}

export function saveWorkouts(
  workouts: Workout[],
  draft: Workout | null,
  extras: Omit<AppData, 'workouts' | 'draft'> = {},
): void {
  saveAppData({ workouts, draft, ...extras })
}
