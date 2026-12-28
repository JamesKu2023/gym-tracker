import type { RestAudioMode } from '../types'

export type { RestAudioMode }

let audioCtx: AudioContext | null = null

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  const Ctor = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctor) return null
  if (!audioCtx) audioCtx = new Ctor()
  return audioCtx
}

function speechAvailable(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined'
}

function pickChineseVoice(): SpeechSynthesisVoice | null {
  if (!speechAvailable()) return null
  try {
    const voices = window.speechSynthesis.getVoices()
    return (
      voices.find((voice) => voice.lang.toLowerCase() === 'zh-cn') ??
      voices.find((voice) => voice.lang.toLowerCase().startsWith('zh')) ??
      null
    )
  } catch {
    return null
  }
}

export function unlockRestAudio(): void {
  const ctx = getAudioContext()
  if (ctx?.state === 'suspended') {
    void ctx.resume()
  }
  if (!speechAvailable()) return
  try {
    window.speechSynthesis.resume()
    const warmup = new SpeechSynthesisUtterance(' ')
    warmup.volume = 0
    warmup.lang = 'zh-CN'
    window.speechSynthesis.speak(warmup)
  } catch {
    // iOS may reject speech warmup; later cues still fall back to tones.
  }
}

function playTones(frequencies: number[], gap: number, duration: number, volume: number): void {
  const ctx = getAudioContext()
  if (!ctx) return
  if (ctx.state === 'suspended') {
    void ctx.resume()
  }
  const start = ctx.currentTime
  frequencies.forEach((frequency, index) => {
    const oscillator = ctx.createOscillator()
    const gain = ctx.createGain()
    const toneStart = start + index * gap
    oscillator.type = 'sine'
    oscillator.frequency.setValueAtTime(frequency, toneStart)
    gain.gain.setValueAtTime(0.0001, toneStart)
    gain.gain.exponentialRampToValueAtTime(volume, toneStart + 0.015)
    gain.gain.exponentialRampToValueAtTime(0.0001, toneStart + duration)
    oscillator.connect(gain)
    gain.connect(ctx.destination)
    oscillator.start(toneStart)
    oscillator.stop(toneStart + duration + 0.02)
  })
}

export function playTenSecondCue(): void {
  playTones([988, 988], 0.18, 0.12, 0.12)
}

export function playRestDoneCue(): void {
  playTones([1174, 1318, 1568], 0.2, 0.16, 0.16)
}

export function playRestChime(): void {
  playRestDoneCue()
}

export function speakCoach(text: string): boolean {
  if (!speechAvailable() || !text.trim()) return false
  try {
    const voices = window.speechSynthesis.getVoices()
    const chinese = pickChineseVoice()
    if (voices.length > 0 && !chinese) return false
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = 'zh-CN'
    utterance.rate = 1
    utterance.pitch = 1
    if (chinese) utterance.voice = chinese
    window.speechSynthesis.speak(utterance)
    return true
  } catch {
    return false
  }
}

export function playCoachCue(kind: 'ten' | 'done' | 'complete', mode: RestAudioMode, speech: string): void {
  if (mode === 'mute') return
  if (kind === 'ten') playTenSecondCue()
  else playRestDoneCue()
  if (mode === 'voice') speakCoach(speech)
}

export function previewCoachCues(mode: RestAudioMode): void {
  unlockRestAudio()
  if (mode === 'mute') return
  playCoachCue('ten', mode, '还有十秒，准备下一组')
  window.setTimeout(() => {
    playCoachCue('done', mode, '休息结束，开始下一组')
  }, 1400)
}

export function cycleRestAudioMode(mode: RestAudioMode): RestAudioMode {
  if (mode === 'voice') return 'beep'
  if (mode === 'beep') return 'mute'
  return 'voice'
}

export function restAudioModeLabel(mode: RestAudioMode): string {
  if (mode === 'voice') return '提示音+语音'
  if (mode === 'beep') return '仅提示音'
  return '静音'
}

export function parseRestAudioMode(value: unknown, restMuted = false): RestAudioMode {
  if (value === 'voice' || value === 'beep' || value === 'mute') return value
  return restMuted ? 'mute' : 'voice'
}

export function vibrateRestDone(): void {
  try {
    navigator.vibrate?.([150, 80, 150])
  } catch {
    // Vibration is optional and unsupported on iOS Safari.
  }
}
