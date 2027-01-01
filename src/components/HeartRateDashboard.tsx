import { useState } from 'react'
import type { HrBaseline } from '../lib/heartRate'
import { heartRateStages } from '../lib/heartRate'

interface HeartRateDashboardProps {
  baseline: HrBaseline
  defaultOpen?: boolean
}

export function HeartRateDashboard({ baseline, defaultOpen = false }: HeartRateDashboardProps) {
  const [open, setOpen] = useState(defaultOpen)
  const stages = heartRateStages(baseline)

  return (
    <section className="card mb-3 p-4">
      <button className="flex w-full items-center justify-between gap-2" onClick={() => setOpen((current) => !current)}>
        <span>
          <span className="block font-bold">心率控制仪表盘</span>
          <span className="muted mt-0.5 block text-xs">
            静息 {baseline.restingHr} · 最大 {baseline.maxHr} bpm
          </span>
        </span>
        <span className="muted text-sm">{open ? '收起' : '展开'}</span>
      </button>
      {open ? (
        <div className="mt-3 space-y-2">
          {stages.map((stage, index) => (
            <div key={stage.id} className="hr-stage">
              <div className="flex items-start justify-between gap-2">
                <div className="font-bold">
                  {index + 1}. {stage.title}
                </div>
                <span className="hr-badge">
                  {stage.targetLow}–{stage.targetHigh} bpm
                </span>
              </div>
              <div className="muted mt-1 text-xs">
                {stage.duration} · {stage.rpe}
              </div>
              {stage.recoverLow && stage.recoverHigh ? (
                <div className="muted mt-1 text-xs">
                  组间回落至 {stage.recoverLow}–{stage.recoverHigh} bpm 再开下组
                </div>
              ) : null}
              <div className="hr-warning mt-1 text-xs">
                ⚠️ 红线 {stage.redLine} bpm · {stage.warning}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="muted mt-2 text-xs">训练前可展开查看 4 个阶段的目标心率和红线。</p>
      )}
    </section>
  )
}
