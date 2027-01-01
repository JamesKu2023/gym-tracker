import { useMemo, useState } from 'react'
import type { FoodEntry, FoodLog, FoodPreset } from '../types'
import {
  createCustomFoodEntry,
  createFoodEntry,
  createFoodPreset,
  findFoodLog,
  portionMacros,
  sumMacros,
  upsertFoodLog,
} from '../lib/nutrition'

interface FoodLoggerCardProps {
  date: string
  presets: FoodPreset[]
  logs: FoodLog[]
  onChange: (next: { presets: FoodPreset[]; logs: FoodLog[] }) => void
  onToast: (message: string) => void
}

function parseNonNeg(value: string): number | null {
  if (!value.trim()) return null
  const n = Number(value)
  return Number.isFinite(n) && n >= 0 ? n : null
}

function parsePositive(value: string): number | null {
  const n = parseNonNeg(value)
  return n !== null && n > 0 ? n : null
}

const emptyPresetDraft = {
  name: '',
  defaultGrams: '100',
  kcalPer100g: '',
  proteinPer100g: '',
  carbsPer100g: '',
  fatPer100g: '',
}

const emptyCustomDraft = {
  name: '',
  grams: '100',
  kcalPer100g: '',
  proteinPer100g: '',
  carbsPer100g: '',
  fatPer100g: '',
}

