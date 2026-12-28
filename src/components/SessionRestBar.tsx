import type { RestAudioMode, RestTimerState, SessionClock } from '../types'
import { restAudioModeLabel } from '../lib/audio'
import {
  formatMmSs,
  formatOvertime,
  formatSessionClock,
  overtimeMs,
  remainingSeconds,
  restProgress,
} from '../lib/rest'
import { sessionElapsedMs } from '../lib/sessionClock'

interface SessionRestBarProps {
  now: number
  clock: SessionClock | null
  restTimer: RestTimerState | null
  restAudioMode: RestAudioMode
  wakeLockEnabled: boolean
  wakeLockActive: boolean
  completeHint: string
  editing: boolean
  onTogglePause: () => void
  onAdjustRest: (deltaSeconds: number) => void
  onResetRest: () => void
  onSkipRest: () => void
  onCycleAudioMode: () => void
  onPreviewCue: () => void
  onToggleWakeLock: () => void
}

export function SessionRestBar({
  now,
  clock,
  restTimer,
  restAudioMode,
  wakeLockEnabled,
  wakeLockActive,
  completeHint,
  editing,
  onTogglePause,
  onAdjustRest,
  onResetRest,
  onSkipRest,
  onCycleAudioMode,
  onPreviewCue,
  onToggleWakeLock,
}: SessionRestBarProps) {
  const elapsed = clock ? sessionElapsedMs(clock, now) : 0
  const paused = Boolean(clock && clock.runningSince == null)
  const remaining = restTimer ? remainingSeconds(restTimer.endsAt, now) : 0
  const overtime = restTimer ? overtimeMs(restTimer.endsAt, now) : 0
  const done = Boolean(restTimer && remaining <= 0)
  const progress = restTimer ? restProgress(restTimer.startedAt, restTimer.endsAt, now) : 0

  return (
    <div className="session-rest-bar">
      {!editing ? (
        <div className="session-row">
          <div>
            <div className="muted text-xs">本次用时</div>
            <div className="session-clock">{formatSessionClock(elapsed)}</div>
          </div>
          <button className="btn btn-ghost px-3 py-2 text-sm" onClick={onTogglePause}>
            {paused ? '继续' : '暂停'}
          </button>
        </div>
      ) : null}

      <div className="coach-toolbar">
        <button className="btn px-3 py-2 text-sm" onClick={onCycleAudioMode}>
          {restAudioModeLabel(restAudioMode)}
        </button>
        <button className="btn btn-primary px-3 py-2 text-sm" onClick={onPreviewCue}>
          试听
        </button>
        <button
          className={`btn px-3 py-2 text-sm ${wakeLockEnabled ? 'btn-primary' : ''}`}
          onClick={onToggleWakeLock}
        >
          {wakeLockEnabled ? (wakeLockActive ? '常亮开' : '常亮') : '常亮关'}
        </button>
      </div>
      <p className="muted coach-hint">屏幕常亮可准时提醒；彻底锁屏时 iOS 会暂停网页计时。</p>
      {completeHint ? <div className="complete-hint">{completeHint}</div> : null}

      {restTimer ? (
        <div className={`rest-panel ${done ? 'rest-panel-done' : ''}`}>
          <div className="rest-main">
            <div>
              <div className="muted text-xs">组间休息</div>
              <div className="rest-clock">
                {done ? `休息结束 · 已超出 ${formatOvertime(overtime)}` : formatMmSs(remaining)}
              </div>
              <div className="rest-exercise">
                {restTimer.exerciseName}
                {restTimer.nextSetNumber ? ` · 下一组第 ${restTimer.nextSetNumber} 组` : ''}
              </div>
            </div>
          </div>
          <div className="rest-progress" aria-hidden="true">
            <div className="rest-progress-fill" style={{ width: `${Math.round(progress * 100)}%` }} />
          </div>
          <div className="rest-controls">
            <button className="btn" onClick={() => onAdjustRest(-30)}>
              -30秒
            </button>
            <button className="btn" onClick={() => onAdjustRest(30)}>
              +30秒
            </button>
            <button className="btn" onClick={onResetRest}>
              重置
            </button>
            <button className="btn btn-primary" onClick={onSkipRest}>
              跳过
            </button>
          </div>
        </div>
      ) : null}
    </div>
  )
}
