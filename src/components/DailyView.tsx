import { useMemo, useState } from 'react'
import type {
  BodyGoals,
  BodyMeasurement,
  DailyLog,
  DailyState,
  DayKind,
  HabitItem,
  HabitScope,
  PhoneCleanupState,
  Workout,
} from '../types'
import {
  DAY_KIND_LABELS,
  PHONE_CLEANUP_STEPS,
  SCOPE_LABELS,
  applicableHabits,
  createHabit,
  createMeasurement,
  cycleScope,
  dayProgress,
  daysSinceCleanup,
  findDailyLog,
  formatDelta,
  formatGap,
  inferDayKind,
  latestMeasurement,
  loggedThisWeek,
  previousMeasurement,
  reorderHabits,
  resetCleanupRound,
  shouldNudgeCleanup,
  sortedMeasurements,
  toggleCleanupStep,
  upsertDailyLog,
  upsertMeasurement,
  waistHipRatio,
  weekConsistency,
} from '../lib/daily'
import { formatDisplayDate, shiftIsoDate, todayIsoDate, weekdayLabel } from '../lib/ids'
import { BodyTrendChart } from './Chart'

interface DailyViewProps {
  daily: DailyState
  workouts: Workout[]
  onChange: (next: DailyState) => void
  onToast: (message: string) => void
}

function parsePositive(value: string): number | null {
  const n = Number(value)
  return Number.isFinite(n) && n > 0 ? n : null
}

function emptyMeasureForm(date: string) {
  return { date, weightKg: '', waistCm: '', hipCm: '', note: '' }
}

