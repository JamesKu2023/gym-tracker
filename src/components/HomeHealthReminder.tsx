import { useState } from 'react'
import type { HealthLog } from '../types'
import { buildDailyTriadGuidance } from '../lib/recoveryAssess'

interface HomeHealthReminderProps {
  date: string
  healthLogs: HealthLog[]
}

export function HomeHealthReminder({ date, healthLogs }: HomeHealthReminderProps) {
  const [open, setOpen] = useState(false)
  const guidance = buildDailyTriadGuidance(healthLogs, date)
  const badgeClass =
    guidance.level === 'full' ? 'good' : guidance.level === 'steady' ? 'mild' : guidance.level === 'tight' ? 'low' : 'empty'

  return (
    <section className="card mb-4 p-4">
      <button className="flex w-full items-start justify-between gap-2 text-left" onClick={() => setOpen((value) => !value)}>
        <span className="min-w-0 flex-1">
          <span className="block font-bold">今日健康提醒</span>
          <span className={`recovery-badge mt-2 inline-flex max-w-full whitespace-normal ${badgeClass}`}>
            {guidance.badge}
          </span>
          <span className="mt-2 block text-sm">{guidance.workout}</span>
        </span>
        <span className="muted shrink-0 whitespace-nowrap text-sm">{open ? '收起' : '展开'}</span>
      </button>
      {open ? (
        <div className="mt-3 space-y-2">
          <p className="text-sm">
            <span className="font-bold text-teal-300">饮食：</span>
            {guidance.diet}
          </p>
          <p className="text-sm">
            <span className="font-bold text-teal-300">睡眠：</span>
            {guidance.sleep}
          </p>
        </div>
      ) : null}
    </section>
  )
}
