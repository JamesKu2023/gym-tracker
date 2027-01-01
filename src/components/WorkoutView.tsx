import { useEffect, useMemo, useRef, useState } from 'react'
import type {
  Exercise,
  ExerciseMode,
  MuscleGroup,
  RestAudioMode,
  RestTimerState,
  SessionClock,
  Workout,
  WorkoutSet,
} from '../types'
import { MODE_LABELS, MUSCLE_GROUPS } from '../types'
import {
  cycleRestAudioMode,
  playCoachCue,
  previewCoachCues,
  prepareRestAudio,
  unlockRestAudio,
  vibrateRestDone,
} from '../lib/audio'
import { compareExerciseToPrevious, exerciseProgress, findPreviousExercise, sessionProgress } from '../lib/compare'
import { watchSummaryLine } from '../lib/workoutKind'
import { uid } from '../lib/ids'
import {
  REST_PRESETS,
  adjustRestEndsAt,
  exerciseCompleteSpeech,
  nextIncompleteSetNumber,
  nextRestCue,
  recommendRest,
  remainingSeconds,
  resolveRestSeconds,
  restAdviceLabel,
  restDoneSpeech,
  tenSecondSpeech,
} from '../lib/rest'
import { releaseScreenWakeLock, requestScreenWakeLock, wakeLockActive } from '../lib/wakeLock'
import { emptySet } from '../lib/templates'
import type { LibraryExercise } from '../lib/exercises'
import { ExercisePicker } from './ExercisePicker'
import {
  exerciseCompletedReps,
  exerciseMetric,
  exerciseVolume,
  formatKg,
  formatVolume,
  isUnweightedBodyweight,
  volumeHint,
  workoutVolume,
} from '../lib/volume'
import { Badge } from './Badge'
import { CompareRows } from './CompareRows'
import { HeartRateDashboard } from './HeartRateDashboard'
import { SessionRestBar } from './SessionRestBar'
import type { HrBaseline } from '../lib/heartRate'

interface WorkoutViewProps {
  workout: Workout
  history: Workout[]
  restEnabled: boolean
  restAudioMode: RestAudioMode
  wakeLockEnabled: boolean
  sessionClock: SessionClock | null
  restTimer: RestTimerState | null
  onChange: (workout: Workout) => void
  onFinish: () => void
  onCancel: () => void
  onSessionClockChange: (clock: SessionClock | null) => void
  onRestTimerChange: (timer: RestTimerState | null) => void
  onRestAudioModeChange: (mode: RestAudioMode) => void
  onWakeLockEnabledChange: (enabled: boolean) => void
  onEnsureSessionClock: () => void
  editing?: boolean
  autoCloseHint?: string
  hrBaseline: HrBaseline
}

function cloneWorkout(workout: Workout): Workout {
  return {
    ...workout,
    exercises: workout.exercises.map((exercise) => ({
      ...exercise,
      sets: exercise.sets.map((set) => ({ ...set })),
    })),
  }
}

function useNow(intervalMs = 250): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const tick = () => setNow(Date.now())
    const timer = window.setInterval(tick, intervalMs)
    const onVisible = () => {
      prepareRestAudio()
      tick()
    }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('focus', onVisible)
    window.addEventListener('pageshow', onVisible)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('focus', onVisible)
      window.removeEventListener('pageshow', onVisible)
    }
  }, [intervalMs])
  return now
}

function copySetValues(source: WorkoutSet | undefined): WorkoutSet {
  if (!source) return emptySet()
  return {
    weightKg: source.weightKg,
    reps: source.reps,
    rir: source.rir,
    completed: false,
  }
}

function sourceSetForNew(sets: WorkoutSet[]): WorkoutSet | undefined {
  for (let index = sets.length - 1; index >= 0; index -= 1) {
    const set = sets[index]
    if (set && (set.completed || set.weightKg > 0 || set.reps > 0)) return set
  }
  return sets[sets.length - 1]
}