export function FoodLoggerCard({ date, presets, logs, onChange, onToast }: FoodLoggerCardProps) {
  const [editingPresets, setEditingPresets] = useState(false)
  const [editingPresetId, setEditingPresetId] = useState<string | null>(null)
  const [presetDraft, setPresetDraft] = useState(emptyPresetDraft)
  const [customOpen, setCustomOpen] = useState(false)
  const [customDraft, setCustomDraft] = useState(emptyCustomDraft)
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null)

  const log = findFoodLog(logs, date)
  const entries = log?.entries ?? []
  const totals = useMemo(() => sumMacros(entries), [entries])
  const sortedPresets = useMemo(
    () => [...presets].sort((a, b) => a.order - b.order || a.id.localeCompare(b.id)),
    [presets],
  )

  const saveEntries = (nextEntries: FoodEntry[]) => {
    onChange({ presets, logs: upsertFoodLog(logs, { date, entries: nextEntries }) })
  }

  const addPreset = (item: FoodPreset) => {
    saveEntries([...entries, createFoodEntry(item)])
    onToast(`已加入 ${item.name} ${item.defaultGrams}g`)
  }

  const updateGrams = (id: string, grams: number) => {
    if (!(grams > 0)) return
    saveEntries(entries.map((entry) => (entry.id === id ? { ...entry, grams } : entry)))
  }

  const submitPreset = () => {
    const name = presetDraft.name.trim()
    const defaultGrams = parsePositive(presetDraft.defaultGrams)
    const kcalPer100g = parseNonNeg(presetDraft.kcalPer100g)
    const proteinPer100g = parseNonNeg(presetDraft.proteinPer100g)
    const carbsPer100g = parseNonNeg(presetDraft.carbsPer100g)
    const fatPer100g = parseNonNeg(presetDraft.fatPer100g)
    if (!name || !defaultGrams || kcalPer100g === null || proteinPer100g === null || carbsPer100g === null || fatPer100g === null) {
      onToast('请填写食物名称、默认克数和每 100g 营养')
      return
    }
    if (editingPresetId) {
      onChange({
        presets: presets.map((item) =>
          item.id === editingPresetId
            ? { ...item, name, defaultGrams, kcalPer100g, proteinPer100g, carbsPer100g, fatPer100g }
            : item,
        ),
        logs,
      })
      setEditingPresetId(null)
    } else {
      onChange({
        presets: [
          ...presets,
          createFoodPreset({
            name,
            defaultGrams,
            kcalPer100g,
            proteinPer100g,
            carbsPer100g,
            fatPer100g,
            order: presets.length,
          }),
        ],
        logs,
      })
    }
    setPresetDraft(emptyPresetDraft)
  }

  const submitCustom = () => {
    const name = customDraft.name.trim()
    const grams = parsePositive(customDraft.grams)
    const kcalPer100g = parseNonNeg(customDraft.kcalPer100g)
    const proteinPer100g = parseNonNeg(customDraft.proteinPer100g)
    const carbsPer100g = parseNonNeg(customDraft.carbsPer100g)
    const fatPer100g = parseNonNeg(customDraft.fatPer100g)
    if (!name || !grams || kcalPer100g === null || proteinPer100g === null || carbsPer100g === null || fatPer100g === null) {
      onToast('请填写临时食物的名称、克数和每 100g 营养')
      return
    }
    saveEntries([
      ...entries,
      createCustomFoodEntry({ name, grams, kcalPer100g, proteinPer100g, carbsPer100g, fatPer100g }),
    ])
    setCustomDraft(emptyCustomDraft)
    setCustomOpen(false)
    onToast(`已记录 ${name}`)
  }

  return (
    <section className="card mb-3 p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div>
          <div className="font-bold">饮食记录打卡</div>
          <div className="muted text-xs">点常吃食物即可加入今日，克数可随时改</div>
        </div>
        <button className="btn btn-ghost shrink-0 whitespace-nowrap" onClick={() => setEditingPresets((open) => !open)}>
          {editingPresets ? '完成' : '清单'}
        </button>
      </div>

      <div className="mb-3 grid grid-cols-2 gap-2">
        <div className="rounded-2xl bg-black/20 p-3">
          <div className="muted text-xs">今日摄入</div>
          <div className="text-2xl font-black">{Math.round(totals.kcal)} kcal</div>
        </div>
        <div className="rounded-2xl bg-black/20 p-3">
          <div className="muted text-xs">蛋白质 / 碳水 / 脂肪</div>
          <div className="text-sm font-black">
            {totals.protein} / {totals.carbs} / {totals.fat} g
          </div>
        </div>
      </div>

      <div className="muted mb-2 text-xs">常吃食物清单</div>
      {sortedPresets.length === 0 ? (
        <p className="muted mb-3 text-sm">清单是空的，点「清单」添加常吃食物。</p>
      ) : (
        <div className="food-chip-row mb-3">
          {sortedPresets.map((item) => (
            <button key={item.id} className="food-chip" onClick={() => addPreset(item)}>
              <span className="font-bold">{item.name}</span>
              <span className="muted text-[11px]">{item.defaultGrams}g</span>
            </button>
          ))}
        </div>
      )}

      <div className="mb-2 flex items-center justify-between">
        <div className="font-bold">今日已吃</div>
        <button className="btn px-2 py-1 text-xs" onClick={() => setCustomOpen((open) => !open)}>
          {customOpen ? '收起' : '临时添加'}
        </button>
      </div>

      {customOpen ? (
        <div className="mb-3 grid gap-2 rounded-2xl bg-black/20 p-3">
          <input
            type="text"
            placeholder="食物名称"
            value={customDraft.name}
            onChange={(event) => setCustomDraft((current) => ({ ...current, name: event.target.value }))}
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              inputMode="decimal"
              placeholder="克数"
              value={customDraft.grams}
              onChange={(event) => setCustomDraft((current) => ({ ...current, grams: event.target.value }))}
            />
            <input
              type="number"
              inputMode="decimal"
              placeholder="kcal / 100g"
              value={customDraft.kcalPer100g}
              onChange={(event) => setCustomDraft((current) => ({ ...current, kcalPer100g: event.target.value }))}
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <input
              type="number"
              inputMode="decimal"
              placeholder="蛋白 g"
              value={customDraft.proteinPer100g}
              onChange={(event) => setCustomDraft((current) => ({ ...current, proteinPer100g: event.target.value }))}
            />
            <input
              type="number"
              inputMode="decimal"
              placeholder="碳水 g"
              value={customDraft.carbsPer100g}
              onChange={(event) => setCustomDraft((current) => ({ ...current, carbsPer100g: event.target.value }))}
            />
            <input
              type="number"
              inputMode="decimal"
              placeholder="脂肪 g"
              value={customDraft.fatPer100g}
              onChange={(event) => setCustomDraft((current) => ({ ...current, fatPer100g: event.target.value }))}
            />
          </div>
          <button className="btn btn-primary" onClick={submitCustom}>
            加入今日
          </button>
        </div>
      ) : null}

      {entries.length === 0 ? (
        <p className="muted text-sm">今天还没有饮食记录。</p>
      ) : (
        <div className="space-y-2">
          {entries.map((entry) => {
            const macros = portionMacros(entry)
            const editing = editingEntryId === entry.id
            return (
              <div key={entry.id} className="rounded-2xl bg-black/20 p-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-bold">{entry.name}</div>
                    <div className="muted text-xs">
                      {Math.round(macros.kcal)} kcal · 蛋白 {macros.protein}g · 碳水 {macros.carbs}g · 脂肪 {macros.fat}g
                    </div>
                  </div>
                  <button
                    className="btn shrink-0 whitespace-nowrap px-2 py-1 text-xs"
                    onClick={() => setEditingEntryId(editing ? null : entry.id)}
                  >
                    {editing ? '收起' : '改克数'}
                  </button>
                </div>
                {editing ? (
                  <div className="mt-2">
                    <div className="stepper">
                      <button onClick={() => updateGrams(entry.id, Math.max(1, Math.round(entry.grams - 10)))}>−</button>
                      <input
                        type="number"
                        inputMode="decimal"
                        value={entry.grams}
                        onChange={(event) => {
                          const grams = parsePositive(event.target.value)
                          if (grams) updateGrams(entry.id, grams)
                        }}
                      />
                      <button onClick={() => updateGrams(entry.id, Math.round(entry.grams + 10))}>+</button>
                    </div>
                    <button
                      className="btn btn-danger mt-2 w-full py-2 text-sm"
                      onClick={() => {
                        saveEntries(entries.filter((item) => item.id !== entry.id))
                        setEditingEntryId(null)
                      }}
                    >
                      删除这条记录
                    </button>
                  </div>
                ) : (
                  <div className="muted mt-1 text-xs">{entry.grams} g</div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {editingPresets ? (
        <div className="mt-4 border-t border-white/10 pt-4">
          <div className="mb-2 font-bold">编辑常吃食物清单</div>
          <p className="muted mb-3 text-xs">营养按每 100g 填写。改清单不会改已经记下的今日克数。</p>
          <div className="space-y-2">
            {sortedPresets.map((item) => (
              <div key={item.id} className="rounded-2xl bg-black/20 p-3">
                <div className="font-bold">{item.name}</div>
                <div className="muted text-xs">
                  默认 {item.defaultGrams}g · {item.kcalPer100g} kcal · 蛋白 {item.proteinPer100g} · 碳水{' '}
                  {item.carbsPer100g} · 脂肪 {item.fatPer100g}
                </div>
                <div className="mt-2 flex gap-2">
                  <button
                    className="btn flex-1 py-2 text-sm"
                    onClick={() => {
                      setEditingPresetId(item.id)
                      setPresetDraft({
                        name: item.name,
                        defaultGrams: String(item.defaultGrams),
                        kcalPer100g: String(item.kcalPer100g),
                        proteinPer100g: String(item.proteinPer100g),
                        carbsPer100g: String(item.carbsPer100g),
                        fatPer100g: String(item.fatPer100g),
                      })
                    }}
                  >
                    修改
                  </button>
                  <button
                    className="btn btn-danger py-2 text-sm"
                    onClick={() => {
                      if (window.confirm(`从常吃清单删除「${item.name}」？`)) {
                        onChange({ presets: presets.filter((presetItem) => presetItem.id !== item.id), logs })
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
              placeholder={editingPresetId ? '修改食物名称' : '新增食物名称'}
              value={presetDraft.name}
              onChange={(event) => setPresetDraft((current) => ({ ...current, name: event.target.value }))}
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                inputMode="decimal"
                placeholder="默认克数"
                value={presetDraft.defaultGrams}
                onChange={(event) => setPresetDraft((current) => ({ ...current, defaultGrams: event.target.value }))}
              />
              <input
                type="number"
                inputMode="decimal"
                placeholder="kcal / 100g"
                value={presetDraft.kcalPer100g}
                onChange={(event) => setPresetDraft((current) => ({ ...current, kcalPer100g: event.target.value }))}
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <input
                type="number"
                inputMode="decimal"
                placeholder="蛋白 / 100g"
                value={presetDraft.proteinPer100g}
                onChange={(event) => setPresetDraft((current) => ({ ...current, proteinPer100g: event.target.value }))}
              />
              <input
                type="number"
                inputMode="decimal"
                placeholder="碳水 / 100g"
                value={presetDraft.carbsPer100g}
                onChange={(event) => setPresetDraft((current) => ({ ...current, carbsPer100g: event.target.value }))}
              />
              <input
                type="number"
                inputMode="decimal"
                placeholder="脂肪 / 100g"
                value={presetDraft.fatPer100g}
                onChange={(event) => setPresetDraft((current) => ({ ...current, fatPer100g: event.target.value }))}
              />
            </div>
            <button className="btn btn-primary" onClick={submitPreset}>
              {editingPresetId ? '保存食物修改' : '添加到常吃清单'}
            </button>
            {editingPresetId ? (
              <button
                className="btn btn-ghost"
                onClick={() => {
                  setEditingPresetId(null)
                  setPresetDraft(emptyPresetDraft)
                }}
              >
                取消编辑
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </section>
  )
}
