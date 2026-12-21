let audioCtx: AudioContext | null = null

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  const Ctor = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctor) return null
  if (!audioCtx) audioCtx = new Ctor()
  return audioCtx
}

export function unlockRestAudio(): void {
  const ctx = getAudioContext()
  if (!ctx) return
  if (ctx.state === 'suspended') {
    void ctx.resume()
  }
}

export function playRestChime(): void {
  const ctx = getAudioContext()
  if (!ctx) return
  if (ctx.state === 'suspended') {
    void ctx.resume()
  }

  const start = ctx.currentTime
  const tones = [784, 1046]
  tones.forEach((frequency, index) => {
    const oscillator = ctx.createOscillator()
    const gain = ctx.createGain()
    const toneStart = start + index * 0.16
    oscillator.type = 'sine'
    oscillator.frequency.setValueAtTime(frequency, toneStart)
    gain.gain.setValueAtTime(0.0001, toneStart)
    gain.gain.exponentialRampToValueAtTime(0.11, toneStart + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, toneStart + 0.28)
    oscillator.connect(gain)
    gain.connect(ctx.destination)
    oscillator.start(toneStart)
    oscillator.stop(toneStart + 0.3)
  })
}

export function vibrateRestDone(): void {
  try {
    navigator.vibrate?.([150, 80, 150])
  } catch {
    // Vibration is optional and unsupported on iOS Safari.
  }
}
