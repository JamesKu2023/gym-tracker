import type { Exercise, ExerciseMode, MuscleGroup, PlanExercise, PlanTemplates, Workout, WorkoutSet } from '../types'
import { PLAN_GROUPS } from '../types'
import { findLibraryExercise } from './exercises'
import { todayIsoDate, uid } from './ids'

export type TemplateExercise = PlanExercise

export const DEFAULT_CARDIO_NOTE = '可选：坡度快走 15–20 分钟（中低强度）'

export const PLAN_HINT =
  '隔天一练 · 胸 / 背 / 腿 / 肩循环。复合动作优先，正式组保留余力 RIR 2–3，不盲目力竭。'

export const TEMPLATES: PlanTemplates = {
  胸: [
    { name: '杠铃卧推', equipment: '', mode: 'barbell', restSeconds: 150, setCount: 4, rir: 2 },
    { name: '上斜哑铃卧推', equipment: '', mode: 'dumbbell_single', restSeconds: 120, setCount: 3, rir: 2 },
    { name: '龙门架夹胸', equipment: '', mode: 'machine', restSeconds: 60, setCount: 3, rir: 2 },
    { name: '蝴蝶机夹胸', equipment: '', mode: 'machine', restSeconds: 60, setCount: 3, rir: 2 },
  ],
  背: [
    { name: '自重引体向上', equipment: '', mode: 'bodyweight', restSeconds: 150, setCount: 4, rir: 2 },
    { name: '杠铃划船', equipment: '', mode: 'barbell', restSeconds: 150, setCount: 3, rir: 2 },
    { name: '高位下拉', equipment: '', mode: 'machine', restSeconds: 90, setCount: 3, rir: 2 },
    { name: '反向蝴蝶机', equipment: '', mode: 'machine', restSeconds: 60, setCount: 3, rir: 2 },
  ],
  腿: [
    { name: '杠铃深蹲', equipment: '', mode: 'barbell', restSeconds: 180, setCount: 4, rir: 2 },
    { name: '倒蹬腿举', equipment: '', mode: 'machine', restSeconds: 180, setCount: 3, rir: 2 },
    { name: '坐姿腿弯举', equipment: '', mode: 'machine', restSeconds: 90, setCount: 3, rir: 2 },
    { name: '站姿提踵', equipment: '', mode: 'machine', restSeconds: 60, setCount: 3, rir: 2 },
  ],
  肩: [
    { name: '哑铃推举', equipment: '', mode: 'dumbbell_single', restSeconds: 120, setCount: 4, rir: 2 },
    { name: '哑铃侧平举', equipment: '', mode: 'dumbbell_single', restSeconds: 60, setCount: 3, rir: 2 },
    { name: '绳索面拉', equipment: '', mode: 'machine', restSeconds: 75, setCount: 3, rir: 2 },
    { name: '俯身反向飞鸟', equipment: '', mode: 'dumbbell_single', restSeconds: 60, setCount: 3, rir: 2 },
  ],
}

const MODES = new Set<ExerciseMode>(['barbell', 'dumbbell_single', 'machine', 'bodyweight'])

export function defaultTemplates(): PlanTemplates {
  return {
    胸: TEMPLATES.胸.map((item) => ({ ...item })),
    背: TEMPLATES.背.map((item) => ({ ...item })),
    腿: TEMPLATES.腿.map((item) => ({ ...item })),
    肩: TEMPLATES.肩.map((item) => ({ ...item })),
  }
}

function asMode(value: unknown, fallback: ExerciseMode): ExerciseMode {
  return typeof value === 'string' && MODES.has(value as ExerciseMode) ? (value as ExerciseMode) : fallback
}

