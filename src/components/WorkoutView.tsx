import { useEffect, useMemo, useState } from 'react'
import type { Exercise, ExerciseMode, MuscleGroup, Workout, WorkoutSet } from '../types'
import { MODE_LABELS, MUSCLE_GROUPS } from '../types'
import { exerciseProgress, findPreviousExercise, sessionProgress } from '../lib/compare'
import { uid } from '../lib/ids'
import { emptySet } from '../lib/templates'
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

interface WorkoutViewProps {
  workout: Workout
  history: Workout[]
  restEnabled: boolean
  onChange: (workout: Workout) => void
  onFinish: () => void
  onCancel: () => void
  editing?: boolean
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

export function WorkoutView({
  workout,
  history,
  restEnabled,
  onChange,
  onFinish,
  onCancel,
  editing = false,
}: WorkoutViewProps) {
  const [restLeft, setRestLeft] = useState(0)
  const [customName, setCustomName] = useState('')
  const sessionBadge = sessionProgress(history, workout)
  const totalVolume = workoutVolume(workout)

  useEffect(() => {
    if (restLeft <= 0) return
    const timer = window.setTimeout(() => setRestLeft((value) => value - 1), 1000)
    return () => window.clearTimeout(timer)
  }, [restLeft])

  const update = (patch: Partial<Workout>) => onChange({ ...cloneWorkout(workout), ...patch })

  const updateExercise = (exerciseId: string, updater: (exercise: Exercise) => Exercise) => {
    const next = cloneWorkout(workout)
    next.exercises = next.exercises.map((exercise) =>
      exercise.id === exerciseId ? updater(exercise) : exercise,
    )
    onChange(next)
  }

  const bumpSet = (exerciseId: string, index: number, patch: Partial<WorkoutSet>) => {
    updateExercise(exerciseId, (exercise) => ({
      ...exercise,
      sets: exercise.sets.map((set, setIndex) => (setIndex === index ? { ...set, ...patch } : set)),
    }))
  }

  const addCustom = () => {
    const name = customName.trim()
    if (!name) return
    const next = cloneWorkout(workout)
    next.exercises.push({
      id: uid('ex'),
      name,
      equipment: '',
      mode: 'machine',
      sets: [emptySet(), emptySet(), emptySet()],
    })
    onChange(next)
    setCustomName('')
  }

  return (
    <div className="px-4 pt-4 pb-36">
      <div className="mb-3 flex items-center justify-between gap-3">
        <button className="btn btn-ghost" onClick={onCancel}>
          {editing ? '返回' : '取消'}
        </button>
        <div className="text-center">
          <div className="text-lg font-black">{editing ? '编辑训练' : '训练打卡'}</div>
          <div className="muted text-xs">{workout.date}</div>
        </div>
        <button className="btn btn-primary" onClick={onFinish}>
          {editing ? '保存' : '完成'}
        </button>
      </div>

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
        <label className="mt-3 block text-sm">
          <span className="muted mb-1 block">有氧备注</span>
          <input
            type="text"
            value={workout.cardioNote}
            onChange={(event) => update({ cardioNote: event.target.value })}
            placeholder="例如 快走20分钟"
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
      </section>

      {workout.exercises.map((exercise) => (
        <ExerciseCard
          key={exercise.id}
          exercise={exercise}
          workout={workout}
          history={history}
          onUpdate={(updater) => updateExercise(exercise.id, updater)}
          onBump={(index, patch) => bumpSet(exercise.id, index, patch)}
          onCompleted={() => {
            if (restEnabled) setRestLeft(90)
          }}
          onRemove={() => {
            const next = cloneWorkout(workout)
            next.exercises = next.exercises.filter((item) => item.id !== exercise.id)
            onChange(next)
          }}
        />
      ))}

      <section className="card mb-3 p-4">
        <div className="mb-2 font-bold">添加自定义动作</div>
        <div className="flex gap-2">
          <input
            type="text"
            value={customName}
            onChange={(event) => setCustomName(event.target.value)}
            placeholder="动作名称"
          />
          <button className="btn btn-primary shrink-0" onClick={addCustom}>
            添加
          </button>
        </div>
      </section>

      <div className="fixed right-0 bottom-0 left-0 z-20 px-4 pb-[calc(10px+var(--safe-bottom))]">
        <div className="card flex items-center justify-between gap-3 px-4 py-3">
          <div>
            <div className="muted text-xs">本次总容量</div>
            <div className="text-xl font-black">{formatVolume(totalVolume)}</div>
          </div>
          {restLeft > 0 ? (
            <button className="btn btn-primary" onClick={() => setRestLeft(0)}>
              休息 {restLeft}s · 跳过
            </button>
          ) : (
            <Badge badge={sessionBadge} />
          )}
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
  onCompleted: () => void
  onRemove: () => void
}) {
  const previous = findPreviousExercise(history, workout, exercise.name, exercise.equipment)
  const badge = exerciseProgress(history, workout, exercise)
  const metric = exerciseMetric(exercise)
  const volume = exerciseVolume(exercise)
  const reps = exerciseCompletedReps(exercise)
  const unweighted = isUnweightedBodyweight(exercise)
  const prevMetric = previous ? exerciseMetric(previous.exercise) : null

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
          <div className="text-lg font-black">{exercise.name}</div>
          <div className="muted text-xs">{volumeHint(exercise.mode)}</div>
        </div>
        <Badge badge={badge} />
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

      {exercise.sets.map((set, index) => (
        <div key={index} className="mb-3 rounded-2xl border border-white/5 p-3">
          <div className="mb-2 flex items-center justify-between">
            <div className="font-bold">第 {index + 1} 组</div>
            <button
              className={`btn ${set.completed ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() => {
                onBump(index, { completed: !set.completed })
                if (!set.completed) onCompleted()
              }}
            >
              {set.completed ? '已完成' : '打勾'}
            </button>
          </div>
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
          onClick={() => onUpdate((current) => ({ ...current, sets: [...current.sets, emptySet()] }))}
        >
          加一组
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
