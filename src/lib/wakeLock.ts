let sentinel: WakeLockSentinel | null = null

export function wakeLockSupported(): boolean {
  return typeof navigator !== 'undefined' && 'wakeLock' in navigator
}

export async function requestScreenWakeLock(): Promise<boolean> {
  if (!wakeLockSupported()) return false
  try {
    sentinel = await navigator.wakeLock.request('screen')
    sentinel.addEventListener('release', () => {
      sentinel = null
    })
    return true
  } catch {
    sentinel = null
    return false
  }
}

export async function releaseScreenWakeLock(): Promise<void> {
  const current = sentinel
  sentinel = null
  if (!current) return
  try {
    await current.release()
  } catch {
    // Releasing an already-released lock is harmless.
  }
}

export function wakeLockActive(): boolean {
  return Boolean(sentinel && !sentinel.released)
}
