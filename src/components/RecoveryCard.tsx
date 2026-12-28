import { useEffect, useRef, useState } from 'react'
import type { DayKind, HealthLog } from '../types'
import {
  HealthImportError,
  buildRecoveryGuidance,
  emptyHealthLog,
  findHealthLog,
  formatHealthMetric,
  formatHealthValue,
  normalizeHealthLog,
  normalizeSpo2,
  parseHealthImportJson,
  upsertHealthLog,
  type HealthMetricKey,
} from '../lib/health'
import { BodyTrendChart } from './Chart'
import { DailyGuidanceCard } from './DailyGuidanceCard'
import { ShortcutsGuide } from './ShortcutsGuide'

interface RecoveryCardProps {
  date: string
  dayKind: DayKind
  healthLogs: HealthLog[]
  onChange: (logs: HealthLog[]) => void
  onToast: (message: string) => void
}

function formValue(key: HealthMetricKey, value: number | null | undefined): string {
  return formatHealthValue(key, value ?? null)
}

function formFromLog(date: string, log: HealthLog | undefined) {
  const source = log ?? emptyHealthLog(date)
  return {
    sleepHours: formValue('sleepHours', source.sleepHours),
    deepSleepMinutes: formValue('deepSleepMinutes', source.deepSleepMinutes),
    remSleepMinutes: formValue('remSleepMinutes', source.remSleepMinutes),
    awakeMinutes: formValue('awakeMinutes', source.awakeMinutes),
    restingHr: formValue('restingHr', source.restingHr),
    hrv: formValue('hrv', source.hrv),
    respiratoryRate: formValue('respiratoryRate', source.respiratoryRate),
    spo2: formValue('spo2', source.spo2),
    steps: formValue('steps', source.steps),
    activeKcal: formValue('activeKcal', source.activeKcal),
    exerciseMinutes: formValue('exerciseMinutes', source.exerciseMinutes),
    mindfulMinutes: formValue('mindfulMinutes', source.mindfulMinutes),
    energy: formValue('energy', source.energy),
    morningWeightKg: formValue('morningWeightKg', source.morningWeightKg),
    vo2Max: formValue('vo2Max', source.vo2Max),
  }
}

