import type { Exercise, ExerciseMode, MuscleGroup, Workout, WorkoutSet } from '../types'
import { todayIsoDate, uid } from './ids'

export interface TemplateExercise {
  name: string
  equipment: string
  mode: ExerciseMode
}

export const TEMPLATES: Record<Exclude<MuscleGroup, '其他'>, TemplateExercise[]> = {
  胸: [
    { name: '杠铃卧推', equipment: '', mode: 'barbell' },
    { name: '上斜哑铃卧推', equipment: '', mode: 'dumbbell_single' },
    { name: '龙门架夹胸', equipment: '', mode: 'machine' },
    { name: '蝴蝶机', equipment: '', mode: 'machine' },
  ],
  背: [
    { name: '自重引体', equipment: '', mode: 'bodyweight' },
    { name: '坐姿划船', equipment: '新器械', mode: 'machine' },
    { name: '高位下拉', equipment: '', mode: 'machine' },
    { name: '反向蝴蝶机', equipment: '', mode: 'machine' },
  ],
  肩: [
    { name: '哑铃推举', equipment: '', mode: 'dumbbell_single' },
    { name: '哑铃侧平举', equipment: '', mode: 'dumbbell_single' },
    { name: '绳索面拉', equipment: '', mode: 'machine' },
  ],
  腿: [
    { name: '杠铃深蹲', equipment: '', mode: 'barbell' },
    { name: '腿举', equipment: '', mode: 'machine' },
    { name: '腿弯举', equipment: '', mode: 'machine' },
    { name: '提踵', equipment: '', mode: 'machine' },
  ],
}

export function emptySet(): WorkoutSet {
  return { weightKg: 0, reps: 0, rir: 2, completed: false }
}

export function createExercise(template: TemplateExercise, previous?: Exercise): Exercise {
  const sets =
    previous && previous.sets.length > 0
      ? previous.sets.map((set) => ({
          weightKg: set.weightKg,
          reps: set.reps,
          rir: set.rir,
          completed: false,
        }))
      : [emptySet(), emptySet(), emptySet()]

  return {
    id: uid('ex'),
    name: template.name,
    equipment: template.equipment,
    mode: template.mode,
    sets,
    ...(typeof previous?.restSeconds === 'number' && previous.restSeconds > 0
      ? { restSeconds: previous.restSeconds }
      : {}),
  }
}

export function createWorkoutFromTemplate(
  muscleGroup: Exclude<MuscleGroup, '其他'>,
  previousByKey: Map<string, Exercise>,
  keyFn: (name: string, equipment: string) => string,
): Workout {
  const date = todayIsoDate()
  return {
    id: uid(`w-${date}-${muscleGroup}`),
    date,
    muscleGroup,
    durationMinutes: 0,
    cardioNote: '',
    bodyWeightKg: null,
    notes: '',
    exercises: TEMPLATES[muscleGroup].map((template) =>
      createExercise(template, previousByKey.get(keyFn(template.name, template.equipment))),
    ),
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
  }
}
