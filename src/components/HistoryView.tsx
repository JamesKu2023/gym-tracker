import { formatDisplayDate, weekdayLabel } from '../lib/ids'
import { sessionProgress } from '../lib/compare'
import { workoutCoverage } from '../lib/importExport'
import { formatVolume, workoutVolume } from '../lib/volume'
import { cardioSummaryLine, isCardioWorkout, watchSummaryLine } from '../lib/workoutKind'
import { CARDIO_ACTIVITY_LABELS, type Workout } from '../types'
import { Badge } from './Badge'

interface HistoryViewProps {
  workouts: Workout[]
  onOpen: (workout: Workout) => void
  onDelete: (id: string) => void
  onExportJson: () => void
  onExportCsv: () => void
  onImport: () => void
}

export function HistoryView({
  workouts,
  onOpen,
  onDelete,
  onExportJson,
  onExportCsv,
  onImport,
}: HistoryViewProps) {
  const coverage = workoutCoverage(workouts)

  return (
    <div className="px-4 pt-4">
      <h1 className="mb-3 text-2xl font-black">历史记录</h1>
      <section className="card coverage-banner mb-3 p-4">
        <div className="muted text-xs">本地已存训练覆盖</div>
        <div className="mt-1 text-lg font-black">{coverage.label}</div>
        <p className="muted mt-1 text-xs">导入前可先看次数和起止日期，确认历史是否导全。数据只保存在本机。</p>
      </section>
      <div className="mb-3 grid grid-cols-3 gap-2">
        <button className="btn btn-primary" onClick={onImport}>
          导入 JSON
        </button>
        <button className="btn" onClick={onExportJson}>
          导出 JSON
        </button>
        <button className="btn" onClick={onExportCsv}>
          导出 CSV
        </button>
      </div>

      {workouts.length === 0 ? (
        <section className="card p-4">
          <div className="font-bold">暂无历史</div>
          <p className="muted mt-1 text-sm">完成训练或导入 JSON 后会显示在这里。</p>
        </section>
      ) : (
        <div className="space-y-3">
          {workouts.map((workout) => (
            <article key={workout.id} className="card p-4">
              <button className="w-full text-left" onClick={() => onOpen(workout)}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-lg font-black">
                      {isCardioWorkout(workout)
                        ? CARDIO_ACTIVITY_LABELS[workout.cardio?.activity ?? 'other']
                        : workout.muscleGroup}{' '}
                      · {formatDisplayDate(workout.date)} 周
                      {weekdayLabel(workout.date)}
                    </div>
                    <div className="muted text-sm">
                      {isCardioWorkout(workout)
                        ? cardioSummaryLine(workout.cardio) || `${workout.durationMinutes || 0} 分钟`
                        : `${workout.exercises.length} 个动作 · 容量 ${formatVolume(workoutVolume(workout))}${
                            workout.durationMinutes ? ` · ${workout.durationMinutes} 分钟` : ''
                          }`}
                    </div>
                    {workout.watch ? (
                      <div className="mt-1 text-xs text-teal-300">手表 {watchSummaryLine(workout.watch)}</div>
                    ) : null}
                    {workout.autoClosed ? (
                      <div className="mt-1 text-xs text-amber-300">本次为自动结束并保存</div>
                    ) : null}
                  </div>
                  <Badge badge={sessionProgress(workouts, workout)} />
                </div>
              </button>
              <div className="mt-3 flex gap-2">
                <button className="btn flex-1" onClick={() => onOpen(workout)}>
                  查看 / 编辑
                </button>
                <button
                  className="btn btn-danger"
                  onClick={() => {
                    if (window.confirm('确定删除这条训练记录？')) onDelete(workout.id)
                  }}
                >
                  删除
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
