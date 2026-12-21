import { formatDisplayDate, weekdayLabel } from '../lib/ids'
import { sessionProgress } from '../lib/compare'
import { formatVolume, workoutVolume } from '../lib/volume'
import type { Workout } from '../types'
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
  return (
    <div className="px-4 pt-4">
      <h1 className="mb-3 text-2xl font-black">历史记录</h1>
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
                      {workout.muscleGroup} · {formatDisplayDate(workout.date)} 周
                      {weekdayLabel(workout.date)}
                    </div>
                    <div className="muted text-sm">
                      {workout.exercises.length} 个动作 · 容量 {formatVolume(workoutVolume(workout))}
                      {workout.durationMinutes ? ` · ${workout.durationMinutes} 分钟` : ''}
                    </div>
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
