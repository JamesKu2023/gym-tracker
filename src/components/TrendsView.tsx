import { useMemo, useState } from 'react'
import type { MuscleGroup, Workout } from '../types'
import { exerciseKey } from '../lib/compare'
import { exerciseTrend, uniqueExercises, volumeTrend, weeklySummaries } from '../lib/stats'
import { formatVolume } from '../lib/volume'
import { TrendChart } from './Chart'

const FILTERS: Array<MuscleGroup | '全部'> = ['全部', '胸', '背', '肩', '腿']

export function TrendsView({ workouts }: { workouts: Workout[] }) {
  const [group, setGroup] = useState<MuscleGroup | '全部'>('全部')
  const exercises = useMemo(() => uniqueExercises(workouts), [workouts])
  const [exerciseId, setExerciseId] = useState('')
  const selected = exercises.find((item) => exerciseKey(item.name, item.equipment) === exerciseId)

  const sessionPoints = volumeTrend(workouts, group)
  const exercisePoints = selected ? exerciseTrend(workouts, selected.name, selected.equipment) : []
  const weeks = weeklySummaries(
    group === '全部' ? workouts : workouts.filter((workout) => workout.muscleGroup === group),
  )

  return (
    <div className="px-4 pt-4">
      <h1 className="mb-3 text-2xl font-black">容量趋势</h1>
      <div className="mb-3 flex gap-2 overflow-x-auto pb-1">
        {FILTERS.map((item) => (
          <button
            key={item}
            className={`btn shrink-0 ${group === item ? 'btn-primary' : ''}`}
            onClick={() => setGroup(item)}
          >
            {item}
          </button>
        ))}
      </div>

      <section className="card mb-3 p-4">
        <div className="mb-2 font-bold">训练容量趋势</div>
        <TrendChart points={sessionPoints} unit="" />
      </section>

      <section className="card mb-3 p-4">
        <div className="mb-2 font-bold">单动作趋势</div>
        <select value={exerciseId} onChange={(event) => setExerciseId(event.target.value)}>
          <option value="">选择动作（按名称+器械）</option>
          {exercises.map((item) => (
            <option key={exerciseKey(item.name, item.equipment)} value={exerciseKey(item.name, item.equipment)}>
              {item.name}
              {item.equipment ? ` · ${item.equipment}` : ''}
            </option>
          ))}
        </select>
        <div className="mt-3">
          <TrendChart
            points={exercisePoints}
            unit={exercisePoints[0]?.label === '次数' ? '次' : ''}
            emptyText={selected ? '该动作暂无趋势数据' : '请选择动作查看趋势'}
          />
        </div>
      </section>

      <section className="card p-4">
        <div className="mb-3 font-bold">每周汇总</div>
        {weeks.length === 0 ? (
          <div className="muted text-sm">暂无周数据</div>
        ) : (
          <div className="space-y-2">
            {weeks.map((week) => (
              <div key={week.weekStart} className="flex items-center justify-between rounded-2xl bg-black/20 px-3 py-3">
                <div>
                  <div className="font-bold">周起始 {week.weekStart}</div>
                  <div className="muted text-sm">{week.sessionCount} 次训练</div>
                </div>
                <div className="text-lg font-black">{formatVolume(week.totalVolume)}</div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