function chartFormat(key: HealthMetricKey) {
  return (value: number) => formatHealthValue(key, value)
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
    const next = normalizeHealthLog({
      date,
      sleepHours: parseOptional(form.sleepHours),
      deepSleepMinutes: parseOptional(form.deepSleepMinutes),
      remSleepMinutes: parseOptional(form.remSleepMinutes),
      awakeMinutes: parseOptional(form.awakeMinutes),
      restingHr: parseOptional(form.restingHr),
      hrv: parseOptional(form.hrv),
      respiratoryRate: parseOptional(form.respiratoryRate),
      spo2: normalizeSpo2(parseOptional(form.spo2)),
      steps: parseOptional(form.steps),
      activeKcal: parseOptional(form.activeKcal),
      exerciseMinutes: parseOptional(form.exerciseMinutes),
      mindfulMinutes: parseOptional(form.mindfulMinutes),
      energy: parseOptional(form.energy),
      morningWeightKg: parseOptional(form.morningWeightKg),
      vo2Max: parseOptional(form.vo2Max),
    })
    if (
      next.sleepHours === null &&
      next.deepSleepMinutes === null &&
      next.remSleepMinutes === null &&
      next.awakeMinutes === null &&
      next.restingHr === null &&
      next.hrv === null &&
      next.respiratoryRate === null &&
      next.spo2 === null &&
      next.steps === null &&
      next.activeKcal === null &&
      next.exerciseMinutes === null &&
      next.mindfulMinutes === null &&
      next.energy === null &&
      next.morningWeightKg === null &&
      next.vo2Max === null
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
    <>
    <DailyGuidanceCard date={date} healthLogs={healthLogs} />
    <section className="card mb-3 p-4">
      <div className="mb-2 flex items-start justify-between gap-2">
        <div>
          <div className="font-bold">健康与恢复面板</div>
          <div className="muted text-xs">13 项核心指标按近 7 日趋势给建议，未同步的格子显示 --</div>
        </div>
        <span className={`recovery-badge ${guidance.status ?? 'empty'}`}>{guidance.statusLabel}</span>
      </div>

      <p className="muted mb-3 text-xs">{guidance.note}</p>
      <p className="muted mb-3 text-xs">
        iOS 网页版受系统限制，无法直接读取 Apple HealthKit。可用下方快捷指令打开同步链接，或导入同步快照 JSON。合并时不会改动已有训练记录。
      </p>

      <div className="mb-3 grid grid-cols-2 gap-2">
        <div className="rounded-2xl bg-black/20 p-3">
          <div className="muted text-xs">7 日均睡眠</div>
          <div className="text-lg font-black">
            {guidance.averages.sleepHours === null ? '—' : `${formatHealthMetric('sleepHours', guidance.averages.sleepHours)} h`}
          </div>
        </div>
        <div className="rounded-2xl bg-black/20 p-3">
          <div className="muted text-xs">7 日均静息心率</div>
          <div className="text-lg font-black">
            {guidance.averages.restingHr === null ? '—' : `${formatHealthMetric('restingHr', guidance.averages.restingHr)} bpm`}
          </div>
        </div>
        <div className="rounded-2xl bg-black/20 p-3">
          <div className="muted text-xs">7 日均 HRV</div>
          <div className="text-lg font-black">
            {guidance.averages.hrv === null ? '—' : `${formatHealthMetric('hrv', guidance.averages.hrv)}`}
          </div>
        </div>
        <div className="rounded-2xl bg-black/20 p-3">
          <div className="muted text-xs">7 日均呼吸频率</div>
          <div className="text-lg font-black">
            {guidance.averages.respiratoryRate === null ? '—' : `${formatHealthMetric('respiratoryRate', guidance.averages.respiratoryRate)} 次/分`}
          </div>
        </div>
        <div className="rounded-2xl bg-black/20 p-3">
          <div className="muted text-xs">7 日均步数</div>
          <div className="text-lg font-black">
            {guidance.averages.steps === null ? '—' : `${formatHealthMetric('steps', guidance.averages.steps)}`}
          </div>
        </div>
        <div className="rounded-2xl bg-black/20 p-3">
          <div className="muted text-xs">7 日均晨重</div>
          <div className="text-lg font-black">
            {guidance.averages.morningWeightKg === null ? '—' : `${formatHealthMetric('morningWeightKg', guidance.averages.morningWeightKg)} kg`}
          </div>
        </div>
        <div className="rounded-2xl bg-black/20 p-3">
          <div className="muted text-xs">7 日均最大摄氧量</div>
          <div className="text-lg font-black">
            {guidance.averages.vo2Max === null ? '—' : `${formatHealthMetric('vo2Max', guidance.averages.vo2Max)}`}
          </div>
        </div>
      </div>

      <div className="mb-3 grid grid-cols-2 gap-2">
        <div>
          <div className="muted mb-1 text-xs">睡眠时长</div>
          <BodyTrendChart compact points={guidance.sleepPoints} unit="h" emptyText="暂无睡眠趋势" formatValue={chartFormat('sleepHours')} />
        </div>
        <div>
          <div className="muted mb-1 text-xs">静息心率</div>
          <BodyTrendChart compact points={guidance.hrPoints} unit="" emptyText="暂无心率趋势" formatValue={chartFormat('restingHr')} />
        </div>
        <div>
          <div className="muted mb-1 text-xs">HRV</div>
          <BodyTrendChart compact points={guidance.hrvPoints} unit="" emptyText="暂无 HRV 趋势" formatValue={chartFormat('hrv')} />
        </div>
        <div>
          <div className="muted mb-1 text-xs">呼吸频率</div>
          <BodyTrendChart compact points={guidance.respPoints} unit="" emptyText="暂无呼吸频率趋势" formatValue={chartFormat('respiratoryRate')} />
        </div>
        <div>
          <div className="muted mb-1 text-xs">步数</div>
          <BodyTrendChart compact points={guidance.stepsPoints} unit="" emptyText="暂无步数趋势" formatValue={chartFormat('steps')} />
        </div>
        <div>
          <div className="muted mb-1 text-xs">晨重</div>
          <BodyTrendChart compact points={guidance.weightPoints} unit="kg" emptyText="暂无晨重趋势" formatValue={chartFormat('morningWeightKg')} />
        </div>
        <div>
          <div className="muted mb-1 text-xs">最大摄氧量</div>
          <BodyTrendChart compact points={guidance.vo2Points} unit="" emptyText="暂无摄氧量趋势" formatValue={chartFormat('vo2Max')} />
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
          {todayLog.sleepHours !== null ? ` 睡眠 ${formatHealthValue('sleepHours', todayLog.sleepHours)}h` : ''}
          {todayLog.deepSleepMinutes !== null ? ` · 深睡 ${formatHealthValue('deepSleepMinutes', todayLog.deepSleepMinutes)} 分钟` : ''}
          {todayLog.restingHr !== null ? ` · 静息 ${formatHealthValue('restingHr', todayLog.restingHr)}` : ''}
          {todayLog.hrv !== null ? ` · HRV ${formatHealthValue('hrv', todayLog.hrv)}` : ''}
          {todayLog.respiratoryRate !== null ? ` · 呼吸 ${formatHealthValue('respiratoryRate', todayLog.respiratoryRate)} 次/分` : ''}
          {todayLog.steps !== null ? ` · ${formatHealthValue('steps', todayLog.steps)} 步` : ''}
          {todayLog.mindfulMinutes !== null ? ` · 呼吸 ${formatHealthValue('mindfulMinutes', todayLog.mindfulMinutes)} 分钟` : ''}
          {todayLog.morningWeightKg !== null ? ` · 晨重 ${formatHealthValue('morningWeightKg', todayLog.morningWeightKg)} kg` : ''}
          {todayLog.vo2Max !== null ? ` · VO2 ${formatHealthValue('vo2Max', todayLog.vo2Max)}` : ''}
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

      <ShortcutsGuide onToast={onToast} />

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
              深睡分钟（可选）
              <input
                type="number"
                inputMode="numeric"
                value={form.deepSleepMinutes}
                onChange={(event) => setForm((current) => ({ ...current, deepSleepMinutes: event.target.value }))}
              />
            </label>
            <label className="text-xs muted">
              REM 分钟（可选）
              <input
                type="number"
                inputMode="numeric"
                value={form.remSleepMinutes}
                onChange={(event) => setForm((current) => ({ ...current, remSleepMinutes: event.target.value }))}
              />
            </label>
            <label className="text-xs muted">
              夜间清醒分钟（可选）
              <input
                type="number"
                inputMode="numeric"
                value={form.awakeMinutes}
                onChange={(event) => setForm((current) => ({ ...current, awakeMinutes: event.target.value }))}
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
              呼吸频率 次/分（可选）
              <input
                type="number"
                inputMode="decimal"
                step="0.1"
                value={form.respiratoryRate}
                onChange={(event) => setForm((current) => ({ ...current, respiratoryRate: event.target.value }))}
              />
            </label>
            <label className="text-xs muted">
              血氧 %（可选，0.98 会转成 98）
              <input
                type="number"
                inputMode="decimal"
                step="0.1"
                value={form.spo2}
                onChange={(event) => setForm((current) => ({ ...current, spo2: event.target.value }))}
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
              锻炼分钟（可选）
              <input
                type="number"
                inputMode="numeric"
                value={form.exerciseMinutes}
                onChange={(event) => setForm((current) => ({ ...current, exerciseMinutes: event.target.value }))}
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
            <label className="text-xs muted">
              晨重 kg（可选）
              <input
                type="number"
                inputMode="decimal"
                step="0.1"
                value={form.morningWeightKg}
                onChange={(event) => setForm((current) => ({ ...current, morningWeightKg: event.target.value }))}
              />
            </label>
            <label className="text-xs muted">
              最大摄氧量（可选）
              <input
                type="number"
                inputMode="decimal"
                step="0.1"
                value={form.vo2Max}
                onChange={(event) => setForm((current) => ({ ...current, vo2Max: event.target.value }))}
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
              支持 healthLogs 对象、记录数组，或含 healthLogs 的完整备份。按日期无损合并，不会覆盖已有训练记录或饮食打卡。iOS 网页版无法直接读取 HealthKit，请导入同步快照 JSON。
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
    </>
  )
}
