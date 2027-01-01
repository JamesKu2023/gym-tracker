import type { CardioActivity, CardioMetrics, RestAudioMode, SessionClock, Workout } from '../types'
import { CARDIO_ACTIVITIES, CARDIO_ACTIVITY_LABELS } from '../types'
import { cycleRestAudioMode } from '../lib/audio'
import { compareCardioToPrevious } from '../lib/compare'
import {
  activityUsesIncline,
  activityUsesPace,
  isCompletePaceInput,
  parsePaceMinPerKm,
  speedFromPace,
} from '../lib/cardio'
import { formatPace, watchSummaryLine } from '../lib/workoutKind'
import { CompareRows } from './CompareRows'
import { HeartRateDashboard } from './HeartRateDashboard'
import { SessionRestBar } from './SessionRestBar'
import type { HrBaseline } from '../lib/heartRate'
import { useEffect, useState } from 'react'

interface CardioViewProps {
  workout: Workout
  history: Workout[]
  restAudioMode: RestAudioMode
  wakeLockEnabled: boolean
  sessionClock: SessionClock | null
  editing?: boolean
  autoCloseHint?: string
  onChange: (workout: Workout) => void
  onFinish: () => void
  onCancel: () => void
  onSessionClockChange: (clock: SessionClock | null) => void
  onRestAudioModeChange: (mode: RestAudioMode) => void
  onWakeLockEnabledChange: (enabled: boolean) => void
  onEnsureSessionClock: () => void
  hrBaseline: HrBaseline
}

function useNow(intervalMs = 250): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const tick = () => setNow(Date.now())
    const timer = window.setInterval(tick, intervalMs)
    return () => window.clearInterval(timer)
  }, [intervalMs])
  return now
}

function numberOrNull(value: string): number | null {
  if (!value.trim()) return null
  const n = Number(value)
  return Number.isFinite(n) ? n : null
}

