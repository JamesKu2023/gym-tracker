import { useMemo, useState } from 'react'
import type { SupplementCategory, SupplementItem, SupplementLog, SupplementSlot } from '../types'
import {
  CATEGORY_LABELS,
  SLOT_LABELS,
  SUPPLEMENT_SLOTS,
  createSupplementItem,
  enabledSupplements,
  findSupplementLog,
  upsertSupplementLog,
} from '../lib/nutrition'

interface SupplementCheckCardProps {
  date: string
  items: SupplementItem[]
  logs: SupplementLog[]
  onChange: (next: { items: SupplementItem[]; logs: SupplementLog[] }) => void
  onToast: (message: string) => void
}

const emptyDraft = {
  name: '',
  category: 'supplement' as SupplementCategory,
  dose: '',
  slot: 'morning' as SupplementSlot,
  note: '',
}

export function SupplementCheckCard({ date, items, logs, onChange, onToast }: SupplementCheckCardProps) {
  const [editing, setEditing] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [draft, setDraft] = useState(emptyDraft)

  const log = findSupplementLog(logs, date)
  const checked = new Set(log?.checkedIds ?? [])
  const visible = enabledSupplements(items)
  const done = visible.filter((item) => checked.has(item.id)).length
  const sorted = useMemo(
    () => [...items].sort((a, b) => a.order - b.order || a.id.localeCompare(b.id)),
    [items],
  )

  const persistChecked = (checkedIds: string[]) => {
    onChange({ items, logs: upsertSupplementLog(logs, { date, checkedIds }) })
  }

  const submit = () => {
    const name = draft.name.trim()
    if (!name) {
      onToast('请填写补剂或药品名称')
      return
    }
    if (editingId) {
      onChange({
        items: items.map((item) =>
          item.id === editingId
            ? {
                ...item,
                name,
                category: draft.category,
                dose: draft.dose.trim(),
                slot: draft.slot,
                note: draft.note.trim(),
              }
            : item,
        ),
        logs,
      })
      setEditingId(null)
    } else {
      onChange({
        items: [
          ...items,
          createSupplementItem({
            name,
            category: draft.category,
            dose: draft.dose,
            slot: draft.slot,
            note: draft.note,
            order: items.length,
          }),
        ],
        logs,
      })
    }
    setDraft(emptyDraft)
  }

  const groups: SupplementCategory[] = ['supplement', 'medication']

  return (
    <section className="card mb-3 p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div>
          <div className="font-bold">补剂与用药打卡</div>
          <div className="muted text-xs">
            按品种、剂量和时段勾选 · 今日 {done}/{visible.length}
          </div>
        </div>
        <button className="btn btn-ghost shrink-0 whitespace-nowrap" onClick={() => setEditing((open) => !open)}>
          {editing ? '完成' : '编辑'}
        </button>
      </div>

      {visible.length === 0 ? (
        <p className="muted text-sm">当前没有可打卡项目，点「编辑」添加补剂或药品。</p>
      ) : (
        <div className="space-y-3">
          {groups.map((category) => {
            const groupItems = visible.filter((item) => item.category === category)
            if (groupItems.length === 0) return null
            return (
              <div key={category}>
                <div className="muted mb-2 text-xs">{CATEGORY_LABELS[category]}</div>
                <div className="space-y-2">
                  {groupItems.map((item) => {
                    const on = checked.has(item.id)
                    return (
                      <button
                        key={item.id}
                        className={`habit-row ${on ? 'checked' : ''}`}
                        onClick={() => {
                          const next = new Set(checked)
                          if (on) next.delete(item.id)
                          else next.add(item.id)
                          persistChecked([...next])
                        }}
                      >
                        <span className={`habit-check ${on ? 'on' : ''}`}>{on ? '✓' : ''}</span>
                        <span className="text-left">
                          <span className="block font-bold">
                            {item.name}
                            {item.dose ? ` · ${item.dose}` : ''}
                          </span>
                          <span className="muted mt-0.5 block text-xs">
                            {SLOT_LABELS[item.slot]}
                            {item.note ? ` · ${item.note}` : ''}
                          </span>
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {editing ? (
        <div className="mt-4 border-t border-white/10 pt-4">
          <div className="mb-2 font-bold">自定义补剂与药品</div>
          <p className="muted mb-3 text-xs">名称、剂量和药品信息只保存在本机，不会写入公开默认清单。</p>
          <div className="space-y-2">
            {sorted.map((item) => (
              <div key={item.id} className="rounded-2xl bg-black/20 p-3">
                <div className="font-bold">
                  {item.name}
                  {item.dose ? ` · ${item.dose}` : ''}
                </div>
                <div className="muted text-xs">
                  {CATEGORY_LABELS[item.category]} · {SLOT_LABELS[item.slot]}
                  {item.enabled ? '' : ' · 已停用'}
                  {item.note ? ` · ${item.note}` : ''}
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button
                    className="btn px-2 py-1 text-xs"
                    onClick={() =>
                      onChange({
                        items: items.map((entry) =>
                          entry.id === item.id ? { ...entry, enabled: !entry.enabled } : entry,
                        ),
                        logs,
                      })
                    }
                  >
                    {item.enabled ? '停用' : '启用'}
                  </button>
                  <button
                    className="btn px-2 py-1 text-xs"
                    onClick={() => {
                      setEditingId(item.id)
                      setDraft({
                        name: item.name,
                        category: item.category,
                        dose: item.dose,
                        slot: item.slot,
                        note: item.note,
                      })
                    }}
                  >
                    修改
                  </button>
                  <button
                    className="btn btn-danger px-2 py-1 text-xs"
                    onClick={() => {
                      if (window.confirm(`删除「${item.name}」？`)) {
                        onChange({ items: items.filter((entry) => entry.id !== item.id), logs })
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
              placeholder={editingId ? '修改名称' : '新增补剂或药品名称'}
              value={draft.name}
              onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))}
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={draft.category}
                onChange={(event) =>
                  setDraft((current) => ({ ...current, category: event.target.value as SupplementCategory }))
                }
              >
                <option value="supplement">补剂</option>
                <option value="medication">药品</option>
              </select>
              <input
                type="text"
                placeholder="剂量，如 1勺 / 5g / 1粒"
                value={draft.dose}
                onChange={(event) => setDraft((current) => ({ ...current, dose: event.target.value }))}
              />
            </div>
            <select
              value={draft.slot}
              onChange={(event) => setDraft((current) => ({ ...current, slot: event.target.value as SupplementSlot }))}
            >
              {SUPPLEMENT_SLOTS.map((slot) => (
                <option key={slot} value={slot}>
                  {SLOT_LABELS[slot]}
                </option>
              ))}
            </select>
            <input
              type="text"
              placeholder="可选说明"
              value={draft.note}
              onChange={(event) => setDraft((current) => ({ ...current, note: event.target.value }))}
            />
            <button className="btn btn-primary" onClick={submit}>
              {editingId ? '保存修改' : '添加项目'}
            </button>
            {editingId ? (
              <button
                className="btn btn-ghost"
                onClick={() => {
                  setEditingId(null)
                  setDraft(emptyDraft)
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