export function DailyView({ daily, workouts, onChange, onToast }: DailyViewProps) {
  const today = todayIsoDate()
  const [date, setDate] = useState(today)
  const [editingHabits, setEditingHabits] = useState(false)
  const [habitDraft, setHabitDraft] = useState({ title: '', hint: '', scope: 'all' as HabitScope })
  const [editingHabitId, setEditingHabitId] = useState<string | null>(null)
  const [measureForm, setMeasureForm] = useState(() => emptyMeasureForm(today))
  const [editingMeasureId, setEditingMeasureId] = useState<string | null>(null)
  const [cleanupOpen, setCleanupOpen] = useState(false)
  const [shortcutHelpOpen, setShortcutHelpOpen] = useState(false)

  const log = findDailyLog(daily.dailyLogs, date)
  const kind = inferDayKind(date, daily.dailyLogs, workouts)
  const items = applicableHabits(daily.habits, kind)
  const progress = dayProgress(daily.habits, log, kind)
  const consistency = weekConsistency(daily.habits, daily.dailyLogs, workouts, today)
  const checked = new Set(log?.checkedIds ?? [])

  const persistLog = (nextKind: DayKind, checkedIds: string[]) => {
    const nextLog: DailyLog = { date, kind: nextKind, checkedIds }
    onChange({ ...daily, dailyLogs: upsertDailyLog(daily.dailyLogs, nextLog) })
  }

  const measurements = sortedMeasurements(daily.measurements)
  const latest = latestMeasurement(daily.measurements)
  const previous = latest ? previousMeasurement(daily.measurements, latest) : null
  const latestWhr = latest ? waistHipRatio(latest.waistCm, latest.hipCm) : null
  const weightPoints = measurements.map((item) => ({
    date: item.date,
    value: item.weightKg,
    label: '体重',
  }))
  const waistPoints = measurements.map((item) => ({
    date: item.date,
    value: item.waistCm,
    label: '腰围',
  }))
  const weekLogged = loggedThisWeek(daily.measurements, today)
  const cleanupDays = daysSinceCleanup(daily.phoneCleanup, today)
  const cleanupNudge = shouldNudgeCleanup(daily.phoneCleanup, today)

  const sortedHabits = useMemo(
    () => [...daily.habits].sort((a, b) => a.order - b.order || a.id.localeCompare(b.id)),
    [daily.habits],
  )

  const saveHabits = (habits: HabitItem[]) => onChange({ ...daily, habits })

  const submitHabit = () => {
    const title = habitDraft.title.trim()
    if (!title) {
      onToast('请填写清单项目名称')
      return
    }
    if (editingHabitId) {
      saveHabits(
        daily.habits.map((item) =>
          item.id === editingHabitId
            ? { ...item, title, hint: habitDraft.hint.trim(), scope: habitDraft.scope }
            : item,
        ),
      )
      setEditingHabitId(null)
    } else {
      saveHabits([...daily.habits, createHabit(title, habitDraft.hint, habitDraft.scope, daily.habits.length)])
    }
    setHabitDraft({ title: '', hint: '', scope: 'all' })
  }

  const submitMeasurement = () => {
    const weightKg = parsePositive(measureForm.weightKg)
    const waistCm = parsePositive(measureForm.waistCm)
    const hipCm = measureForm.hipCm.trim() ? parsePositive(measureForm.hipCm) : null
    if (!weightKg || !waistCm) {
      onToast('请填写体重和腰围')
      return
    }
    if (measureForm.hipCm.trim() && !hipCm) {
      onToast('臀围请填写有效数字')
      return
    }
    const next = createMeasurement({
      id: editingMeasureId ?? undefined,
      date: measureForm.date || today,
      weightKg,
      waistCm,
      hipCm,
      note: measureForm.note,
    })
    onChange({ ...daily, measurements: upsertMeasurement(daily.measurements, next) })
    setEditingMeasureId(null)
    setMeasureForm(emptyMeasureForm(today))
    onToast(editingMeasureId ? '体测已更新' : '体测已保存')
  }

  const startEditMeasurement = (item: BodyMeasurement) => {
    setEditingMeasureId(item.id)
    setMeasureForm({
      date: item.date,
      weightKg: String(item.weightKg),
      waistCm: String(item.waistCm),
      hipCm: item.hipCm === null ? '' : String(item.hipCm),
      note: item.note,
    })
  }

  const updateGoals = (goals: BodyGoals) => onChange({ ...daily, goals })

  const updateCleanup = (phoneCleanup: PhoneCleanupState) => onChange({ ...daily, phoneCleanup })

  return (
    <div className="px-4 pt-4">
      <header className="mb-4">
        <p className="muted text-sm">每日轻打卡 · 每周体测 · 数据仅存本机</p>
        <h1 className="mt-1 text-3xl font-black tracking-tight">日常</h1>
      </header>

      <section className="card mb-3 p-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <button
            className="btn"
            onClick={() => setDate((current) => shiftIsoDate(current, -1))}
            aria-label="前一天"
          >
            ‹
          </button>
          <div className="text-center">
            <div className="text-lg font-black">
              {formatDisplayDate(date)} 周{weekdayLabel(date)}
            </div>
            <div className="muted text-xs">{date === today ? '今天' : date}</div>
          </div>
          <button
            className="btn"
            disabled={date >= today}
            onClick={() => setDate((current) => (current < today ? shiftIsoDate(current, 1) : current))}
            aria-label="后一天"
          >
            ›
          </button>
        </div>
        {date !== today ? (
          <button className="btn btn-ghost mb-3 w-full" onClick={() => setDate(today)}>
            回到今天
          </button>
        ) : null}

        <div className="kind-toggle mb-3">
          {(['training', 'rest'] as DayKind[]).map((item) => (
            <button
              key={item}
              className={kind === item ? 'active' : ''}
              onClick={() => persistLog(item, log?.checkedIds ?? [])}
            >
              {DAY_KIND_LABELS[item]}
            </button>
          ))}
        </div>

        <div className="mb-2 flex items-end justify-between">
          <div>
            <div className="muted text-sm">今日完成</div>
            <div className="text-2xl font-black">
              {progress.done} / {progress.total}
            </div>
          </div>
          <div className="muted text-sm">{Math.round(progress.ratio * 100)}%</div>
        </div>
        <div className="progress-track mb-3">
          <div className="progress-fill" style={{ width: `${Math.round(progress.ratio * 100)}%` }} />
        </div>

        <div className="muted mb-2 text-xs">近 7 日完成度</div>
        <div className="week-dots">
          {consistency.map((day) => (
            <div key={day.date} className="week-dot-wrap">
              <div
                className={`week-dot ${day.ratio >= 1 && day.total > 0 ? 'done' : day.ratio > 0 ? 'partial' : ''}`}
                title={`${day.date} ${day.done}/${day.total}`}
              >
                {day.total === 0 ? '–' : `${day.done}`}
              </div>
              <div className="muted text-[10px]">{weekdayLabel(day.date)}</div>
            </div>
          ))}
        </div>
      </section>

      <section className="card mb-3 p-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <div className="font-bold">每日饮食与补剂轻打卡</div>
            <div className="muted text-xs">按{DAY_KIND_LABELS[kind]}显示对应项目，点一下即可勾选</div>
          </div>
          <button className="btn btn-ghost" onClick={() => setEditingHabits((open) => !open)}>
            {editingHabits ? '完成' : '编辑'}
          </button>
        </div>

        {items.length === 0 ? (
          <p className="muted text-sm">当前没有可打卡项目，点「编辑」添加。</p>
        ) : (
          <div className="space-y-2">
            {items.map((item) => {
              const on = checked.has(item.id)
              return (
                <button
                  key={item.id}
                  className={`habit-row ${on ? 'checked' : ''}`}
                  onClick={() => {
                    const next = new Set(checked)
                    if (on) next.delete(item.id)
                    else next.add(item.id)
                    persistLog(kind, [...next])
                  }}
                >
                  <span className={`habit-check ${on ? 'on' : ''}`}>{on ? '✓' : ''}</span>
                  <span className="text-left">
                    <span className="block font-bold">{item.title}</span>
                    {item.hint ? <span className="muted mt-0.5 block text-xs">{item.hint}</span> : null}
                  </span>
                </button>
              )
            })}
          </div>
        )}

        {editingHabits ? (
          <div className="mt-4 border-t border-white/10 pt-4">
            <div className="mb-2 font-bold">自定义清单</div>
            <p className="muted mb-3 text-xs">可改名称、适用范围，或调整顺序。停用的项目不会出现在打卡列表。</p>
            <div className="space-y-2">
              {sortedHabits.map((item, index) => (
                <div key={item.id} className="rounded-2xl bg-black/20 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="font-bold">{item.title}</div>
                      <div className="muted text-xs">
                        {SCOPE_LABELS[item.scope]}
                        {item.enabled ? '' : ' · 已停用'}
                      </div>
                    </div>
                    <div className="flex shrink-0 gap-1">
                      <button
                        className="btn shrink-0 whitespace-nowrap px-2 py-1 text-xs"
                        disabled={index === 0}
                        onClick={() => saveHabits(reorderHabits(daily.habits, item.id, -1))}
                      >
                        上移
                      </button>
                      <button
                        className="btn shrink-0 whitespace-nowrap px-2 py-1 text-xs"
                        disabled={index === sortedHabits.length - 1}
                        onClick={() => saveHabits(reorderHabits(daily.habits, item.id, 1))}
                      >
                        下移
                      </button>
                    </div>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button
                      className="btn px-2 py-1 text-xs"
                      onClick={() =>
                        saveHabits(
                          daily.habits.map((habit) =>
                            habit.id === item.id ? { ...habit, scope: cycleScope(habit.scope) } : habit,
                          ),
                        )
                      }
                    >
                      范围：{SCOPE_LABELS[item.scope]}
                    </button>
                    <button
                      className="btn px-2 py-1 text-xs"
                      onClick={() =>
                        saveHabits(
                          daily.habits.map((habit) =>
                            habit.id === item.id ? { ...habit, enabled: !habit.enabled } : habit,
                          ),
                        )
                      }
                    >
                      {item.enabled ? '停用' : '启用'}
                    </button>
                    <button
                      className="btn px-2 py-1 text-xs"
                      onClick={() => {
                        setEditingHabitId(item.id)
                        setHabitDraft({ title: item.title, hint: item.hint, scope: item.scope })
                      }}
                    >
                      修改
                    </button>
                    <button
                      className="btn btn-danger px-2 py-1 text-xs"
                      onClick={() => {
                        if (window.confirm('删除这个清单项目？')) {
                          saveHabits(daily.habits.filter((habit) => habit.id !== item.id))
                        }
                      }}
                    >
                      删除
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-3 grid gap-2">
              <input
                type="text"
                placeholder={editingHabitId ? '修改项目名称' : '新增项目名称'}
                value={habitDraft.title}
                onChange={(event) => setHabitDraft((current) => ({ ...current, title: event.target.value }))}
              />
              <input
                type="text"
                placeholder="可选说明"
                value={habitDraft.hint}
                onChange={(event) => setHabitDraft((current) => ({ ...current, hint: event.target.value }))}
              />
              <select
                value={habitDraft.scope}
                onChange={(event) =>
                  setHabitDraft((current) => ({ ...current, scope: event.target.value as HabitScope }))
                }
              >
                <option value="all">每天</option>
                <option value="training">仅训练日</option>
                <option value="rest">仅休息日</option>
              </select>
              <button className="btn btn-primary" onClick={submitHabit}>
                {editingHabitId ? '保存修改' : '添加项目'}
              </button>
            </div>
          </div>
        ) : null}
      </section>

      <section className="card mb-3 p-4">
        <div className="font-bold">每周体测 · 每周 1 次</div>
        <p className="muted mt-1 text-xs">建议每周固定一天早晨空腹记录，不必每天填写。</p>
        {weekLogged ? (
          <p className="mt-2 text-xs text-teal-300">本周已有体测记录，如需更正可编辑下方历史。</p>
        ) : (
          <p className="muted mt-2 text-xs">本周尚未记录。准备好后再填即可。</p>
        )}

        {latest ? (
          <div className="mt-3 grid grid-cols-2 gap-2">
            <div className="rounded-2xl bg-black/20 p-3">
              <div className="muted text-xs">最近体重</div>
              <div className="text-xl font-black">{latest.weightKg} kg</div>
              <div className="muted text-xs">{formatDelta(latest.weightKg, previous?.weightKg ?? null, 'kg')}</div>
              {formatGap(latest.weightKg, daily.goals.targetWeightKg, 'kg') ? (
                <div className="mt-1 text-xs text-teal-300">
                  {formatGap(latest.weightKg, daily.goals.targetWeightKg, 'kg')}
                </div>
              ) : null}
            </div>
            <div className="rounded-2xl bg-black/20 p-3">
              <div className="muted text-xs">最近腰围</div>
              <div className="text-xl font-black">{latest.waistCm} cm</div>
              <div className="muted text-xs">{formatDelta(latest.waistCm, previous?.waistCm ?? null, 'cm')}</div>
              {formatGap(latest.waistCm, daily.goals.targetWaistCm, 'cm') ? (
                <div className="mt-1 text-xs text-teal-300">
                  {formatGap(latest.waistCm, daily.goals.targetWaistCm, 'cm')}
                </div>
              ) : null}
            </div>
            {latestWhr !== null ? (
              <div className="col-span-2 rounded-2xl bg-black/20 p-3">
                <div className="muted text-xs">腰臀比 WHR</div>
                <div className="text-lg font-black">{latestWhr}</div>
              </div>
            ) : null}
          </div>
        ) : null}

        <div className="mt-3 space-y-3">
          <div>
            <div className="muted mb-1 text-xs">体重趋势 kg</div>
            <BodyTrendChart
              points={weightPoints}
              unit="kg"
              emptyText="暂无体测数据，保存一次后会显示在这里"
            />
          </div>
          <div>
            <div className="muted mb-1 text-xs">腰围趋势 cm</div>
            <BodyTrendChart
              points={waistPoints}
              unit="cm"
              emptyText="暂无体测数据，保存一次后会显示在这里"
            />
          </div>
        </div>

        <div className="mt-3 grid gap-2">
          <label className="muted text-xs">日期</label>
          <input
            type="date"
            value={measureForm.date}
            max={today}
            onChange={(event) => setMeasureForm((current) => ({ ...current, date: event.target.value }))}
          />
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="muted text-xs">体重 kg</label>
              <input
                type="number"
                inputMode="decimal"
                step="0.1"
                value={measureForm.weightKg}
                onChange={(event) => setMeasureForm((current) => ({ ...current, weightKg: event.target.value }))}
              />
            </div>
            <div>
              <label className="muted text-xs">腰围 cm</label>
              <input
                type="number"
                inputMode="decimal"
                step="0.1"
                value={measureForm.waistCm}
                onChange={(event) => setMeasureForm((current) => ({ ...current, waistCm: event.target.value }))}
              />
            </div>
          </div>
          <div>
            <label className="muted text-xs">臀围 cm（可选，填写后自动计算腰臀比）</label>
            <input
              type="number"
              inputMode="decimal"
              step="0.1"
              value={measureForm.hipCm}
              onChange={(event) => setMeasureForm((current) => ({ ...current, hipCm: event.target.value }))}
            />
          </div>
          {parsePositive(measureForm.waistCm) && parsePositive(measureForm.hipCm) ? (
            <div className="muted text-xs">
              腰臀比 {waistHipRatio(parsePositive(measureForm.waistCm)!, parsePositive(measureForm.hipCm))}
            </div>
          ) : null}
          <div>
            <label className="muted text-xs">备注（可选）</label>
            <input
              type="text"
              value={measureForm.note}
              onChange={(event) => setMeasureForm((current) => ({ ...current, note: event.target.value }))}
              placeholder="例如：晨起空腹"
            />
          </div>
          <button className="btn btn-primary" onClick={submitMeasurement}>
            {editingMeasureId ? '保存体测修改' : '保存本周体测'}
          </button>
          {editingMeasureId ? (
            <button
              className="btn btn-ghost"
              onClick={() => {
                setEditingMeasureId(null)
                setMeasureForm(emptyMeasureForm(today))
              }}
            >
              取消编辑
            </button>
          ) : null}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2">
          <div>
            <label className="muted text-xs">目标体重 kg（可选）</label>
            <input
              type="number"
              inputMode="decimal"
              step="0.1"
              value={daily.goals.targetWeightKg ?? ''}
              placeholder="未设置"
              onChange={(event) =>
                updateGoals({
                  ...daily.goals,
                  targetWeightKg: event.target.value.trim() ? parsePositive(event.target.value) : null,
                })
              }
            />
          </div>
          <div>
            <label className="muted text-xs">目标腰围 cm（可选）</label>
            <input
              type="number"
              inputMode="decimal"
              step="0.1"
              value={daily.goals.targetWaistCm ?? ''}
              placeholder="未设置"
              onChange={(event) =>
                updateGoals({
                  ...daily.goals,
                  targetWaistCm: event.target.value.trim() ? parsePositive(event.target.value) : null,
                })
              }
            />
          </div>
        </div>

        {measurements.length > 0 ? (
          <div className="mt-4 space-y-2">
            <div className="font-bold">体测记录</div>
            {[...measurements].reverse().map((item) => {
              const ratio = waistHipRatio(item.waistCm, item.hipCm)
              return (
                <div key={item.id} className="rounded-2xl bg-black/20 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-bold">
                        {formatDisplayDate(item.date)} · {item.weightKg} kg · 腰 {item.waistCm} cm
                      </div>
                      <div className="muted text-xs">
                        {item.hipCm ? `臀 ${item.hipCm} cm` : '未填臀围'}
                        {ratio !== null ? ` · WHR ${ratio}` : ''}
                        {item.note ? ` · ${item.note}` : ''}
                      </div>
                    </div>
                  </div>
                  <div className="mt-2 flex gap-2">
                    <button className="btn flex-1 py-2 text-sm" onClick={() => startEditMeasurement(item)}>
                      编辑
                    </button>
                    <button
                      className="btn btn-danger py-2 text-sm"
                      onClick={() => {
                        if (window.confirm('删除这条体测记录？')) {
                          onChange({
                            ...daily,
                            measurements: daily.measurements.filter((entry) => entry.id !== item.id),
                          })
                          if (editingMeasureId === item.id) {
                            setEditingMeasureId(null)
                            setMeasureForm(emptyMeasureForm(today))
                          }
                        }
                      }}
                    >
                      删除
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        ) : null}
      </section>

      <section className="card mb-3 p-4">
        <button className="flex w-full items-center justify-between text-left" onClick={() => setCleanupOpen((open) => !open)}>
          <div>
            <div className="font-bold">每月手机减负清单</div>
            <div className="muted text-xs">
              {cleanupDays === null ? '尚未完成过一轮' : `距上次完成 ${cleanupDays} 天`}
              {cleanupNudge ? ' · 可以安排一次清理' : ''}
            </div>
          </div>
          <span className="muted">{cleanupOpen ? '收起' : '展开'}</span>
        </button>

        {cleanupOpen ? (
          <div className="mt-3">
            <p className="muted mb-3 text-xs">
              这是引导清单，不会自动清理手机。请按提示在 iPhone 设置里手动完成。
            </p>
            {cleanupNudge ? (
              <p className="mb-3 rounded-2xl bg-amber-400/10 px-3 py-2 text-xs text-amber-200">
                {cleanupDays === null
                  ? '还没有完成记录。每月做一轮即可，不必每天处理。'
                  : '距离上次完成已满 30 天，可以按下面 4 步再做一轮。'}
              </p>
            ) : null}
            <div className="space-y-2">
              {PHONE_CLEANUP_STEPS.map((step, index) => {
                const on = daily.phoneCleanup.checkedSteps.includes(index)
                return (
                  <div key={step.title} className={`cleanup-row ${on ? 'checked' : ''}`}>
                    <button
                      className="cleanup-check"
                      onClick={() => updateCleanup(toggleCleanupStep(daily.phoneCleanup, index, today))}
                      aria-pressed={on}
                    >
                      <span className={`habit-check ${on ? 'on' : ''}`}>{on ? '✓' : ''}</span>
                      <span className="text-left">
                        <span className="block font-bold">
                          {index + 1}. {step.title}
                        </span>
                        <span className="muted mt-0.5 block text-xs">{step.hint}</span>
                      </span>
                    </button>
                    <a className="btn cleanup-launch" href={step.actionHref}>
                      {step.actionLabel}
                    </a>
                    {step.helper ? (
                      <div className="cleanup-helper">
                        <button
                          className="cleanup-helper-toggle"
                          onClick={() => setShortcutHelpOpen((open) => !open)}
                        >
                          {shortcutHelpOpen ? '收起快捷指令说明' : '如何创建「手机减负」快捷指令'}
                        </button>
                        {shortcutHelpOpen ? <p className="muted mt-1 text-xs">{step.helper}</p> : null}
                      </div>
                    ) : null}
                  </div>
                )
              })}
            </div>
            <button
              className="btn mt-3 w-full"
              onClick={() => {
                updateCleanup(resetCleanupRound(daily.phoneCleanup))
                onToast('已开始新一轮清单')
              }}
            >
              开始新一轮
            </button>
          </div>
        ) : null}
      </section>
    </div>
  )
}
