import type { RestTimerState, SessionClock } from '../types'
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
  restMuted: boolean
  editing: boolean
  onTogglePause: () => void
  onAdjustRest: (deltaSeconds: number) => void
  onResetRest: () => void
  onSkipRest: () => void
  onToggleMute: () => void
}

export function SessionRestBar({
  now,
  clock,
  restTimer,
  restMuted,
  editing,
  onTogglePause,
  onAdjustRest,
  onResetRest,
  onSkipRest,
  onToggleMute,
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

      {restTimer ? (
        <div className={`rest-panel ${done ? 'rest-panel-done' : ''}`}>
          <div className="rest-main">
            <div>
              <div className="muted text-xs">组间休息</div>
              <div className="rest-clock">
                {done ? `休息结束 · 已超出 ${formatOvertime(overtime)}` : formatMmSs(remaining)}
              </div>
              <div className="rest-exercise">{restTimer.exerciseName}</div>
            </div>
            <button className="btn btn-ghost px-3 py-2 text-sm" onClick={onToggleMute}>
              {restMuted ? '取消静音' : '静音'}
            </button>
          </div>
          <div className="rest-progress" aria-hidden="true">
            <div className="rest-progress-fill" style={{ width: `${Math.round(progress * 100)}%` }} />
          </div>
          <div className="rest-controls">
            <button className="btn" onClick={() => onAdjustRest(-15)}>
              -15秒
            </button>
            <button className="btn" onClick={() => onAdjustRest(15)}>
              +15秒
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
