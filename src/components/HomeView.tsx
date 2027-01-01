import type { HealthLog, MuscleGroup, Workout } from '../types'
import { formatDisplayDate, todayIsoDate, weekdayLabel } from '../lib/ids'
import { HealthSyncPrompt } from './HealthSyncPrompt'
import { HomeHealthReminder } from './HomeHealthReminder'
import { sessionProgress } from '../lib/compare'
import { formatVolume, workoutVolume } from '../lib/volume'
import { cardioSummaryLine, isCardioWorkout } from '../lib/workoutKind'
import { CARDIO_ACTIVITY_LABELS } from '../types'
import { Badge } from './Badge'

const GROUPS: { key: Exclude<MuscleGroup, '其他'>; hint: string }[] = [
  { key: '胸', hint: '卧推 / 夹胸' },
  { key: '背', hint: '引体 / 划船' },
  { key: '腿', hint: '深蹲 / 腿举' },
  { key: '肩', hint: '推举 / 侧平举' },
]

interface HomeViewProps {
  workouts: Workout[]
  draft: Workout | null
  healthLogs: HealthLog[]
  onStart: (group: Exclude<MuscleGroup, '其他'>) => void
  onStartCardio: () => void
  onResume: () => void
  onImport: () => void
  onEditTemplates: () => void
  onOpenDaily: () => void
  onToast: (message: string) => void
}

export function HomeView({
  workouts,
  draft,
  healthLogs,
  onStart,
  onStartCardio,
  onResume,
  onImport,
  onEditTemplates,
  onOpenDaily,
  onToast,
}: HomeViewProps) {
  const last = workouts[0]
  const lastBadge = last ? sessionProgress(workouts, last) : null
  const latestHealthDate = [...healthLogs].sort((a, b) => b.date.localeCompare(a.date))[0]?.date ?? null
  const todayHealth = healthLogs.find((log) => log.date === todayIsoDate())

  return (
    <div className="px-4 pt-4">
      <header className="mb-4">
        <p className="muted text-sm">离线可用 · 数据仅存本机 · 隔天一练 胸/背/腿/肩</p>
        <h1 className="mt-1 text-3xl font-black tracking-tight">健身训练记录</h1>
      </header>

      {todayHealth ? (
        <p className="muted mb-4 text-xs">今日苹果健康已同步（{todayHealth.date}）</p>
      ) : (
        <HealthSyncPrompt onOpenDaily={onOpenDaily} onToast={onToast} />
      )}
      <HomeHealthReminder date={todayIsoDate()} healthLogs={healthLogs} />
      {!todayHealth && latestHealthDate ? (
        <p className="muted mb-4 text-xs">最近一次健康同步：{latestHealthDate}</p>
      ) : null}

      {draft ? (
        <button className="card mb-4 w-full p-4 text-left" onClick={onResume}>
          <div className="text-sm muted">进行中的训练</div>
          <div className="mt-1 flex items-center justify-between">
            <div className="text-xl font-bold">
              {draft.muscleGroup} · {formatDisplayDate(draft.date)}
            </div>
            <span className="btn btn-primary">继续</span>
          </div>
        </button>
      ) : null}

      <section className="mb-4 grid grid-cols-2 gap-3">
        {GROUPS.map((group) => (
          <button
            key={group.key}
            className="card min-h-28 p-4 text-left"
            onClick={() => onStart(group.key)}
          >
            <div className="text-3xl font-black">{group.key}</div>
            <div className="muted mt-2 text-sm">{group.hint}</div>
            <div className="mt-3 text-sm font-bold text-teal-300">一键开始</div>
          </button>
        ))}
      </section>

      <button className="card mb-4 w-full p-4 text-left" onClick={onStartCardio}>
        <div className="text-3xl font-black">有氧</div>
        <div className="muted mt-2 text-sm">跑步机 / 坡度快走 / 单车：记时长、坡度、配速</div>
        <div className="mt-3 text-sm font-bold text-teal-300">开始有氧</div>
      </button>

      <button className="btn mb-3 w-full py-3 text-base" onClick={onEditTemplates}>
        查看 / 编辑训练计划模板
      </button>

      <button className="btn btn-primary mb-4 w-full py-3 text-base" onClick={onImport}>
        一键导入 JSON 历史
      </button>

      {last ? (
        <section className="card p-4">
          <div className="muted text-sm">最近一次训练</div>
          <div className="mt-1 flex items-center justify-between gap-3">
            <div>
              <div className="text-lg font-bold">
                {last.muscleGroup} · {formatDisplayDate(last.date)} 周{weekdayLabel(last.date)}
              </div>
              <div className="muted text-sm">
                {isCardioWorkout(last)
                  ? `${CARDIO_ACTIVITY_LABELS[last.cardio?.activity ?? 'other']} · ${cardioSummaryLine(last.cardio) || `${last.durationMinutes} 分钟`}`
                  : `容量 ${formatVolume(workoutVolume(last))}`}
              </div>
            </div>
            {lastBadge ? <Badge badge={lastBadge} /> : null}
          </div>
        </section>
      ) : (
        <section className="card p-4">
          <div className="font-bold">还没有训练记录</div>
          <p className="muted mt-1 text-sm">从上方选择胸 / 背 / 肩 / 腿开始，或导入你自己的 JSON 历史。</p>
        </section>
      )}
    </div>
  )
}
