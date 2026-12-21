import type { AppData, Workout } from '../types'

export const STORAGE_KEY = 'gym-tracker.v1'

const EMPTY: AppData = { workouts: [], draft: null }

export function loadAppData(): AppData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return { ...EMPTY }
    const parsed = JSON.parse(raw) as Partial<AppData>
    return {
      workouts: Array.isArray(parsed.workouts) ? parsed.workouts : [],
      draft: parsed.draft ?? null,
    }
  } catch {
    return { ...EMPTY }
  }
}

export function saveAppData(data: AppData): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
}

export function saveWorkouts(workouts: Workout[], draft: Workout | null): void {
  saveAppData({ workouts, draft })
}
