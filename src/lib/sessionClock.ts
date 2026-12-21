import type { SessionClock } from '../types'

export function startSessionClock(workoutId: string, now = Date.now()): SessionClock {
  return { workoutId, elapsedBeforeMs: 0, runningSince: now }
}

export function sessionElapsedMs(clock: SessionClock, now = Date.now()): number {
  const running = clock.runningSince == null ? 0 : Math.max(0, now - clock.runningSince)
  return Math.max(0, clock.elapsedBeforeMs + running)
}

export function pauseSessionClock(clock: SessionClock, now = Date.now()): SessionClock {
  if (clock.runningSince == null) return clock
  return {
    ...clock,
    elapsedBeforeMs: sessionElapsedMs(clock, now),
    runningSince: null,
  }
}

export function resumeSessionClock(clock: SessionClock, now = Date.now()): SessionClock {
  if (clock.runningSince != null) return clock
  return { ...clock, runningSince: now }
}

export function ensureSessionClock(
  clock: SessionClock | null | undefined,
  workoutId: string,
  now = Date.now(),
): SessionClock {
  if (clock && clock.workoutId === workoutId) return clock
  return startSessionClock(workoutId, now)
}
