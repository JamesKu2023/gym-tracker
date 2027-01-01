import { useEffect, useMemo, useState } from 'react'
import type {
  BodyGoals,
  BodyMeasurement,
  BowelNote,
  DailyLog,
  DailyState,
  DayKind,
  FoodPreset,
  MealCheckState,
  MealDayLog,
  MealPlanItem,
  MealPresets,
  MealSlot,
  SupplementCategory,
  SupplementItem,
  SupplementMealGroup,
  Workout,
} from '../types'
import {
  DAY_KIND_LABELS,
  createMeasurement,
  findDailyLog,
  formatDelta,
  formatGap,
  inferDayKind,
  latestMeasurement,
  loggedThisWeek,
  previousMeasurement,
  restoreLatestMealDefaults,
  sortedMeasurements,
  upsertDailyLog,
  upsertMeasurement,
  waistHipRatio,
  weekConsistency,
} from '../lib/daily'
import { formatDisplayDate, shiftIsoDate, todayIsoDate, weekdayLabel } from '../lib/ids'
import {
  addBowelEntry,
  addCatalogFoodToMeal,
  addWaterMl,
  checklistProgress,
  downloadMealReminderIcs,
  dueMealReminders,
  defaultMealDayLog,
  ensureMealDayLog,
  findBowelLog,
  findMealDayLog,
  findScheduleLog,
  findWaterLog,
  hasChecklistActivity,
  markWaterTarget,
  mealMacros,
  nowHm,
  refreshUncheckedMeals,
  SUPPLEMENT_GROUP_LABELS,
  supplementsInGroup,
  syncFoodLogsFromMeals,
  toggleScheduleStamp,
  upsertBowelLog,
  upsertMealDayLog,
  upsertScheduleLog,
  upsertWaterLog,
} from '../lib/meals'
import { resolveHrBaseline } from '../lib/heartRate'
import {
  GOAL_LABELS,
  GOAL_MODES,
  applyGoalMode,
  buildEnergyBalance,
  buildNutritionGuidance,
  createSupplementItem,
  deficitDisplay,
  findSupplementLog,
  formatKcal,
  proteinTargetGrams,
  resolveDynamicWeight,
  upsertSupplementLog,
} from '../lib/nutrition'
import { parsePositiveDraft } from '../lib/numeric'
import { BodyTrendChart } from './Chart'
import { BodySettingsSheet } from './BodySettingsSheet'
import { FoodCatalogSheet } from './FoodCatalogSheet'
import { NumericInput } from './NumericInput'
import { HeartRateDashboard } from './HeartRateDashboard'
import { RecoveryCard } from './RecoveryCard'

interface DailyViewProps {
  daily: DailyState
  workouts: Workout[]
  onChange: (next: DailyState) => void
  onToast: (message: string) => void
}

type ExpandKey =
  | 'meal-breakfast'
  | 'meal-lunch'
  | 'meal-dinner'
  | 'water'
  | 'bowel'
  | 'sleep'
  | 'supp-breakfast'
  | 'supp-lunch'
  | 'supp-evening'
  | null

function emptyMeasureForm(date: string) {
  return { date, weightKg: '', waistCm: '', hipCm: '', note: '' }
}

function mealHint(slot: Exclude<MealSlot, 'snack'>, daily: DailyState, checkedAt: string | null): string {
  const time = daily.nutrition.mealTimes[slot]
  if (checkedAt) return `${checkedAt} 已打卡`
  if (slot === 'dinner') return `${time} · ${daily.nutrition.mealTimes.dinnerFinishBy} 前吃完，之后禁食`
  return time
}