export function CardioView({
  workout,
  history,
  restAudioMode,
  wakeLockEnabled,
  sessionClock,
  editing = false,
  autoCloseHint = '',
  onChange,
  onFinish,
  onCancel,
  onSessionClockChange,
  onRestAudioModeChange,
  onWakeLockEnabledChange,
  onEnsureSessionClock,
  hrBaseline,
}: CardioViewProps) {
  const now = useNow()
  const cardio = workout.cardio
  const compared = compareCardioToPrevious(history, workout)
  const activity = cardio?.activity ?? 'treadmill'
  const [paceText, setPaceText] = useState(() =>
    cardio?.paceMinPerKm != null ? String(cardio.paceMinPerKm) : '',
  )
  const [paceEditing, setPaceEditing] = useState(false)

  useEffect(() => {
    if (paceEditing) return
    setPaceText(cardio?.paceMinPerKm != null ? String(cardio.paceMinPerKm) : '')
  }, [cardio?.paceMinPerKm, paceEditing, workout.id])

  const patchCardio = (patch: Partial<CardioMetrics>) => {
    const nextCardio: CardioMetrics = {
      activity,
      durationMinutes: cardio?.durationMinutes ?? null,
      inclinePercent: cardio?.inclinePercent ?? null,
      paceMinPerKm: cardio?.paceMinPerKm ?? null,
      speedKmh: cardio?.speedKmh ?? null,
      distanceKm: cardio?.distanceKm ?? null,
      avgHr: cardio?.avgHr ?? null,
      activeKcal: cardio?.activeKcal ?? null,
      ...patch,
    }
    onChange({
      ...workout,
      kind: 'cardio',
      cardio: nextCardio,
      durationMinutes: nextCardio.durationMinutes ?? workout.durationMinutes,
    })
  }

  return (
    <div className="workout-view">
      <div className="workout-sticky">
        <div className="mb-3 flex items-center justify-between gap-3">
          <button className="btn btn-ghost" onClick={onCancel}>
            {editing ? '返回' : '取消'}
          </button>
          <div className="text-center">
            <div className="text-lg font-black">{editing ? '编辑有氧' : '有氧打卡'}</div>
            <div className="muted text-xs">{workout.date}</div>
          </div>
          <button className="btn btn-primary" onClick={onFinish}>
            {editing ? '保存' : '完成'}
          </button>
        </div>
        <SessionRestBar
          now={now}
          clock={sessionClock}
          restTimer={null}
          restAudioMode={restAudioMode}
          wakeLockEnabled={wakeLockEnabled}
          wakeLockActive={false}
          completeHint={autoCloseHint}
          editing={editing}
          onTogglePause={() => {
            if (!sessionClock) {
              onEnsureSessionClock()
              return
            }
            if (sessionClock.runningSince == null) {
              onSessionClockChange({ ...sessionClock, runningSince: Date.now() })
            } else {
              const elapsed =
                sessionClock.elapsedBeforeMs + Math.max(0, Date.now() - sessionClock.runningSince)
              onSessionClockChange({
                ...sessionClock,
                elapsedBeforeMs: elapsed,
                runningSince: null,
              })
            }
          }}
          onAdjustRest={() => undefined}
          onResetRest={() => undefined}
          onSkipRest={() => undefined}
          onCycleAudioMode={() => onRestAudioModeChange(cycleRestAudioMode(restAudioMode))}
          onPreviewCue={() => undefined}
          onToggleWakeLock={() => onWakeLockEnabledChange(!wakeLockEnabled)}
        />
      </div>

      {autoCloseHint ? <div className="complete-hint mb-3">{autoCloseHint}</div> : null}

      <HeartRateDashboard baseline={hrBaseline} defaultOpen />

      <section className="card mb-3 p-4">
        <div className="mb-3 font-bold">有氧类型</div>
        <div className="flex flex-wrap gap-2">
          {CARDIO_ACTIVITIES.map((item) => (
            <button
              key={item}
              className={`btn px-3 py-2 text-sm ${activity === item ? 'btn-primary' : ''}`}
              onClick={() => patchCardio({ activity: item as CardioActivity })}
            >
              {CARDIO_ACTIVITY_LABELS[item]}
            </button>
          ))}
        </div>
        <p className="muted mt-3 text-xs">有氧不用填组数、次数和重量。跑步机优先记时长、坡度和配速。</p>
      </section>

      <section className="card mb-3 p-4">
        <div className="grid grid-cols-2 gap-3">
          <label className="text-sm">
            <span className="muted mb-1 block">日期</span>
            <input
              type="date"
              value={workout.date}
              onChange={(event) => onChange({ ...workout, date: event.target.value })}
            />
          </label>
          <label className="text-sm">
            <span className="muted mb-1 block">时长（分钟）</span>
            <input
              type="number"
              inputMode="decimal"
              value={cardio?.durationMinutes ?? ''}
              onChange={(event) => patchCardio({ durationMinutes: numberOrNull(event.target.value) })}
            />
          </label>
          {activityUsesIncline(activity) ? (
            <label className="text-sm">
              <span className="muted mb-1 block">坡度 %</span>
              <input
                type="number"
                inputMode="decimal"
                value={cardio?.inclinePercent ?? ''}
                onChange={(event) => patchCardio({ inclinePercent: numberOrNull(event.target.value) })}
              />
            </label>
          ) : null}
          {activityUsesPace(activity) ? (
            <label className="text-sm">
              <span className="muted mb-1 block">配速（分钟/公里，如 6.5 或 6:30）</span>
              <input
                type="text"
                inputMode="decimal"
                value={paceText}
                onFocus={() => setPaceEditing(true)}
                onBlur={() => {
                  setPaceEditing(false)
                  const pace = parsePaceMinPerKm(paceText)
                  if (paceText.trim() && pace == null) return
                  patchCardio({ paceMinPerKm: pace, speedKmh: speedFromPace(pace) })
                  if (pace != null) setPaceText(paceText.includes(':') || paceText.includes("'") ? paceText.trim() : String(pace))
                }}
                onChange={(event) => {
                  const next = event.target.value
                  setPaceEditing(true)
                  setPaceText(next)
                  if (!isCompletePaceInput(next)) return
                  const pace = parsePaceMinPerKm(next)
                  patchCardio({ paceMinPerKm: pace, speedKmh: speedFromPace(pace) })
                }}
              />
            </label>
          ) : null}
          <label className="text-sm">
            <span className="muted mb-1 block">距离 km</span>
            <input
              type="number"
              inputMode="decimal"
              value={cardio?.distanceKm ?? ''}
              onChange={(event) => patchCardio({ distanceKm: numberOrNull(event.target.value) })}
            />
          </label>
          <label className="text-sm">
            <span className="muted mb-1 block">平均心率</span>
            <input
              type="number"
              inputMode="numeric"
              value={cardio?.avgHr ?? ''}
              onChange={(event) => patchCardio({ avgHr: numberOrNull(event.target.value) })}
            />
          </label>
          <label className="text-sm">
            <span className="muted mb-1 block">活动消耗 千卡</span>
            <input
              type="number"
              inputMode="numeric"
              value={cardio?.activeKcal ?? ''}
              onChange={(event) => patchCardio({ activeKcal: numberOrNull(event.target.value) })}
            />
          </label>
        </div>
        <label className="mt-3 block text-sm">
          <span className="muted mb-1 block">备注</span>
          <input
            type="text"
            value={workout.notes}
            onChange={(event) => onChange({ ...workout, notes: event.target.value })}
            placeholder="可选"
          />
        </label>
        {workout.watch ? (
          <p className="mt-3 text-sm text-teal-300">已同步手表：{watchSummaryLine(workout.watch)}</p>
        ) : null}
      </section>

      <section className="card mb-3 p-4">
        <CompareRows
          title="与上次同类型有氧对比"
          previousDate={compared.previousDate}
          rows={[
            { label: '时长', compare: compared.durationMinutes, unit: '分钟' },
            { label: '距离', compare: compared.distanceKm, unit: 'km' },
            {
              label: '坡度',
              compare: compared.inclinePercent,
              unit: '%',
            },
            {
              label: '配速',
              compare: compared.paceMinPerKm,
              formatValue: (value) => (value > 0 ? formatPace(value) : '0'),
            },
          ]}
        />
      </section>
    </div>
  )
}
