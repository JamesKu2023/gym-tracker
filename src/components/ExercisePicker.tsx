import { useMemo, useState } from 'react'
import type { ExerciseLibraryGroup } from '../types'
import { LIBRARY_GROUPS } from '../types'
import { searchLibrary, type LibraryExercise } from '../lib/exercises'

interface ExercisePickerProps {
  title?: string
  confirmLabel?: string
  onClose: () => void
  onPick: (exercise: LibraryExercise) => void
  onCustom: (name: string) => void
}

export function ExercisePicker({
  title = '选择动作',
  confirmLabel = '加入',
  onClose,
  onPick,
  onCustom,
}: ExercisePickerProps) {
  const [query, setQuery] = useState('')
  const [group, setGroup] = useState<ExerciseLibraryGroup | '全部'>('全部')
  const [customName, setCustomName] = useState('')
  const results = useMemo(() => searchLibrary(query, group), [query, group])

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal exercise-picker" onClick={(event) => event.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="text-lg font-black">{title}</h2>
          <button className="btn btn-ghost" onClick={onClose}>
            关闭
          </button>
        </div>

        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="搜索常见动作，如 卧推 / 划船 / 侧平举"
          autoFocus
        />

        <div className="picker-groups mt-3">
          {(['全部', ...LIBRARY_GROUPS] as Array<ExerciseLibraryGroup | '全部'>).map((item) => (
            <button
              key={item}
              className={`btn shrink-0 px-3 py-2 text-sm ${group === item ? 'btn-primary' : ''}`}
              onClick={() => setGroup(item)}
            >
              {item}
            </button>
          ))}
        </div>

        <div className="muted mt-3 mb-2 text-xs">共 {results.length} 个动作，点一下即可加入</div>
        <div className="picker-list">
          {results.length === 0 ? (
            <p className="muted py-6 text-center text-sm">没有匹配动作，可在下方自定义输入。</p>
          ) : (
            results.map((exercise) => (
              <button
                key={exercise.id}
                className="picker-item"
                onClick={() => onPick(exercise)}
              >
                <span>
                  <span className="block font-black">{exercise.name}</span>
                  <span className="muted mt-0.5 block text-xs">
                    {exercise.group} · 建议休 {exercise.restSeconds}s · {exercise.restLabel}
                  </span>
                </span>
                <span className="btn btn-primary px-3 py-2 text-sm">{confirmLabel}</span>
              </button>
            ))
          )}
        </div>

        <div className="mt-4 border-t border-white/10 pt-3">
          <div className="mb-2 font-bold">自定义输入新动作</div>
          <div className="flex gap-2">
            <input
              type="text"
              value={customName}
              onChange={(event) => setCustomName(event.target.value)}
              placeholder="动作名称"
            />
            <button
              className="btn btn-primary shrink-0"
              onClick={() => {
                const name = customName.trim()
                if (!name) return
                onCustom(name)
                setCustomName('')
              }}
            >
              添加
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