function parsePlanExercise(raw: unknown): PlanExercise | null {
  if (!raw || typeof raw !== 'object') return null
  const item = raw as Record<string, unknown>
  const name = typeof item.name === 'string' ? item.name.trim() : ''
  if (!name) return null
  const library = findLibraryExercise(name)
  const restRaw = Number(item.restSeconds)
  const setRaw = Number(item.setCount)
  const rirRaw = Number(item.rir)
  return {
    name,
    equipment: typeof item.equipment === 'string' ? item.equipment : '',
    mode: asMode(item.mode, library?.mode ?? 'machine'),
    ...(Number.isFinite(restRaw) && restRaw > 0 ? { restSeconds: Math.round(restRaw) } : library ? { restSeconds: library.restSeconds } : {}),
    ...(Number.isFinite(setRaw) && setRaw >= 1 ? { setCount: Math.min(8, Math.round(setRaw)) } : {}),
    ...(Number.isFinite(rirRaw) && rirRaw >= 0 ? { rir: Math.round(rirRaw) } : {}),
  }
}

export function parseTemplates(raw: unknown): PlanTemplates {
  const defaults = defaultTemplates()
  if (!raw || typeof raw !== 'object') return defaults
  const item = raw as Record<string, unknown>
  const next = { ...defaults }
  for (const group of PLAN_GROUPS) {
    if (!Array.isArray(item[group])) continue
    const parsed = item[group].map(parsePlanExercise).filter((entry): entry is PlanExercise => entry !== null)
    if (parsed.length > 0) next[group] = parsed
  }
  return next
}

export function emptySet(rir: number | null = 2): WorkoutSet {
  return { weightKg: 0, reps: 0, rir, completed: false }
}

export function createExercise(template: TemplateExercise, previous?: Exercise): Exercise {
  const setCount = Math.max(1, template.setCount ?? 3)
  const rir = template.rir ?? 2
  const sets =
    previous && previous.sets.length > 0
      ? previous.sets.map((set) => ({
          weightKg: set.weightKg,
          reps: set.reps,
          rir: set.rir ?? rir,
          completed: false,
        }))
      : Array.from({ length: setCount }, () => emptySet(rir))

  const restSeconds =
    typeof previous?.restSeconds === 'number' && previous.restSeconds > 0
      ? previous.restSeconds
      : template.restSeconds

  return {
    id: uid('ex'),
    name: template.name,
    equipment: template.equipment,
    mode: template.mode,
    sets,
    ...(typeof restSeconds === 'number' && restSeconds > 0 ? { restSeconds } : {}),
  }
}

export function createWorkoutFromTemplate(
  muscleGroup: Exclude<MuscleGroup, '其他'>,
  previousByKey: Map<string, Exercise>,
  keyFn: (name: string, equipment: string) => string,
  templates: PlanTemplates = TEMPLATES,
): Workout {
  const date = todayIsoDate()
  const plan = templates[muscleGroup] ?? TEMPLATES[muscleGroup]
  return {
    id: uid(`w-${date}-${muscleGroup}`),
    date,
    muscleGroup,
    durationMinutes: 0,
    cardioNote: DEFAULT_CARDIO_NOTE,
    bodyWeightKg: null,
    notes: '正式组建议 RIR 2–3，保留余力。',
    exercises: plan.map((template) =>
      createExercise(template, previousByKey.get(keyFn(template.name, template.equipment))),
    ),
    kind: 'strength',
    startedAt: new Date().toISOString(),
    endedAt: null,
    watch: null,
    autoClosed: false,
    autoCloseReason: null,
  }
}

export function createBlankWorkout(muscleGroup: MuscleGroup = '其他'): Workout {
  const date = todayIsoDate()
  return {
    id: uid(`w-${date}-${muscleGroup}`),
    date,
    muscleGroup,
    durationMinutes: 0,
    cardioNote: '',
    bodyWeightKg: null,
    notes: '',
    exercises: [],
    kind: 'strength',
    startedAt: new Date().toISOString(),
  }
}

export function planExerciseFromLibrary(name: string): PlanExercise | null {
  const found = findLibraryExercise(name)
  if (!found) return null
  return {
    name: found.name,
    equipment: found.equipment,
    mode: found.mode,
    restSeconds: found.restSeconds,
    setCount: found.restSeconds >= 150 ? 4 : 3,
    rir: 2,
  }
}