export function DailyView({ daily, workouts, onChange, onToast }: DailyViewProps) {
  const today = todayIsoDate()
  const [date, setDate] = useState(today)
  const [clock, setClock] = useState(() => nowHm())
  const [expanded, setExpanded] = useState<ExpandKey>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [catalogOpen, setCatalogOpen] = useState(false)
  const [catalogTarget, setCatalogTarget] = useState<Exclude<MealSlot, 'snack'> | 'snack' | null>(null)
  const [replaceItemId, setReplaceItemId] = useState<string | null>(null)
  const [gramDrafts, setGramDrafts] = useState<Record<string, string>>({})
  const [measureOpen, setMeasureOpen] = useState(false)
  const [recoveryOpen, setRecoveryOpen] = useState(false)
  const [measureForm, setMeasureForm] = useState(() => emptyMeasureForm(today))
  const [editingMeasureId, setEditingMeasureId] = useState<string | null>(null)
  const [suppDraft, setSuppDraft] = useState({
    name: '',
    category: 'supplement' as SupplementCategory,
    dose: '',
    mealGroup: 'evening' as SupplementMealGroup,
  })
  const [editingSuppId, setEditingSuppId] = useState<string | null>(null)
  const [editingSupps, setEditingSupps] = useState(false)

  useEffect(() => {
    const timer = window.setInterval(() => setClock(nowHm()), 30000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    if (findMealDayLog(daily.mealDayLogs, date)) return
    const next = defaultMealDayLog(date, daily.mealPresets, inferDayKind(date, daily.dailyLogs, workouts))
    onChange({ ...daily, mealDayLogs: upsertMealDayLog(daily.mealDayLogs, next) })
  }, [date])

  const log = findDailyLog(daily.dailyLogs, date)
  const kind = inferDayKind(date, daily.dailyLogs, workouts)
  const mealLog = ensureMealDayLog(daily.mealDayLogs, date, daily.mealPresets, kind)
  const water = findWaterLog(daily.waterLogs, date)
  const bowel = findBowelLog(daily.bowelLogs, date)
  const schedule = findScheduleLog(daily.scheduleLogs, date)
  const hrBaseline = resolveHrBaseline(daily.nutrition, daily.healthLogs, date)
  const suppLog = findSupplementLog(daily.supplementLogs, date)
  const checkedSupps = new Set(suppLog?.checkedIds ?? [])
  const waterTarget = daily.nutrition.waterTargetMl
  const resolvedWeight = resolveDynamicWeight(daily.nutrition, daily.measurements, daily.healthLogs, date)
  const balance = useMemo(
    () =>
      buildEnergyBalance({
        date,
        foodLogs: daily.foodLogs,
        settings: daily.nutrition,
        measurements: daily.measurements,
        healthLogs: daily.healthLogs,
        workouts,
        energyOverrides: daily.energyOverrides,
      }),
    [date, daily.foodLogs, daily.nutrition, daily.measurements, daily.healthLogs, workouts, daily.energyOverrides],
  )
  const proteinTarget = proteinTargetGrams(daily.nutrition, resolvedWeight.kg)
  const guidance = buildNutritionGuidance({
    goalMode: daily.nutrition.goalMode,
    targetDeltaKcal: daily.nutrition.targetDeltaKcal,
    balance,
    proteinTarget,
    dayKind: kind,
  })
  const proteinRatio =
    proteinTarget && proteinTarget > 0 ? Math.min(1, balance.macros.protein / proteinTarget) : 0
  const shortGuidance =
    balance.baseKcal === null
      ? '点右上角齿轮填写身体参数后，即可核算热量缺口。'
      : guidance.advice.length > 42
        ? `${guidance.advice.slice(0, 42)}…`
        : guidance.advice
  const reminders = dueMealReminders({
    date,
    today,
    nowHm: clock,
    mealTimes: daily.nutrition.mealTimes,
    mealLog,
  })
  const progress = checklistProgress({
    mealLog,
    water,
    waterTargetMl: waterTarget,
    bowel,
    supplements: daily.supplementItems,
    checkedIds: suppLog?.checkedIds ?? [],
    kind,
    schedule,
  })
  const consistency = useMemo(() => {
    return weekConsistency(daily.habits, daily.dailyLogs, workouts, today).map((day) => {
      if (!hasChecklistActivity(daily, day.date) && !findMealDayLog(daily.mealDayLogs, day.date)) {
        return day
      }
      const dayKind = inferDayKind(day.date, daily.dailyLogs, workouts)
      const next = checklistProgress({
        mealLog: ensureMealDayLog(daily.mealDayLogs, day.date, daily.mealPresets, dayKind),
        water: findWaterLog(daily.waterLogs, day.date),
        waterTargetMl: daily.nutrition.waterTargetMl,
        bowel: findBowelLog(daily.bowelLogs, day.date),
        supplements: daily.supplementItems,
        checkedIds: findSupplementLog(daily.supplementLogs, day.date)?.checkedIds ?? [],
        kind: dayKind,
        schedule: findScheduleLog(daily.scheduleLogs, day.date),
      })
      return { ...day, ...next }
    })
  }, [daily, workouts, today])

  const persistDayKind = (nextKind: DayKind) => {
    const nextLog: DailyLog = { date, kind: nextKind, checkedIds: log?.checkedIds ?? [] }
    const refreshed = refreshUncheckedMeals(mealLog, daily.mealPresets, nextKind)
    onChange({
      ...daily,
      dailyLogs: upsertDailyLog(daily.dailyLogs, nextLog),
      mealDayLogs: upsertMealDayLog(daily.mealDayLogs, refreshed),
    })
  }

  const persistMealLog = (nextMeal: MealDayLog) => {
    onChange({
      ...daily,
      mealDayLogs: upsertMealDayLog(daily.mealDayLogs, nextMeal),
      foodLogs: syncFoodLogsFromMeals(daily.foodLogs, nextMeal),
    })
  }

  const updateMealState = (slot: Exclude<MealSlot, 'snack'>, next: MealCheckState) => {
    persistMealLog({ ...mealLog, [slot]: next })
  }

  const toggleMeal = (slot: Exclude<MealSlot, 'snack'>) => {
    const current = mealLog[slot]
    const checkedAt = current.checkedAt ? null : nowHm()
    updateMealState(slot, { ...current, checkedAt })
    onToast(checkedAt ? `${slot === 'breakfast' ? '早餐' : slot === 'lunch' ? '午餐' : '晚餐'}已打卡 ${checkedAt}` : '已取消打卡')
  }

  const setMealItems = (slot: Exclude<MealSlot, 'snack'>, items: MealPlanItem[]) => {
    updateMealState(slot, { ...mealLog[slot], items })
  }

  const saveMealAsDefault = (slot: Exclude<MealSlot, 'snack'>) => {
    const items = mealLog[slot].items.map((item) => ({ ...item }))
    const mealPresets: MealPresets = { ...daily.mealPresets }
    if (slot === 'breakfast') mealPresets.breakfast = items
    else if (slot === 'lunch') {
      if (kind === 'training') mealPresets.lunchTraining = items
      else mealPresets.lunchRest = items
    } else if (kind === 'training') mealPresets.dinnerTraining = items
    else mealPresets.dinnerRest = items
    onChange({ ...daily, mealPresets })
    onToast('已设为默认餐单')
  }

  const applyCatalogPick = (preset: FoodPreset) => {
    if (!catalogTarget) return
    const nextItem = addCatalogFoodToMeal(preset)
    if (catalogTarget === 'snack') {
      const snack: MealCheckState = { checkedAt: nowHm(), items: [nextItem] }
      persistMealLog({ ...mealLog, snacks: [...mealLog.snacks, snack] })
      onToast(`已加餐 ${preset.name}`)
    } else {
      const current = mealLog[catalogTarget]
      const items = replaceItemId
        ? current.items.map((item) => (item.id === replaceItemId ? { ...nextItem, grams: item.grams } : item))
        : [...current.items, nextItem]
      persistMealLog({ ...mealLog, [catalogTarget]: { ...current, items } })
      onToast(replaceItemId ? `已换成 ${preset.name}` : `已加入 ${preset.name}`)
    }
    setCatalogOpen(false)
    setCatalogTarget(null)
    setReplaceItemId(null)
  }

  const persistWater = (nextMlLog: ReturnType<typeof addWaterMl>) => {
    onChange({ ...daily, waterLogs: upsertWaterLog(daily.waterLogs, nextMlLog) })
  }

  const persistSupplements = (checkedIds: string[], checkedAt: Record<string, string>) => {
    onChange({
      ...daily,
      supplementLogs: upsertSupplementLog(daily.supplementLogs, { date, checkedIds, checkedAt }),
    })
  }

  const toggleSupplement = (id: string) => {
    const next = new Set(checkedSupps)
    const times = { ...(suppLog?.checkedAt ?? {}) }
    if (next.has(id)) {
      next.delete(id)
      delete times[id]
    } else {
      next.add(id)
      times[id] = nowHm()
    }
    persistSupplements([...next], times)
  }

  const toggleSupplementGroup = (group: SupplementMealGroup) => {
    const items = supplementsInGroup(daily.supplementItems, group, kind)
    const allOn = items.every((item) => checkedSupps.has(item.id))
    const next = new Set(checkedSupps)
    const times = { ...(suppLog?.checkedAt ?? {}) }
    const stamp = nowHm()
    for (const item of items) {
      if (allOn) {
        next.delete(item.id)
        delete times[item.id]
      } else {
        next.add(item.id)
        times[item.id] = stamp
      }
    }
    persistSupplements([...next], times)
  }

  const measurements = sortedMeasurements(daily.measurements)
  const latest = latestMeasurement(daily.measurements)
  const previous = latest ? previousMeasurement(daily.measurements, latest) : null
  const latestWhr = latest ? waistHipRatio(latest.waistCm, latest.hipCm) : null
  const weekLogged = loggedThisWeek(daily.measurements, today)

  const submitMeasurement = () => {
    const weightKg = parsePositiveDraft(measureForm.weightKg)
    const waistCm = parsePositiveDraft(measureForm.waistCm)
    const hipCm = measureForm.hipCm.trim() ? parsePositiveDraft(measureForm.hipCm) : null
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

  const renderMealRow = (slot: Exclude<MealSlot, 'snack'>, title: string) => {
    const state = mealLog[slot]
    const expandKey = `meal-${slot}` as ExpandKey
    const open = expanded === expandKey
    const macros = mealMacros(state.items)
    return (
      <div key={`meal-${slot}`} className={`check-card ${state.checkedAt ? 'checked' : ''}`}>
        <div className="check-card-main">
          <button
            className={`habit-check ${state.checkedAt ? 'on' : ''}`}
            aria-label={`${title}打卡`}
            onClick={() => toggleMeal(slot)}
          >
            {state.checkedAt ? '✓' : ''}
          </button>
          <button className="check-card-body" onClick={() => setExpanded(open ? null : expandKey)}>
            <span className="block font-bold">{title}</span>
            <span className="muted mt-0.5 block text-xs">
              {mealHint(slot, daily, state.checkedAt)}
              {state.items.length > 0 ? ` · ${Math.round(macros.kcal)} kcal` : ''}
            </span>
          </button>
        </div>
        {open ? (
          <div className="check-card-detail">
            <label className="muted mb-2 block text-xs">
              用餐时间
              <input
                className="mt-1"
                type="time"
                value={daily.nutrition.mealTimes[slot]}
                onChange={(event) =>
                  onChange({
                    ...daily,
                    nutrition: {
                      ...daily.nutrition,
                      mealTimes: { ...daily.nutrition.mealTimes, [slot]: event.target.value },
                    },
                  })
                }
              />
            </label>
            <div className="space-y-2">
              {state.items.map((item) => (
                <div key={item.id} className="meal-item-row">
                  <div className="truncate font-bold">
                    {item.name}
                    {item.optional ? ' · 可选' : ''}
                  </div>
                  <div className="meal-item-controls">
                    <button
                      className="btn meal-mini-btn"
                      onClick={() => {
                        setCatalogTarget(slot)
                        setReplaceItemId(item.id)
                        setCatalogOpen(true)
                      }}
                    >
                      换菜
                    </button>
                    <button
                      className="btn btn-danger meal-mini-btn"
                      onClick={() => setMealItems(slot, state.items.filter((entry) => entry.id !== item.id))}
                    >
                      删除
                    </button>
                    <div className="stepper meal-stepper">
                    <button
                      onClick={() =>
                        setMealItems(
                          slot,
                          state.items.map((entry) =>
                            entry.id === item.id ? { ...entry, grams: Math.max(1, Math.round(entry.grams - 10)) } : entry,
                          ),
                        )
                      }
                    >
                      −
                    </button>
                    <NumericInput
                      value={gramDrafts[item.id] ?? String(item.grams)}
                      onChange={(value) => {
                        setGramDrafts((current) => ({ ...current, [item.id]: value }))
                        const grams = parsePositiveDraft(value)
                        if (grams) {
                          setMealItems(
                            slot,
                            state.items.map((entry) => (entry.id === item.id ? { ...entry, grams } : entry)),
                          )
                        }
                      }}
                    />
                    <button
                      onClick={() =>
                        setMealItems(
                          slot,
                          state.items.map((entry) =>
                            entry.id === item.id ? { ...entry, grams: Math.round(entry.grams + 10) } : entry,
                          ),
                        )
                      }
                    >
                      +
                    </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-3 grid gap-2">
              <button
                className="btn"
                onClick={() => {
                  setCatalogTarget(slot)
                  setReplaceItemId(null)
                  setCatalogOpen(true)
                }}
              >
                从备选菜单加/换菜
              </button>
              <button className="btn" onClick={() => saveMealAsDefault(slot)}>
                设为默认餐单
              </button>
              <button
                className="btn"
                onClick={() => {
                  if (window.confirm('恢复最新默认餐单、作息时间和随餐补剂？已打卡记录会保留。')) {
                    onChange(restoreLatestMealDefaults(daily, date, kind))
                    onToast('已恢复最新默认餐单')
                  }
                }}
              >
                恢复最新默认餐单
              </button>
              {slot === 'dinner' ? (
                <button
                  className="btn"
                  onClick={() => {
                    setCatalogTarget('snack')
                    setReplaceItemId(null)
                    setCatalogOpen(true)
                  }}
                >
                  + 加餐
                </button>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>
    )
  }

  const renderSupplementGroup = (group: SupplementMealGroup) => {
    const items = supplementsInGroup(daily.supplementItems, group, kind)
    if (items.length === 0 && group !== 'evening') return null
    const done = items.filter((item) => checkedSupps.has(item.id)).length
    const allOn = items.length > 0 && done === items.length
    const stamp = items.map((item) => suppLog?.checkedAt?.[item.id]).find(Boolean)
    const time =
      group === 'breakfast'
        ? daily.nutrition.mealTimes.breakfast
        : group === 'lunch'
          ? daily.nutrition.mealTimes.lunch
          : daily.nutrition.mealTimes.dinner
    const expandKey = `supp-${group}` as ExpandKey
    const open = expanded === expandKey
    return (
      <div key={`supp-${group}`} className={`check-card ${allOn ? 'checked' : ''}`}>
        <div className="check-card-main">
          <button
            className={`habit-check ${allOn ? 'on' : ''}`}
            aria-label={`${SUPPLEMENT_GROUP_LABELS[group]}打卡`}
            onClick={() => toggleSupplementGroup(group)}
          >
            {allOn ? '✓' : ''}
          </button>
          <button className="check-card-body" onClick={() => setExpanded(open ? null : expandKey)}>
            <span className="block font-bold">{SUPPLEMENT_GROUP_LABELS[group]}</span>
            <span className="muted mt-0.5 block text-xs">
              {allOn && stamp ? `${stamp} 已打卡` : `${time} · ${done}/${items.length}`}
            </span>
          </button>
        </div>
        {open ? (
          <div className="check-card-detail space-y-2">
            {items.map((item) => {
              const on = checkedSupps.has(item.id)
              return (
                <button
                  key={item.id}
                  className={`habit-row ${on ? 'checked' : ''}`}
                  onClick={() => toggleSupplement(item.id)}
                >
                  <span className={`habit-check ${on ? 'on' : ''}`}>{on ? '✓' : ''}</span>
                  <span className="text-left">
                    <span className="block font-bold">
                      {item.name}
                      {item.dose ? ` · ${item.dose}` : ''}
                    </span>
                    <span className="muted mt-0.5 block text-xs">
                      {item.category === 'medication' ? '药品' : '补剂'}
                      {item.trainingOnly ? ' · 仅训练日' : ''}
                      {on && suppLog?.checkedAt?.[item.id] ? ` · ${suppLog.checkedAt[item.id]}` : ''}
                    </span>
                  </span>
                </button>
              )
            })}
            <button className="btn w-full" onClick={() => setEditingSupps((openEditor) => !openEditor)}>
              {editingSupps ? '收起编辑' : '编辑补剂 / 药品'}
            </button>
            {editingSupps ? (
            <div className="rounded-2xl bg-black/20 p-3">
              <div className="mb-2 text-sm font-bold">添加或修改补剂 / 药品</div>
              <p className="muted mb-2 text-xs">名称只保存在本机，不会写入公开默认清单。</p>
              <div className="grid gap-2">
                <input
                  type="text"
                  placeholder="名称"
                  value={suppDraft.name}
                  onChange={(event) => setSuppDraft((current) => ({ ...current, name: event.target.value }))}
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={suppDraft.category}
                    onChange={(event) =>
                      setSuppDraft((current) => ({ ...current, category: event.target.value as SupplementCategory }))
                    }
                  >
                    <option value="supplement">补剂</option>
                    <option value="medication">药品</option>
                  </select>
                  <input
                    type="text"
                    placeholder="剂量"
                    value={suppDraft.dose}
                    onChange={(event) => setSuppDraft((current) => ({ ...current, dose: event.target.value }))}
                  />
                </div>
                <select
                  value={suppDraft.mealGroup}
                  onChange={(event) =>
                    setSuppDraft((current) => ({ ...current, mealGroup: event.target.value as SupplementMealGroup }))
                  }
                >
                  <option value="breakfast">早餐随餐</option>
                  <option value="lunch">午餐随餐</option>
                  <option value="evening">晚餐随餐</option>
                </select>
                <button
                  className="btn btn-primary"
                  onClick={() => {
                    const name = suppDraft.name.trim()
                    if (!name) {
                      onToast('请填写补剂或药品名称')
                      return
                    }
                    const slot = suppDraft.mealGroup === 'breakfast' ? 'morning' : suppDraft.mealGroup === 'lunch' ? 'preworkout' : 'evening'
                    if (editingSuppId) {
                      onChange({
                        ...daily,
                        supplementItems: daily.supplementItems.map((item) =>
                          item.id === editingSuppId
                            ? { ...item, name, category: suppDraft.category, dose: suppDraft.dose, mealGroup: suppDraft.mealGroup, slot }
                            : item,
                        ),
                      })
                      setEditingSuppId(null)
                    } else {
                      onChange({
                        ...daily,
                        supplementItems: [
                          ...daily.supplementItems,
                          createSupplementItem({
                            name,
                            category: suppDraft.category,
                            dose: suppDraft.dose,
                            slot,
                            note: '',
                            mealGroup: suppDraft.mealGroup,
                            order: daily.supplementItems.length,
                          }),
                        ],
                      })
                    }
                    setSuppDraft({ name: '', category: 'supplement', dose: '', mealGroup: group })
                  }}
                >
                  {editingSuppId ? '保存修改' : '添加项目'}
                </button>
              </div>
              <div className="mt-3 space-y-2">
                {daily.supplementItems.map((item: SupplementItem) => (
                  <div key={item.id} className="flex items-center justify-between gap-2 text-sm">
                    <span>
                      {item.name}
                      {item.dose ? ` · ${item.dose}` : ''}
                    </span>
                    <span className="flex gap-1">
                      <button
                        className="btn px-2 py-1 text-xs"
                        onClick={() => {
                          setEditingSuppId(item.id)
                          setSuppDraft({
                            name: item.name,
                            category: item.category,
                            dose: item.dose,
                            mealGroup: item.mealGroup ?? group,
                          })
                        }}
                      >
                        改
                      </button>
                      <button
                        className="btn btn-danger px-2 py-1 text-xs"
                        onClick={() => {
                          if (window.confirm(`删除「${item.name}」？`)) {
                            onChange({
                              ...daily,
                              supplementItems: daily.supplementItems.filter((entry) => entry.id !== item.id),
                            })
                          }
                        }}
                      >
                        删
                      </button>
                    </span>
                  </div>
                ))}
              </div>
            </div>
            ) : null}
          </div>
        ) : null}
      </div>
    )
  }

  const waterMl = water?.ml ?? 0
  const waterDone = waterMl >= waterTarget
  const bowelDone = (bowel?.entries.length ?? 0) > 0
  const latestBowel = bowel?.entries.at(-1)
  const lemonAmDone = Boolean(schedule?.lemonWaterAm)
  const lemonPmDone = Boolean(schedule?.lemonWaterPm)
  const sleepDone = Boolean(schedule?.sleepPrep)
  const persistSchedule = (key: 'lemonWaterAm' | 'lemonWaterPm' | 'sleepPrep') => {
    onChange({
      ...daily,
      scheduleLogs: upsertScheduleLog(daily.scheduleLogs, toggleScheduleStamp(schedule, date, key, nowHm())),
    })
  }

  return (
    <div className="px-4 pt-4">
      <header className="mb-3 flex items-end justify-between gap-3">
        <div>
          <p className="muted text-xs">轻打卡 · 数据仅存本机</p>
          <h1 className="text-2xl font-black tracking-tight">日常</h1>
        </div>
        <div className="flex items-center gap-2">
          <button className="btn" onClick={() => setDate((current) => shiftIsoDate(current, -1))} aria-label="前一天">
            ‹
          </button>
          <div className="text-right">
            <div className="font-black">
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
      </header>

      {reminders.length > 0 ? (
        <section className="remind-banner mb-3">
          {reminders.map((item) => (
            <div key={item.slot}>
              {item.label}时间到了（{item.time}），吃完后点一下打卡即可。
            </div>
          ))}
        </section>
      ) : null}

      <section className="card mb-3 p-4">
        <div className="mb-3 flex items-start justify-between gap-2">
          <div className="goal-toggle flex-1">
            {GOAL_MODES.map((mode) => (
              <button
                key={mode}
                className={daily.nutrition.goalMode === mode ? 'active' : ''}
                onClick={() => onChange({ ...daily, nutrition: applyGoalMode(daily.nutrition, mode) })}
              >
                {GOAL_LABELS[mode]}
              </button>
            ))}
          </div>
          <button className="btn shrink-0 px-3" onClick={() => setSettingsOpen(true)} aria-label="身体参数">
            ⚙
          </button>
        </div>
        <div className="kind-toggle mb-3">
          {(['training', 'rest'] as DayKind[]).map((item) => (
            <button key={item} className={kind === item ? 'active' : ''} onClick={() => persistDayKind(item)}>
              {DAY_KIND_LABELS[item]}
            </button>
          ))}
        </div>
        <div className="stat-row mb-3">
          <div>
            <div className="muted text-[11px]">今日摄入</div>
            <div className="text-lg font-black">{formatKcal(balance.intakeKcal)}</div>
          </div>
          <div>
            <div className="muted text-[11px]">总消耗</div>
            <div className="text-lg font-black">{formatKcal(balance.expenditureKcal)}</div>
          </div>
          <div>
            <div className="muted text-[11px]">{(balance.deficitKcal ?? 0) < 0 ? '热量盈余' : '热量缺口'}</div>
            <div className="text-lg font-black">{deficitDisplay(balance.deficitKcal)}</div>
          </div>
        </div>
        <div className="mb-1 flex items-center justify-between text-xs">
          <span className="muted">蛋白质</span>
          <span>
            {Math.round(balance.macros.protein)}
            {proteinTarget ? ` / ${proteinTarget}` : ''} g
          </span>
        </div>
        <div className="progress-track mb-2">
          <div className="progress-fill" style={{ width: `${Math.round(proteinRatio * 100)}%` }} />
        </div>
        <p className="text-sm leading-snug">{shortGuidance}</p>
        {resolvedWeight.kg ? (
          <p className="muted mt-1 text-xs">
            {resolvedWeight.synced ? '动态同步体重' : '当前体重'} {resolvedWeight.kg} kg
          </p>
        ) : null}

        <div className="mt-2 flex items-center justify-between text-xs">
          <span className="muted">今日完成 {progress.done}/{progress.total}</span>
          <span className="muted">{Math.round(progress.ratio * 100)}%</span>
        </div>
        <div className="week-dots mt-2">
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

      <HeartRateDashboard baseline={hrBaseline} />

      <section className="card mb-3 p-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <div className="font-bold">今日轻打卡</div>
            <div className="muted text-xs">点一行看详情，点左侧勾选即可打卡</div>
          </div>
          <button
            className="btn btn-ghost shrink-0 whitespace-nowrap"
            onClick={() => {
              setCatalogTarget(null)
              setCatalogOpen(true)
            }}
          >
            备选
          </button>
        </div>
        <div className="schedule-strip mb-3">
          <span>{daily.nutrition.mealTimes.breakfast} 早餐</span>
          <span>{daily.nutrition.mealTimes.lemonWaterAm} 柠檬水</span>
          <span>{daily.nutrition.mealTimes.lunch} 午餐</span>
          <span>{daily.nutrition.mealTimes.lemonWaterPm} 柠檬水</span>
          {kind === 'training' ? <span>{daily.nutrition.mealTimes.workout} 力量训练 60–75分钟</span> : null}
          <span>{daily.nutrition.mealTimes.dinner} 晚餐</span>
          <span>{daily.nutrition.mealTimes.dinnerFinishBy} 后禁食，只喝白开水</span>
          <span>{daily.nutrition.mealTimes.sleepPrep} 准备睡觉</span>
        </div>
        <div className="space-y-2">
          {renderMealRow('breakfast', '早餐')}
          {renderMealRow('lunch', '午餐')}
          {renderMealRow('dinner', '晚餐')}
          {mealLog.snacks.map((snack, index) => (
            <div key={`snack-${index}`} className={`check-card ${snack.checkedAt ? 'checked' : ''}`}>
              <div className="check-card-main">
                <span className={`habit-check ${snack.checkedAt ? 'on' : ''}`}>{snack.checkedAt ? '✓' : ''}</span>
                <div className="check-card-body">
                  <span className="block font-bold">加餐</span>
                  <span className="muted mt-0.5 block text-xs">
                    {snack.checkedAt ? `${snack.checkedAt} 已打卡` : '未打卡'} · {snack.items.map((item) => item.name).join('、')}
                  </span>
                </div>
              </div>
            </div>
          ))}

          <div className={`check-card ${waterDone ? 'checked' : ''}`}>
            <div className="check-card-main">
              <button
                className={`habit-check ${waterDone ? 'on' : ''}`}
                aria-label="饮水达标"
                onClick={() => persistWater(markWaterTarget(date, waterTarget, nowHm()))}
              >
                {waterDone ? '✓' : ''}
              </button>
              <button className="check-card-body" onClick={() => setExpanded(expanded === 'water' ? null : 'water')}>
                <span className="block font-bold">饮水打卡</span>
                <span className="muted mt-0.5 block text-xs">
                  {waterMl} / {waterTarget} ml
                  {water?.checkedAt ? ` · ${water.checkedAt} 已达标` : ''}
                  {` · ${daily.nutrition.mealTimes.lemonWaterAm}/${daily.nutrition.mealTimes.lemonWaterPm} 柠檬水`}
                </span>
              </button>
            </div>
            <div className="water-actions">
              <button className="btn" onClick={() => persistWater(addWaterMl(water, date, 300, waterTarget, nowHm()))}>
                +300ml
              </button>
              <button className="btn" onClick={() => persistWater(addWaterMl(water, date, 500, waterTarget, nowHm()))}>
                +500ml
              </button>
              <button className="btn" onClick={() => persistWater(markWaterTarget(date, waterTarget, nowHm()))}>
                达标
              </button>
            </div>
            <div className="water-actions two">
              <button
                className={`btn ${lemonAmDone ? 'btn-primary' : ''}`}
                onClick={() => persistSchedule('lemonWaterAm')}
              >
                {lemonAmDone ? `${schedule?.lemonWaterAm} 已喝` : `${daily.nutrition.mealTimes.lemonWaterAm} 柠檬水`}
              </button>
              <button
                className={`btn ${lemonPmDone ? 'btn-primary' : ''}`}
                onClick={() => persistSchedule('lemonWaterPm')}
              >
                {lemonPmDone ? `${schedule?.lemonWaterPm} 已喝` : `${daily.nutrition.mealTimes.lemonWaterPm} 柠檬水`}
              </button>
            </div>
          </div>

          <div className={`check-card ${bowelDone ? 'checked' : ''}`}>
            <div className="check-card-main">
              <button
                className={`habit-check ${bowelDone ? 'on' : ''}`}
                aria-label="排便打卡"
                onClick={() => {
                  if (bowelDone) {
                    setExpanded(expanded === 'bowel' ? null : 'bowel')
                    return
                  }
                  onChange({
                    ...daily,
                    bowelLogs: upsertBowelLog(daily.bowelLogs, addBowelEntry(bowel, date, nowHm())),
                  })
                }}
              >
                {bowelDone ? '✓' : ''}
              </button>
              <button className="check-card-body" onClick={() => setExpanded(expanded === 'bowel' ? null : 'bowel')}>
                <span className="block font-bold">排便打卡</span>
                <span className="muted mt-0.5 block text-xs">
                  {latestBowel ? `${latestBowel.time} 已打卡` : '目标 每天 1 次'}
                  {bowel && bowel.entries.length > 1 ? ` · ${bowel.entries.length} 次` : ''}
                </span>
              </button>
            </div>
            {expanded === 'bowel' ? (
              <div className="check-card-detail">
                <div className="mb-2 flex flex-wrap gap-2">
                  {(['正常', '偏硬', '偏稀'] as BowelNote[]).map((note) => (
                    <button
                      key={note}
                      className="btn px-3 py-2 text-sm"
                      onClick={() => {
                        const time = nowHm()
                        const current = bowel ?? { date, entries: [] }
                        const entries =
                          current.entries.length === 0
                            ? [{ id: `bowel-${time}`, time, note }]
                            : current.entries.map((entry, index) =>
                                index === current.entries.length - 1 ? { ...entry, note } : entry,
                              )
                        onChange({ ...daily, bowelLogs: upsertBowelLog(daily.bowelLogs, { date, entries }) })
                      }}
                    >
                      {note}
                    </button>
                  ))}
                </div>
                <button
                  className="btn w-full"
                  onClick={() =>
                    onChange({
                      ...daily,
                      bowelLogs: upsertBowelLog(daily.bowelLogs, addBowelEntry(bowel, date, nowHm())),
                    })
                  }
                >
                  再记一次
                </button>
              </div>
            ) : null}
          </div>

          {renderSupplementGroup('breakfast')}
          {renderSupplementGroup('lunch')}
          {renderSupplementGroup('evening')}

          <div className={`check-card ${sleepDone ? 'checked' : ''}`}>
            <div className="check-card-main">
              <button
                className={`habit-check ${sleepDone ? 'on' : ''}`}
                aria-label="准备睡觉打卡"
                onClick={() => persistSchedule('sleepPrep')}
              >
                {sleepDone ? '✓' : ''}
              </button>
              <button className="check-card-body" onClick={() => setExpanded(expanded === 'sleep' ? null : 'sleep')}>
                <span className="block font-bold">准备睡觉</span>
                <span className="muted mt-0.5 block text-xs">
                  {sleepDone ? `${schedule?.sleepPrep} 已打卡` : `${daily.nutrition.mealTimes.sleepPrep} 开始准备入睡`}
                </span>
              </button>
            </div>
            {expanded === 'sleep' ? (
              <div className="check-card-detail">
                <p className="muted text-xs">到点后点左侧勾选，会记下今天的入睡准备时间。</p>
              </div>
            ) : null}
          </div>
        </div>
        <button className="btn mt-3 w-full" onClick={() => downloadMealReminderIcs(daily.nutrition.mealTimes)}>
          导出作息提醒到日历
        </button>
      </section>

      <section className="card mb-3 p-4">
        <button className="flex w-full items-center justify-between" onClick={() => setRecoveryOpen((open) => !open)}>
          <span className="font-bold">恢复建议</span>
          <span className="muted text-sm">{recoveryOpen ? '收起' : '展开'}</span>
        </button>
        {recoveryOpen ? (
          <div className="mt-3">
            <RecoveryCard
              date={date}
              dayKind={kind}
              healthLogs={daily.healthLogs}
              onChange={(healthLogs) => onChange({ ...daily, healthLogs })}
              onToast={onToast}
            />
          </div>
        ) : (
          <p className="muted mt-2 text-xs">需要看睡眠、心率和今日建议时再展开。</p>
        )}
      </section>

      <section className="card mb-3 p-4">
        <button className="flex w-full items-center justify-between" onClick={() => setMeasureOpen((open) => !open)}>
          <span className="font-bold">每周体测</span>
          <span className="muted text-sm">{measureOpen ? '收起' : weekLogged ? '本周已记' : '展开'}</span>
        </button>
        {measureOpen ? (
          <div className="mt-3">
            <p className="muted text-xs">建议每周固定一天早晨空腹记录，不必每天填写。</p>
            {latest ? (
              <div className="mt-3 grid grid-cols-2 gap-2">
                <div className="rounded-2xl bg-black/20 p-3">
                  <div className="muted text-xs">最近体重</div>
                  <div className="text-xl font-black">{latest.weightKg} kg</div>
                  <div className="muted text-xs">{formatDelta(latest.weightKg, previous?.weightKg ?? null, 'kg')}</div>
                  {formatGap(latest.weightKg, daily.goals.targetWeightKg, 'kg') ? (
                    <div className="mt-1 text-xs text-teal-300">{formatGap(latest.weightKg, daily.goals.targetWeightKg, 'kg')}</div>
                  ) : null}
                </div>
                <div className="rounded-2xl bg-black/20 p-3">
                  <div className="muted text-xs">最近腰围</div>
                  <div className="text-xl font-black">{latest.waistCm} cm</div>
                  <div className="muted text-xs">{formatDelta(latest.waistCm, previous?.waistCm ?? null, 'cm')}</div>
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
                  points={measurements.map((item) => ({ date: item.date, value: item.weightKg, label: '体重' }))}
                  unit="kg"
                  emptyText="暂无体测数据，保存一次后会显示在这里"
                />
              </div>
            </div>
            <div className="mt-3 grid gap-2">
              <input
                type="date"
                value={measureForm.date}
                max={today}
                onChange={(event) => setMeasureForm((current) => ({ ...current, date: event.target.value }))}
              />
              <div className="grid grid-cols-2 gap-2">
                <NumericInput
                  value={measureForm.weightKg}
                  onChange={(value) => setMeasureForm((current) => ({ ...current, weightKg: value }))}
                  placeholder="体重 kg"
                />
                <NumericInput
                  value={measureForm.waistCm}
                  onChange={(value) => setMeasureForm((current) => ({ ...current, waistCm: value }))}
                  placeholder="腰围 cm"
                />
              </div>
              <NumericInput
                value={measureForm.hipCm}
                onChange={(value) => setMeasureForm((current) => ({ ...current, hipCm: value }))}
                placeholder="臀围 cm（可选）"
              />
              <input
                type="text"
                value={measureForm.note}
                onChange={(event) => setMeasureForm((current) => ({ ...current, note: event.target.value }))}
                placeholder="备注（可选）"
              />
              <button className="btn btn-primary" onClick={submitMeasurement}>
                {editingMeasureId ? '保存体测修改' : '保存本周体测'}
              </button>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <NumericInput
                value={daily.goals.targetWeightKg === null ? '' : String(daily.goals.targetWeightKg)}
                onChange={(value) => {
                  const goals: BodyGoals = {
                    ...daily.goals,
                    targetWeightKg: value.trim() ? parsePositiveDraft(value) : null,
                  }
                  onChange({ ...daily, goals })
                }}
                placeholder="目标体重 kg"
              />
              <NumericInput
                value={daily.goals.targetWaistCm === null ? '' : String(daily.goals.targetWaistCm)}
                onChange={(value) =>
                  onChange({
                    ...daily,
                    goals: {
                      ...daily.goals,
                      targetWaistCm: value.trim() ? parsePositiveDraft(value) : null,
                    },
                  })
                }
                placeholder="目标腰围 cm"
              />
            </div>
            {measurements.length > 0 ? (
              <div className="mt-4 space-y-2">
                {[...measurements].reverse().map((item: BodyMeasurement) => (
                  <div key={item.id} className="rounded-2xl bg-black/20 p-3">
                    <div className="font-bold">
                      {formatDisplayDate(item.date)} · {item.weightKg} kg · 腰 {item.waistCm} cm
                    </div>
                    <div className="mt-2 flex gap-2">
                      <button
                        className="btn flex-1 py-2 text-sm"
                        onClick={() => {
                          setEditingMeasureId(item.id)
                          setMeasureForm({
                            date: item.date,
                            weightKg: String(item.weightKg),
                            waistCm: String(item.waistCm),
                            hipCm: item.hipCm === null ? '' : String(item.hipCm),
                            note: item.note,
                          })
                        }}
                      >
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
                          }
                        }}
                      >
                        删除
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        ) : (
          <p className="muted mt-2 text-xs">体测每周一次即可，需要时再展开。</p>
        )}
      </section>

      {settingsOpen ? (
        <BodySettingsSheet
          settings={daily.nutrition}
          syncedWeightKg={resolvedWeight.kg}
          syncedLabel={
            resolvedWeight.synced && resolvedWeight.kg
              ? `动态同步体重 ${resolvedWeight.kg} kg，消耗和蛋白质目标会跟着更新`
              : null
          }
          onSave={(nutrition) => {
            onChange({ ...daily, nutrition })
            setSettingsOpen(false)
            onToast('身体参数已保存')
          }}
          onRestoreMealDefaults={() => {
            onChange(restoreLatestMealDefaults(daily, date, kind))
            setSettingsOpen(false)
            onToast('已恢复最新默认餐单')
          }}
          onClose={() => setSettingsOpen(false)}
          onToast={onToast}
        />
      ) : null}

      {catalogOpen ? (
        <FoodCatalogSheet
          presets={daily.foodPresets}
          pickLabel={replaceItemId ? '换成这个' : '加入'}
          onPick={catalogTarget ? applyCatalogPick : undefined}
          onChange={(foodPresets) => onChange({ ...daily, foodPresets })}
          onClose={() => {
            setCatalogOpen(false)
            setCatalogTarget(null)
            setReplaceItemId(null)
          }}
          onToast={onToast}
        />
      ) : null}
    </div>
  )
}
