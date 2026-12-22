import { useEffect, useRef, useState } from 'react'
import type { DayKind, HealthLog } from '../types'
import {
  HealthImportError,
  buildRecoveryGuidance,
  emptyHealthLog,
  findHealthLog,
  parseHealthImportJson,
  upsertHealthLog,
} from '../lib/health'
import { BodyTrendChart } from './Chart'

interface RecoveryCardProps {
  date: string
  dayKind: DayKind
  healthLogs: HealthLog[]
  onChange: (logs: HealthLog[]) => void
  onToast: (message: string) => void
}

function formFromLog(date: string, log: HealthLog | undefined) {
  const source = log ?? emptyHealthLog(date)
  return {
    sleepHours: source.sleepHours === null ? '' : String(source.sleepHours),
    restingHr: source.restingHr === null ? '' : String(source.restingHr),
    hrv: source.hrv === null ? '' : String(source.hrv),
    steps: source.steps === null ? '' : String(source.steps),
    activeKcal: source.activeKcal === null ? '' : String(source.activeKcal),
    mindfulMinutes: source.mindfulMinutes === null ? '' : String(source.mindfulMinutes),
    energy: source.energy === null ? '' : String(source.energy),
  }
}

function parseOptional(value: string): number | null {
  if (!value.trim()) return null
  const n = Number(value)
  return Number.isFinite(n) ? n : null
}

