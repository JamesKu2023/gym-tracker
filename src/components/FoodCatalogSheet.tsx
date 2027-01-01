import { useMemo, useState } from 'react'
import type { FoodPreset } from '../types'
import { createFoodPreset } from '../lib/nutrition'
import { parseNonNegativeDraft, parsePositiveDraft } from '../lib/numeric'
import { NumericInput } from './NumericInput'

interface FoodCatalogSheetProps {
  presets: FoodPreset[]
  pickLabel?: string
  onPick?: (item: FoodPreset) => void
  onChange: (presets: FoodPreset[]) => void
  onClose: () => void
  onToast: (message: string) => void
}

const emptyDraft = {
  name: '',
  defaultGrams: '100',
  kcalPer100g: '',
  proteinPer100g: '',
  carbsPer100g: '',
  fatPer100g: '',
}

export function FoodCatalogSheet({
  presets,
  pickLabel = '加入',
  onPick,
  onChange,
  onClose,
  onToast,
}: FoodCatalogSheetProps) {
  const [editingId, setEditingId] = useState<string | null>(null)
  const [draft, setDraft] = useState(emptyDraft)
  const sorted = useMemo(
    () => [...presets].sort((a, b) => a.order - b.order || a.id.localeCompare(b.id)),
    [presets],
  )

  const submit = () => {
    const name = draft.name.trim()
    const defaultGrams = parsePositiveDraft(draft.defaultGrams)
    const kcalPer100g = parseNonNegativeDraft(draft.kcalPer100g)
    const proteinPer100g = parseNonNegativeDraft(draft.proteinPer100g)
    const carbsPer100g = parseNonNegativeDraft(draft.carbsPer100g)
    const fatPer100g = parseNonNegativeDraft(draft.fatPer100g)
    if (!name || !defaultGrams || kcalPer100g === null || proteinPer100g === null || carbsPer100g === null || fatPer100g === null) {
      onToast('请填写食物名称、默认克数和每 100g 营养')
      return
    }
    if (editingId) {
      onChange(
        presets.map((item) =>
          item.id === editingId
            ? { ...item, name, defaultGrams, kcalPer100g, proteinPer100g, carbsPer100g, fatPer100g }
            : item,
        ),
      )
      setEditingId(null)
    } else {
      onChange([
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
      ])
    }
    setDraft(emptyDraft)
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(event) => event.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <div className="font-bold">备选菜单</div>
            <div className="muted text-xs">花样变了就从这里加或换，也可自行增删</div>
          </div>
          <button className="btn btn-ghost" onClick={onClose}>
            关闭
          </button>
        </div>
        <div className="space-y-2">
          {sorted.map((item) => (
            <div key={item.id} className="rounded-2xl bg-black/20 p-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-bold">{item.name}</div>
                  <div className="muted text-xs">
                    默认 {item.defaultGrams}g · {item.kcalPer100g} kcal / 100g
                  </div>
                </div>
                {onPick ? (
                  <button className="btn btn-primary px-3 py-2 text-sm" onClick={() => onPick(item)}>
                    {pickLabel}
                  </button>
                ) : null}
              </div>
              <div className="mt-2 flex gap-2">
                <button
                  className="btn flex-1 py-2 text-sm"
                  onClick={() => {
                    setEditingId(item.id)
                    setDraft({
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
                    if (window.confirm(`从备选菜单删除「${item.name}」？`)) {
                      onChange(presets.filter((preset) => preset.id !== item.id))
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
            placeholder={editingId ? '修改食物名称' : '新增食物名称'}
            value={draft.name}
            onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))}
          />
          <div className="grid grid-cols-2 gap-2">
            <NumericInput
              value={draft.defaultGrams}
              onChange={(value) => setDraft((current) => ({ ...current, defaultGrams: value }))}
              placeholder="默认克数"
            />
            <NumericInput
              value={draft.kcalPer100g}
              onChange={(value) => setDraft((current) => ({ ...current, kcalPer100g: value }))}
              placeholder="kcal / 100g"
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <NumericInput
              value={draft.proteinPer100g}
              onChange={(value) => setDraft((current) => ({ ...current, proteinPer100g: value }))}
              placeholder="蛋白"
            />
            <NumericInput
              value={draft.carbsPer100g}
              onChange={(value) => setDraft((current) => ({ ...current, carbsPer100g: value }))}
              placeholder="碳水"
            />
            <NumericInput
              value={draft.fatPer100g}
              onChange={(value) => setDraft((current) => ({ ...current, fatPer100g: value }))}
              placeholder="脂肪"
            />
          </div>
          <button className="btn btn-primary" onClick={submit}>
            {editingId ? '保存食物修改' : '添加到备选菜单'}
          </button>
        </div>
      </div>
    </div>
  )
}