export function WorkoutView({
  workout,
  history,
  restEnabled,
  restAudioMode,
  wakeLockEnabled,
  sessionClock,
  restTimer,
  onChange,
  onFinish,
  onCancel,
  onSessionClockChange,
  onRestTimerChange,
  onRestAudioModeChange,
  onWakeLockEnabledChange,
  onEnsureSessionClock,
  editing = false,
  autoCloseHint = '',
  hrBaseline,
}: WorkoutViewProps) {
  const [pickerOpen, setPickerOpen] = useState(false)
  const [wakeHeld, setWakeHeld] = useState(false)
  const [completeHint, setCompleteHint] = useState('')
  const now = useNow()
  const sessionBadge = sessionProgress(history, workout)
  const totalVolume = workoutVolume(workout)
  const activeRest = restTimer && restTimer.workoutId === workout.id ? restTimer : null
  const cueKey = useRef<string | null>(null)

  useEffect(() => {
    if (!wakeLockEnabled || editing) {
      void releaseScreenWakeLock().then(() => setWakeHeld(false))
      return
    }
    const acquire = () => {
      void requestScreenWakeLock().then((ok) => setWakeHeld(ok && wakeLockActive()))
    }
    acquire()
    const onVisible = () => {
      if (document.visibilityState === 'visible') acquire()
    }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('focus', acquire)
    window.addEventListener('pageshow', acquire)
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('focus', acquire)
      window.removeEventListener('pageshow', acquire)
      void releaseScreenWakeLock()
    }
  }, [wakeLockEnabled, editing, workout.id])

  useEffect(() => {
    if (!completeHint) return
    const timer = window.setTimeout(() => setCompleteHint(''), 3200)
    return () => window.clearTimeout(timer)
  }, [completeHint])

  useEffect(() => {
    if (!activeRest) return
    const remaining = remainingSeconds(activeRest.endsAt, now)
    const cue = nextRestCue(remaining, Boolean(activeRest.warnedTen), activeRest.alerted)
    if (cue === 'none') return
    const key = `${activeRest.exerciseId}-${activeRest.startedAt}-${activeRest.endsAt}-${cue}`
    if (cueKey.current === key) return
    cueKey.current = key
    if (cue === 'ten') {
      playCoachCue('ten', restAudioMode, tenSecondSpeech())
      onRestTimerChange({ ...activeRest, warnedTen: true })
      return
    }
    playCoachCue('done', restAudioMode, restDoneSpeech(activeRest.exerciseName, activeRest.nextSetNumber))
    vibrateRestDone()
    onRestTimerChange({ ...activeRest, alerted: true, warnedTen: true })
  }, [activeRest, now, onRestTimerChange, restAudioMode])

  const update = (patch: Partial<Workout>) => onChange({ ...cloneWorkout(workout), ...patch })

  const markFirstSetStart = (next: Workout) => {
    if (next.firstSetStartedAt) return next
    const alreadyCompleted = next.exercises.some((exercise) => exercise.sets.some((set) => set.completed))
    if (alreadyCompleted) return next
    return { ...next, firstSetStartedAt: new Date().toISOString() }
  }

  const updateExercise = (exerciseId: string, updater: (exercise: Exercise) => Exercise) => {
    const next = cloneWorkout(workout)
    next.exercises = next.exercises.map((exercise) =>
      exercise.id === exerciseId ? updater(exercise) : exercise,
    )
    onChange(markFirstSetStart(next))
  }

  const bumpSet = (exerciseId: string, index: number, patch: Partial<WorkoutSet>) => {
    updateExercise(exerciseId, (exercise) => ({
      ...exercise,
      sets: exercise.sets.map((set, setIndex) => (setIndex === index ? { ...set, ...patch } : set)),
    }))
  }

  const startRestFor = (exercise: Exercise, completedIndex: number) => {
    unlockRestAudio()
    if (!editing) onEnsureSessionClock()
    const nextSetNumber = nextIncompleteSetNumber(exercise.sets, completedIndex)
    if (nextSetNumber == null) {
      playCoachCue('complete', restAudioMode, exerciseCompleteSpeech())
      onRestTimerChange(null)
      setCompleteHint(`${exercise.name} 全部完成！`)
      return
    }
    setCompleteHint('')
    if (!restEnabled) return
    const durationSeconds = resolveRestSeconds(exercise)
    const startedAt = Date.now()
    onRestTimerChange({
      workoutId: workout.id,
      exerciseId: exercise.id,
      exerciseName: exercise.name,
      durationSeconds,
      startedAt,
      endsAt: startedAt + durationSeconds * 1000,
      alerted: false,
      warnedTen: durationSeconds <= 10,
      nextSetNumber,
    })
  }

  const addExercise = (exercise: {
    name: string
    equipment: string
    mode: Exercise['mode']
    restSeconds?: number
  }) => {
    const next = cloneWorkout(workout)
    next.exercises.push({
      id: uid('ex'),
      name: exercise.name,
      equipment: exercise.equipment,
      mode: exercise.mode,
      sets: [emptySet(), emptySet(), emptySet()],
      ...(exercise.restSeconds ? { restSeconds: exercise.restSeconds } : {}),
    })
    onChange(next)
    setPickerOpen(false)
  }

  const addFromLibrary = (exercise: LibraryExercise) => {
    addExercise({
      name: exercise.name,
      equipment: exercise.equipment,
      mode: exercise.mode,
      restSeconds: exercise.restSeconds,
    })
  }

  return (
    <div className={`workout-view ${activeRest ? 'workout-view-resting' : ''}`}>
      <div className="workout-sticky">
        <div className="mb-3 flex items-center justify-between gap-3">
          <button className="btn btn-ghost" onClick={onCancel}>
            {editing ? '返回' : '取消'}
          </button>
          <div className="text-center">
            <div className="text-lg font-black">{editing ? '编辑训练' : '训练打卡'}</div>
            <div className="muted text-xs">{workout.date}</div>
          </div>
          <button
            className="btn btn-primary"
            onClick={() => {
              unlockRestAudio()
              onFinish()
            }}
          >
            {editing ? '保存' : '完成'}
          </button>
        </div>

        <SessionRestBar
          now={now}
          clock={sessionClock}
          restTimer={activeRest}
          restAudioMode={restAudioMode}
          wakeLockEnabled={wakeLockEnabled}
          wakeLockActive={wakeHeld}
          completeHint={autoCloseHint || completeHint}
          editing={editing}
          onTogglePause={() => {
            unlockRestAudio()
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
          onAdjustRest={(deltaSeconds) => {
            if (!activeRest) return
            unlockRestAudio()
            const endsAt = adjustRestEndsAt(activeRest.endsAt, deltaSeconds)
            onRestTimerChange({
              ...activeRest,
              endsAt,
              alerted: remainingSeconds(endsAt, Date.now()) <= 0 ? activeRest.alerted : false,
              warnedTen: remainingSeconds(endsAt, Date.now()) <= 10 ? activeRest.warnedTen : false,
            })
          }}
          onResetRest={() => {
            if (!activeRest) return
            unlockRestAudio()
            const startedAt = Date.now()
            onRestTimerChange({
              ...activeRest,
              startedAt,
              endsAt: startedAt + activeRest.durationSeconds * 1000,
              alerted: false,
              warnedTen: activeRest.durationSeconds <= 10,
            })
          }}
          onSkipRest={() => onRestTimerChange(null)}
          onCycleAudioMode={() => {
            unlockRestAudio()
            onRestAudioModeChange(cycleRestAudioMode(restAudioMode))
          }}
          onPreviewCue={() => previewCoachCues(restAudioMode)}
          onToggleWakeLock={() => {
            unlockRestAudio()
            onWakeLockEnabledChange(!wakeLockEnabled)
          }}
        />
      </div>

      <HeartRateDashboard baseline={hrBaseline} defaultOpen />

      <section className="card mb-3 p-4">
        <div className="grid grid-cols-2 gap-3">
          <label className="text-sm">
            <span className="muted mb-1 block">日期</span>
            <input
              type="date"
              value={workout.date}
              onChange={(event) => update({ date: event.target.value })}
            />
          </label>
          <label className="text-sm">
            <span className="muted mb-1 block">部位</span>
            <select
              value={workout.muscleGroup}
              onChange={(event) => update({ muscleGroup: event.target.value as MuscleGroup })}
            >
              {MUSCLE_GROUPS.map((group) => (
                <option key={group} value={group}>
                  {group}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            <span className="muted mb-1 block">时长（分钟）</span>
            <input
              type="number"
              inputMode="numeric"
              value={workout.durationMinutes || ''}
              onChange={(event) => update({ durationMinutes: Number(event.target.value) || 0 })}
            />
          </label>
          <label className="text-sm">
            <span className="muted mb-1 block">体重 kg</span>
            <input
              type="number"
              inputMode="decimal"
              value={workout.bodyWeightKg ?? ''}
              onChange={(event) =>
                update({
                  bodyWeightKg: event.target.value === '' ? null : Number(event.target.value),
                })
              }
            />
          </label>
        </div>
        <p className="muted mt-3 text-xs">正式组建议保留余力 RIR 2–3，不盲目力竭。末尾可选 15–20 分钟坡度快走。</p>
        <label className="mt-3 block text-sm">
          <span className="muted mb-1 block">有氧备注</span>
          <input
            type="text"
            value={workout.cardioNote}
            onChange={(event) => update({ cardioNote: event.target.value })}
            placeholder="例如 坡度快走 15–20 分钟"
          />
        </label>
        <label className="mt-3 block text-sm">
          <span className="muted mb-1 block">训练备注</span>
          <input
            type="text"
            value={workout.notes}
            onChange={(event) => update({ notes: event.target.value })}
            placeholder="可选"
          />
        </label>
        {workout.watch ? (
          <p className="mt-3 text-sm text-teal-300">已同步手表：{watchSummaryLine(workout.watch)}</p>
        ) : null}
        {autoCloseHint ? <div className="complete-hint mt-3">{autoCloseHint}</div> : null}
      </section>

      {workout.exercises.map((exercise) => (
        <ExerciseCard
          key={exercise.id}
          exercise={exercise}
          workout={workout}
          history={history}
          onUpdate={(updater) => updateExercise(exercise.id, updater)}
          onBump={(index, patch) => bumpSet(exercise.id, index, patch)}
          onCompleted={(setIndex) => startRestFor(exercise, setIndex)}
          onRemove={() => {
            const next = cloneWorkout(workout)
            next.exercises = next.exercises.filter((item) => item.id !== exercise.id)
            onChange(next)
          }}
        />
      ))}

      <section className="card mb-3 p-4">
        <div className="mb-2 font-bold">添加动作</div>
        <p className="muted mb-3 text-sm">从常见动作库搜索或按肌群点选，不必每次手打名称。</p>
        <button className="btn btn-primary w-full py-3" onClick={() => setPickerOpen(true)}>
          搜索 / 选择常见动作
        </button>
      </section>

      {pickerOpen ? (
        <ExercisePicker
          title="添加动作"
          confirmLabel="加入训练"
          onClose={() => setPickerOpen(false)}
          onPick={addFromLibrary}
          onCustom={(name) => addExercise({ name, equipment: '', mode: 'machine' })}
        />
      ) : null}

      <div className="fixed right-0 bottom-0 left-0 z-20 px-4 pb-[calc(10px+var(--safe-bottom))]">
        <div className="card flex items-center justify-between gap-3 px-4 py-3">
          <div>
            <div className="muted text-xs">本次总容量</div>
            <div className="text-xl font-black">{formatVolume(totalVolume)}</div>
          </div>
          <Badge badge={sessionBadge} />
        </div>
      </div>
    </div>
  )
}

function ExerciseCard({
  exercise,
  workout,
  history,
  onUpdate,
  onBump,
  onCompleted,
  onRemove,
}: {
  exercise: Exercise
  workout: Workout
  history: Workout[]
  onUpdate: (updater: (exercise: Exercise) => Exercise) => void
  onBump: (index: number, patch: Partial<WorkoutSet>) => void
  onCompleted: (setIndex: number) => void
  onRemove: () => void
}) {
  const previous = findPreviousExercise(history, workout, exercise.name, exercise.equipment)
  const badge = exerciseProgress(history, workout, exercise)
  const compared = compareExerciseToPrevious(history, workout, exercise)
  const metric = exerciseMetric(exercise)
  const volume = exerciseVolume(exercise)
  const reps = exerciseCompletedReps(exercise)
  const unweighted = isUnweightedBodyweight(exercise)
  const prevMetric = previous ? exerciseMetric(previous.exercise) : null
  const recommendation = recommendRest(exercise.name)
  const restSeconds = resolveRestSeconds(exercise)
  const advice = restAdviceLabel(exercise)

  const previousText = useMemo(() => {
    if (!previous) return '首次记录，完成后会成为对比基准'
    return previous.exercise.sets
      .filter((set) => set.completed)
      .map((set) => `${formatKg(set.weightKg)}×${set.reps}`)
      .join('  ')
  }, [previous])

  return (
    <section className="card mb-3 p-4">
      <div className="mb-2 flex items-start justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="text-lg font-black">{exercise.name}</div>
            {exercise.equipment.trim() ? (
              <span className="equip-badge">{exercise.equipment.trim()}</span>
            ) : null}
          </div>
          <div className="muted text-xs">{volumeHint(exercise.mode)}</div>
        </div>
        <Badge badge={badge} />
      </div>

      <div className="rest-recommend mb-3">
        <div className="text-sm font-bold">{advice}</div>
        <div className="muted mt-1 text-xs">
          {recommendation.rangeLabel}
          {recommendation.tier === 'cardio' ? ' · 可连续完成' : ''}
          {` · 当前计时 ${restSeconds} 秒`}
        </div>
        <div className="rest-presets mt-2">
          {REST_PRESETS.map((seconds) => (
            <button
              key={seconds}
              className={`btn px-3 py-2 text-sm ${restSeconds === seconds ? 'btn-primary' : ''}`}
              onClick={() => onUpdate((current) => ({ ...current, restSeconds: seconds }))}
            >
              {seconds}s
            </button>
          ))}
        </div>
      </div>

      <div className="mb-3 grid grid-cols-2 gap-2">
        <label className="text-sm">
          <span className="muted mb-1 block">器械标签</span>
          <input
            type="text"
            value={exercise.equipment}
            onChange={(event) =>
              onUpdate((current) => ({ ...current, equipment: event.target.value }))
            }
            placeholder="如 新器械 / 旧器械"
          />
        </label>
        <label className="text-sm">
          <span className="muted mb-1 block">模式</span>
          <select
            value={exercise.mode}
            onChange={(event) =>
              onUpdate((current) => ({ ...current, mode: event.target.value as ExerciseMode }))
            }
          >
            {Object.entries(MODE_LABELS).map(([mode, label]) => (
              <option key={mode} value={mode}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="mb-3 rounded-2xl bg-black/20 px-3 py-2 text-sm">
        <div className="muted">上次同器械记录 {previous ? `· ${previous.workout.date}` : ''}</div>
        <div className="mt-1 font-semibold">{previousText || '无完成组'}</div>
        {prevMetric ? (
          <div className="muted mt-1">
            上次{prevMetric.kind === 'reps' ? '次数' : '容量'} {formatVolume(prevMetric.value)}
          </div>
        ) : null}
      </div>

      {compared.sets.current > 0 || !compared.previousDate ? (
        <CompareRows
          title="本次对比上次"
          previousDate={compared.previousDate}
          rows={[
            { label: '容量', compare: compared.volume },
            { label: '组数', compare: compared.sets, unit: '组' },
            { label: '次数', compare: compared.reps, unit: '次' },
          ]}
        />
      ) : (
        <div className="compare-panel mb-3">
          <div className="muted text-xs">本次对比上次 · 上次 {compared.previousDate}</div>
          <div className="mt-2 text-sm">
            上次容量 {compared.volume.previous} · 组数 {compared.sets.previous} · 次数 {compared.reps.previous}
          </div>
          <div className="muted mt-1 text-xs">完成本组后显示与上次的差值</div>
        </div>
      )}

      {exercise.sets.map((set, index) => (
        <div key={index} className={`set-row mb-3 ${set.completed ? 'set-row-done' : 'set-row-todo'}`}>
          <div className="mb-2 flex items-center justify-between gap-2">
            <div className="font-black">
              第 {index + 1} 组
              <span className={`set-status ${set.completed ? 'done' : 'todo'}`}>
                {set.completed ? '已完成' : '未完成'}
              </span>
            </div>
            {index > 0 ? (
              <button
                className="btn btn-ghost px-3 py-2 text-sm"
                onClick={() => {
                  const previousSet = exercise.sets[index - 1]
                  if (!previousSet) return
                  onBump(index, {
                    weightKg: previousSet.weightKg,
                    reps: previousSet.reps,
                  })
                }}
              >
                复制上组
              </button>
            ) : null}
          </div>
          <button
            className={`set-check-btn ${set.completed ? 'done' : 'todo'}`}
            onClick={() => {
              onBump(index, {
                completed: !set.completed,
                completedAt: !set.completed ? new Date().toISOString() : null,
              })
              if (!set.completed) onCompleted(index)
            }}
          >
            {set.completed ? '已完成 ✓' : '未完成 · 点此打勾'}
          </button>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="muted mb-1 text-xs">
                {exercise.mode === 'dumbbell_single' ? '单手重量 kg' : '重量 kg'}
              </div>
              <div className="stepper">
                <button
                  onClick={() =>
                    onBump(index, { weightKg: Math.max(0, Math.round((set.weightKg - 2.5) * 10) / 10) })
                  }
                >
                  −
                </button>
                <input
                  inputMode="decimal"
                  value={set.weightKg}
                  onChange={(event) => onBump(index, { weightKg: Number(event.target.value) || 0 })}
                />
                <button
                  onClick={() => onBump(index, { weightKg: Math.round((set.weightKg + 2.5) * 10) / 10 })}
                >
                  +
                </button>
              </div>
              {exercise.mode === 'dumbbell_single' ? (
                <div className="muted mt-1 text-xs">双手合计 {formatKg(set.weightKg * 2)} kg</div>
              ) : null}
            </div>
            <div>
              <div className="muted mb-1 text-xs">次数</div>
              <div className="stepper">
                <button onClick={() => onBump(index, { reps: Math.max(0, set.reps - 1) })}>−</button>
                <input
                  inputMode="numeric"
                  value={set.reps}
                  onChange={(event) => onBump(index, { reps: Number(event.target.value) || 0 })}
                />
                <button onClick={() => onBump(index, { reps: set.reps + 1 })}>+</button>
              </div>
            </div>
          </div>
          <div className="mt-2 flex flex-wrap gap-1">
            {[0, 1, 2, 3, 4].map((rir) => (
              <button
                key={rir}
                className={`btn px-3 py-2 text-sm ${set.rir === rir ? 'btn-primary' : ''}`}
                onClick={() => onBump(index, { rir })}
              >
                RIR {rir}
              </button>
            ))}
          </div>
        </div>
      ))}

      <div className="mb-3 flex gap-2">
        <button
          className="btn flex-1"
          onClick={() =>
            onUpdate((current) => ({
              ...current,
              sets: [...current.sets, copySetValues(sourceSetForNew(current.sets))],
            }))
          }
        >
          + 加一组
        </button>
        <button
          className="btn flex-1"
          onClick={() =>
            onUpdate((current) => ({
              ...current,
              sets: current.sets.length > 1 ? current.sets.slice(0, -1) : current.sets,
            }))
          }
        >
          减一组
        </button>
        <button className="btn btn-danger" onClick={onRemove}>
          删除
        </button>
      </div>

      <div className="flex items-center justify-between text-sm">
        <span className="muted">
          {unweighted ? `完成次数 ${reps}` : `动作容量 ${formatVolume(volume)}`}
        </span>
        <span className="font-bold">
          {metric.kind === 'reps' ? `${metric.value} 次` : formatVolume(metric.value)}
        </span>
      </div>
    </section>
  )
}