export function RecoveryCard({ date, dayKind, healthLogs, onChange, onToast }: RecoveryCardProps) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [importOpen, setImportOpen] = useState(false)
  const [paste, setPaste] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [form, setForm] = useState(() => formFromLog(date, findHealthLog(healthLogs, date)))
  const guidance = buildRecoveryGuidance(healthLogs, date, dayKind)
  const todayLog = findHealthLog(healthLogs, date)

  useEffect(() => {
    setForm(formFromLog(date, findHealthLog(healthLogs, date)))
  }, [date, healthLogs])

  const importText = (text: string) => {
    try {
      const incoming = parseHealthImportJson(text)
      onChange(
        incoming.reduce((logs, log) => upsertHealthLog(logs, log), healthLogs),
      )
      setImportOpen(false)
      setPaste('')
      onToast(`已导入 ${incoming.length} 条健康快照`)
    } catch (error) {
      onToast(error instanceof HealthImportError ? error.message : '健康快照导入失败')
    }
  }

  const saveForm = () => {
    const next: HealthLog = {
      date,
      sleepHours: parseOptional(form.sleepHours),
      restingHr: parseOptional(form.restingHr),
      hrv: parseOptional(form.hrv),
      steps: parseOptional(form.steps),
      activeKcal: parseOptional(form.activeKcal),
      mindfulMinutes: parseOptional(form.mindfulMinutes),
      energy: parseOptional(form.energy),
    }
    if (
      next.sleepHours === null &&
      next.restingHr === null &&
      next.hrv === null &&
      next.steps === null &&
      next.activeKcal === null &&
      next.mindfulMinutes === null &&
      next.energy === null
    ) {
      onToast('请至少填写一项恢复指标')
      return
    }
    if (next.energy !== null && (next.energy < 1 || next.energy > 5)) {
      onToast('精力体感请填写 1 到 5')
      return
    }
    onChange(upsertHealthLog(healthLogs, next))
    setFormOpen(false)
    onToast('恢复记录已保存')
  }

  return (
    <section className="card mb-3 p-4">
      <div className="mb-2 flex items-start justify-between gap-2">
        <div>
          <div className="font-bold">恢复状态与今日建议</div>
          <div className="muted text-xs">睡眠 · 心率 · 呼吸 · 活动，按近 7 日趋势给建议</div>
        </div>
        <span className={`recovery-badge ${guidance.status ?? 'empty'}`}>{guidance.statusLabel}</span>
      </div>

      <p className="muted mb-3 text-xs">{guidance.note}</p>

      <div className="mb-3 grid grid-cols-2 gap-2">
        <div className="rounded-2xl bg-black/20 p-3">
          <div className="muted text-xs">7 日均睡眠</div>
          <div className="text-lg font-black">
            {guidance.averages.sleepHours === null ? '—' : `${guidance.averages.sleepHours} h`}
          </div>
        </div>
        <div className="rounded-2xl bg-black/20 p-3">
          <div className="muted text-xs">7 日均静息心率</div>
          <div className="text-lg font-black">
            {guidance.averages.restingHr === null ? '—' : `${guidance.averages.restingHr} bpm`}
          </div>
        </div>
      </div>

      <div className="mb-3 grid grid-cols-2 gap-2">
        <div>
          <div className="muted mb-1 text-xs">睡眠时长</div>
          <BodyTrendChart compact points={guidance.sleepPoints} unit="h" emptyText="暂无睡眠趋势" />
        </div>
        <div>
          <div className="muted mb-1 text-xs">静息心率</div>
          <BodyTrendChart compact points={guidance.hrPoints} unit="" emptyText="暂无心率趋势" />
        </div>
      </div>

      <div className="space-y-2">
        <div className="rounded-2xl bg-black/20 p-3">
          <div className="text-xs font-bold text-teal-300">训练建议</div>
          <p className="mt-1 text-sm">{guidance.training}</p>
        </div>
        <div className="rounded-2xl bg-black/20 p-3">
          <div className="text-xs font-bold text-teal-300">饮食建议</div>
          <p className="mt-1 text-sm">{guidance.diet}</p>
        </div>
        <div className="rounded-2xl bg-black/20 p-3">
          <div className="text-xs font-bold text-teal-300">作息与减压</div>
          <p className="mt-1 text-sm">{guidance.evening}</p>
        </div>
      </div>

      {todayLog ? (
        <p className="muted mt-3 text-xs">
          当日记录：
          {todayLog.sleepHours !== null ? ` 睡眠 ${todayLog.sleepHours}h` : ''}
          {todayLog.restingHr !== null ? ` · 静息 ${todayLog.restingHr}` : ''}
          {todayLog.hrv !== null ? ` · HRV ${todayLog.hrv}` : ''}
          {todayLog.steps !== null ? ` · ${todayLog.steps} 步` : ''}
          {todayLog.mindfulMinutes !== null ? ` · 呼吸 ${todayLog.mindfulMinutes} 分钟` : ''}
        </p>
      ) : (
        <p className="muted mt-3 text-xs">这一天还没有恢复记录。</p>
      )}

      <div className="mt-3 grid gap-2">
        <button className="btn btn-primary" onClick={() => setImportOpen(true)}>
          一键导入苹果健康快照
        </button>
        <button className="btn" onClick={() => setFormOpen((open) => !open)}>
          {formOpen ? '收起快记' : '10 秒快记 / 编辑'}
        </button>
      </div>

      {formOpen ? (
        <div className="mt-3 grid gap-2">
          <div className="grid grid-cols-2 gap-2">
            <label className="text-xs muted">
              睡眠时长（小时）
              <input
                type="number"
                inputMode="decimal"
                step="0.1"
                value={form.sleepHours}
                onChange={(event) => setForm((current) => ({ ...current, sleepHours: event.target.value }))}
              />
            </label>
            <label className="text-xs muted">
              静息心率
              <input
                type="number"
                inputMode="numeric"
                value={form.restingHr}
                onChange={(event) => setForm((current) => ({ ...current, restingHr: event.target.value }))}
              />
            </label>
            <label className="text-xs muted">
              HRV（可选）
              <input
                type="number"
                inputMode="numeric"
                value={form.hrv}
                onChange={(event) => setForm((current) => ({ ...current, hrv: event.target.value }))}
              />
            </label>
            <label className="text-xs muted">
              步数（可选）
              <input
                type="number"
                inputMode="numeric"
                value={form.steps}
                onChange={(event) => setForm((current) => ({ ...current, steps: event.target.value }))}
              />
            </label>
            <label className="text-xs muted">
              活动消耗 kcal（可选）
              <input
                type="number"
                inputMode="numeric"
                value={form.activeKcal}
                onChange={(event) => setForm((current) => ({ ...current, activeKcal: event.target.value }))}
              />
            </label>
            <label className="text-xs muted">
              呼吸/冥想分钟（可选）
              <input
                type="number"
                inputMode="numeric"
                value={form.mindfulMinutes}
                onChange={(event) => setForm((current) => ({ ...current, mindfulMinutes: event.target.value }))}
              />
            </label>
          </div>
          <label className="text-xs muted">
            主观精力体感 1–5（可选）
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={5}
              value={form.energy}
              onChange={(event) => setForm((current) => ({ ...current, energy: event.target.value }))}
            />
          </label>
          <button className="btn btn-primary" onClick={saveForm}>
            保存当日恢复记录
          </button>
        </div>
      ) : null}

      {importOpen ? (
        <div className="modal-backdrop" onClick={() => setImportOpen(false)}>
          <div className="modal" onClick={(event) => event.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-bold">导入苹果健康快照</h2>
              <button className="btn btn-ghost" onClick={() => setImportOpen(false)}>
                关闭
              </button>
            </div>
            <p className="muted mb-3 text-sm">
              支持 healthLogs 对象、记录数组，或含 healthLogs 的完整备份。按日期合并，不会改动训练记录或饮食打卡。
            </p>
            <input
              ref={fileRef}
              className="sr-only"
              type="file"
              accept="application/json,.json"
              onChange={async (event) => {
                const file = event.target.files?.[0]
                if (!file) return
                try {
                  importText(await file.text())
                } catch {
                  onToast('无法读取该文件')
                }
              }}
            />
            <button className="btn btn-primary mb-3 w-full" onClick={() => fileRef.current?.click()}>
              选择 .json 文件
            </button>
            <label className="muted mb-1 block text-sm">或粘贴 JSON</label>
            <textarea
              rows={7}
              value={paste}
              onChange={(event) => setPaste(event.target.value)}
              placeholder='{"healthLogs":[{"date":"YYYY-MM-DD","sleepHours":7.2,"restingHr":55}]}'
            />
            <button
              className="btn btn-primary mt-3 w-full"
              onClick={() => {
                if (!paste.trim()) {
                  onToast('请先粘贴 JSON')
                  return
                }
                importText(paste)
              }}
            >
              导入粘贴内容
            </button>
          </div>
        </div>
      ) : null}
    </section>
  )
}
