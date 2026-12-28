import { useState } from 'react'
import type { MuscleGroup, PlanExercise, PlanTemplates } from '../types'
import { PLAN_GROUPS } from '../types'
import { PLAN_HINT, defaultTemplates, planExerciseFromLibrary } from '../lib/templates'
import { ExercisePicker } from './ExercisePicker'

interface TemplateEditorProps {
  templates: PlanTemplates
  onChange: (templates: PlanTemplates) => void
  onClose: () => void
}

export function TemplateEditor({ templates, onChange, onClose }: TemplateEditorProps) {
  const [group, setGroup] = useState<Exclude<MuscleGroup, '其他'>>('胸')
  const [pickerOpen, setPickerOpen] = useState(false)
  const [replaceIndex, setReplaceIndex] = useState<number | null>(null)
  const plan = templates[group]

  const updatePlan = (next: PlanExercise[]) => onChange({ ...templates, [group]: next })

  const addExercise = (exercise: PlanExercise) => {
    if (replaceIndex !== null) {
      updatePlan(plan.map((item, index) => (index === replaceIndex ? exercise : item)))
    } else if (!plan.some((item) => item.name === exercise.name && item.equipment === exercise.equipment)) {
      updatePlan([...plan, exercise])
    }
    setReplaceIndex(null)
    setPickerOpen(false)
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal template-editor" onClick={(event) => event.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="text-lg font-black">编辑计划模板</h2>
          <button className="btn btn-ghost" onClick={onClose}>
            完成
          </button>
        </div>
        <p className="muted mb-3 text-sm">{PLAN_HINT}</p>
        <div className="mb-3 grid grid-cols-4 gap-2">
          {PLAN_GROUPS.map((item) => (
            <button
              key={item}
              className={`btn ${group === item ? 'btn-primary' : ''}`}
              onClick={() => setGroup(item)}
            >
              {item}
            </button>
          ))}
        </div>

        <div className="template-editor-body space-y-2">
          {plan.map((exercise, index) => (
            <div key={`${exercise.name}-${index}`} className="rounded-2xl bg-black/20 p-3">
              <div className="font-black">{exercise.name}</div>
              <div className="muted mt-1 text-xs">
                {exercise.setCount ?? 3} 组 · RIR {exercise.rir ?? 2} · 休息 {exercise.restSeconds ?? 90} 秒
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                <button
                  className="btn px-3 py-2 text-sm"
                  disabled={index === 0}
                  onClick={() => {
                    const next = [...plan]
                    const current = next[index]!
                    next[index] = next[index - 1]!
                    next[index - 1] = current
                    updatePlan(next)
                  }}
                >
                  上移
                </button>
                <button
                  className="btn px-3 py-2 text-sm"
                  disabled={index === plan.length - 1}
                  onClick={() => {
                    const next = [...plan]
                    const current = next[index]!
                    next[index] = next[index + 1]!
                    next[index + 1] = current
                    updatePlan(next)
                  }}
                >
                  下移
                </button>
                <button
                  className="btn px-3 py-2 text-sm"
                  onClick={() => {
                    setReplaceIndex(index)
                    setPickerOpen(true)
                  }}
                >
                  替换
                </button>
                <button
                  className="btn btn-danger px-3 py-2 text-sm"
                  onClick={() => updatePlan(plan.filter((_, itemIndex) => itemIndex !== index))}
                >
                  删除
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="template-editor-footer">
          <button
            className="btn btn-primary w-full"
            onClick={() => {
              setReplaceIndex(null)
              setPickerOpen(true)
            }}
          >
            从动作库添加
          </button>
          <button
            className="btn mt-2 w-full"
            onClick={() => onChange({ ...templates, [group]: defaultTemplates()[group] })}
          >
            恢复本组默认模板
          </button>
        </div>

        {pickerOpen ? (
          <ExercisePicker
            title={replaceIndex === null ? `添加${group}日动作` : `替换${group}日动作`}
            confirmLabel={replaceIndex === null ? '加入计划' : '替换'}
            onClose={() => {
              setPickerOpen(false)
              setReplaceIndex(null)
            }}
            onPick={(exercise) =>
              addExercise({
                name: exercise.name,
                equipment: exercise.equipment,
                mode: exercise.mode,
                restSeconds: exercise.restSeconds,
                setCount: exercise.restSeconds >= 150 ? 4 : 3,
                rir: 2,
              })
            }
            onCustom={(name) => {
              const fromLibrary = planExerciseFromLibrary(name)
              addExercise(
                fromLibrary ?? {
                  name,
                  equipment: '',
                  mode: 'machine',
                  restSeconds: 90,
                  setCount: 3,
                  rir: 2,
                },
              )
            }}
          />
        ) : null}
      </div>
    </div>
  )
}
