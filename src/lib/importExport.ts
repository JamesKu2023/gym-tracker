import type {
  DailyState,
  Exercise,
  ExerciseMode,
  ExportPayload,
  MuscleGroup,
  Workout,
  WorkoutSet,
} from '../types'
import { parseCardioMetrics } from './cardio'
import { hasDailyPayload, parseDailyState } from './daily'
import { parseWatchWorkout, parseWatchWorkouts } from './watchWorkouts'
import { normalizeWorkout, workoutKind } from './workoutKind'

const MUSCLE_GROUPS = new Set<MuscleGroup>(['胸', '背', '肩', '腿', '其他'])
const MODES = new Set<ExerciseMode>(['barbell', 'dumbbell_single', 'machine', 'bodyweight'])

export class ImportError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ImportError'
  }
}

function asNumber(value: unknown, fallback = 0): number {
  const n = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(n) ? n : fallback
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback
}

function parseSet(raw: unknown): WorkoutSet {
  const item = (raw ?? {}) as Record<string, unknown>
  const rirRaw = item.rir
  return {
    weightKg: asNumber(item.weightKg, 0),
    reps: asNumber(item.reps, 0),
    rir: rirRaw === null || rirRaw === undefined || rirRaw === '' ? null : asNumber(rirRaw, 0),
    completed: Boolean(item.completed),
    ...(typeof item.completedAt === 'string' && item.completedAt.trim()
      ? { completedAt: item.completedAt.trim() }
      : {}),
  }
}

function parseExercise(raw: unknown, index: number): Exercise {
  const item = (raw ?? {}) as Record<string, unknown>
  const mode = asString(item.mode, 'barbell') as ExerciseMode
  if (!MODES.has(mode)) {
    throw new ImportError(`第 ${index + 1} 个动作的 mode 无效`)
  }
  const sets = Array.isArray(item.sets) ? item.sets.map(parseSet) : []
  const restRaw = item.restSeconds
  const restSeconds =
    restRaw === null || restRaw === undefined || restRaw === ''
      ? undefined
      : asNumber(restRaw, 0)
  return {
    id: asString(item.id, `ex-${index + 1}`),
    name: asString(item.name).trim(),
    equipment: asString(item.equipment),
    mode,
    sets,
    ...(typeof restSeconds === 'number' && restSeconds > 0 ? { restSeconds: Math.round(restSeconds) } : {}),
  }
}

function parseWorkout(raw: unknown, index: number): Workout {
  const item = (raw ?? {}) as Record<string, unknown>
  const id = asString(item.id).trim()
  if (!id) throw new ImportError(`第 ${index + 1} 条训练缺少 id`)
  const date = asString(item.date).trim()
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new ImportError(`训练 ${id} 的日期格式应为 YYYY-MM-DD`)
  }
  const muscleGroup = asString(item.muscleGroup, '其他') as MuscleGroup
  if (!MUSCLE_GROUPS.has(muscleGroup)) {
    throw new ImportError(`训练 ${id} 的 muscleGroup 无效`)
  }
  const bodyWeightRaw = item.bodyWeightKg
  const exercises = Array.isArray(item.exercises)
    ? item.exercises.map((exercise, exerciseIndex) => parseExercise(exercise, exerciseIndex))
    : []
  if (exercises.some((exercise) => !exercise.name)) {
    throw new ImportError(`训练 ${id} 存在未命名动作`)
  }
  return normalizeWorkout({
    id,
    date,
    muscleGroup,
    durationMinutes: asNumber(item.durationMinutes, 0),
    cardioNote: asString(item.cardioNote),
    bodyWeightKg:
      bodyWeightRaw === null || bodyWeightRaw === undefined || bodyWeightRaw === ''
        ? null
        : asNumber(bodyWeightRaw, 0),
    notes: asString(item.notes),
    exercises,
    kind: item.kind === 'cardio' ? 'cardio' : 'strength',
    cardio: parseCardioMetrics(item.cardio),
    startedAt: asString(item.startedAt) || null,
    firstSetStartedAt: asString(item.firstSetStartedAt) || null,
    endedAt: asString(item.endedAt) || null,
    watch: parseWatchWorkout(item.watch, date),
    autoClosed: Boolean(item.autoClosed),
    autoCloseReason:
      item.autoCloseReason === 'complete' ||
      item.autoCloseReason === 'idle' ||
      item.autoCloseReason === 'next_day'
        ? item.autoCloseReason
        : null,
  })
}

export function parseImportJson(text: string): ExportPayload {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new ImportError('JSON 无法解析，请检查格式')
  }
  if (!parsed || typeof parsed !== 'object') {
    throw new ImportError('JSON 根节点必须是对象')
  }
  const payload = parsed as Record<string, unknown>
  if (payload.version !== 1) {
    throw new ImportError('仅支持 version: 1 的导出文件')
  }
  if (!Array.isArray(payload.workouts)) {
    throw new ImportError('缺少 workouts 数组')
  }
  const result: ExportPayload = {
    version: 1,
    exportedAt: asString(payload.exportedAt, new Date().toISOString()),
    workouts: payload.workouts.map((workout, index) => parseWorkout(workout, index)),
  }
  if (hasDailyPayload(payload)) {
    const daily = parseDailyState(payload, false)
    if (payload.habits !== undefined) result.habits = daily.habits
    if (payload.dailyLogs !== undefined) result.dailyLogs = daily.dailyLogs
    if (payload.measurements !== undefined) result.measurements = daily.measurements
    if (payload.goals !== undefined) result.goals = daily.goals
    if (payload.healthLogs !== undefined) result.healthLogs = daily.healthLogs
    if (payload.foodPresets !== undefined) result.foodPresets = daily.foodPresets
    if (payload.foodLogs !== undefined) result.foodLogs = daily.foodLogs
    if (payload.supplementItems !== undefined) result.supplementItems = daily.supplementItems
    if (payload.supplementLogs !== undefined) result.supplementLogs = daily.supplementLogs
    if (payload.nutrition !== undefined) result.nutrition = daily.nutrition
    if (payload.energyOverrides !== undefined) result.energyOverrides = daily.energyOverrides
    if (payload.mealPresets !== undefined) result.mealPresets = daily.mealPresets
    if (payload.mealDayLogs !== undefined) result.mealDayLogs = daily.mealDayLogs
    if (payload.waterLogs !== undefined) result.waterLogs = daily.waterLogs
    if (payload.bowelLogs !== undefined) result.bowelLogs = daily.bowelLogs
    if (payload.scheduleLogs !== undefined) result.scheduleLogs = daily.scheduleLogs
  }
  if (payload.watchWorkouts !== undefined) {
    result.watchWorkouts = parseWatchWorkouts(payload.watchWorkouts)
  }
  return result
}

function sortWorkouts(workouts: Workout[]): Workout[] {
  return [...workouts].sort((a, b) => {
    const dateCmp = b.date.localeCompare(a.date)
    return dateCmp !== 0 ? dateCmp : b.id.localeCompare(a.id)
  })
}

export function workoutDateGroupKey(
  workout: Pick<Workout, 'date' | 'muscleGroup' | 'kind' | 'id' | 'cardio'>,
): string {
  if (workoutKind(workout) === 'cardio') {
    return `${workout.date}|cardio|${workout.cardio?.activity ?? 'other'}|${workout.id}`
  }
  return `${workout.date}|${workout.muscleGroup}`
}

export function mergeWorkoutsById(
  existing: Workout[],
  incoming: Workout[],
): { workouts: Workout[]; added: number; skipped: number } {
  return smartMergeWorkouts(existing, incoming)
}

export function smartMergeWorkouts(
  existing: Workout[],
  incoming: Workout[],
): { workouts: Workout[]; added: number; skipped: number } {
  const map = new Map(existing.map((workout) => [workout.id, workout]))
  const dateGroups = new Set(existing.map((workout) => workoutDateGroupKey(workout)))
  let added = 0
  let skipped = 0
  for (const workout of incoming) {
    if (map.has(workout.id) || dateGroups.has(workoutDateGroupKey(workout))) {
      skipped += 1
      continue
    }
    map.set(workout.id, workout)
    dateGroups.add(workoutDateGroupKey(workout))
    added += 1
  }
  return { workouts: sortWorkouts([...map.values()]), added, skipped }
}

export function replaceWorkouts(incoming: Workout[]): Workout[] {
  const map = new Map<string, Workout>()
  for (const workout of incoming) map.set(workout.id, workout)
  return sortWorkouts([...map.values()])
}

export interface WorkoutCoverage {
  count: number
  startDate: string | null
  endDate: string | null
  label: string
}

export function workoutCoverage(workouts: Workout[]): WorkoutCoverage {
  if (workouts.length === 0) {
    return { count: 0, startDate: null, endDate: null, label: '共 0 次 · 暂无日期范围' }
  }
  const dates = workouts.map((workout) => workout.date).sort((a, b) => a.localeCompare(b))
  const startDate = dates[0] ?? null
  const endDate = dates[dates.length - 1] ?? null
  return {
    count: workouts.length,
    startDate,
    endDate,
    label: `共 ${workouts.length} 次 · ${startDate} 至 ${endDate}`,
  }
}

export function buildExportPayload(
  workouts: Workout[],
  exportedAt = new Date(),
  daily?: DailyState,
  watchWorkouts?: ExportPayload['watchWorkouts'],
): ExportPayload {
  const offsetMinutes = -exportedAt.getTimezoneOffset()
  const sign = offsetMinutes >= 0 ? '+' : '-'
  const abs = Math.abs(offsetMinutes)
  const hh = String(Math.floor(abs / 60)).padStart(2, '0')
  const mm = String(abs % 60).padStart(2, '0')
  const isoLocal = `${exportedAt.getFullYear()}-${String(exportedAt.getMonth() + 1).padStart(2, '0')}-${String(exportedAt.getDate()).padStart(2, '0')}T${String(exportedAt.getHours()).padStart(2, '0')}:${String(exportedAt.getMinutes()).padStart(2, '0')}:${String(exportedAt.getSeconds()).padStart(2, '0')}${sign}${hh}:${mm}`

  const payload: ExportPayload = {
    version: 1,
    exportedAt: isoLocal,
    workouts: workouts.map((workout) => ({
      ...workout,
      bodyWeightKg: workout.bodyWeightKg,
      exercises: workout.exercises.map((exercise) => ({
        ...exercise,
        sets: exercise.sets.map((set) => ({ ...set })),
      })),
    })),
  }
  if (daily) {
    payload.habits = daily.habits.map((item) => ({ ...item }))
    payload.dailyLogs = daily.dailyLogs.map((log) => ({
      ...log,
      checkedIds: [...log.checkedIds],
    }))
    payload.measurements = daily.measurements.map((item) => ({ ...item }))
    payload.goals = { ...daily.goals }
    payload.healthLogs = daily.healthLogs.map((item) => ({ ...item }))
    payload.foodPresets = daily.foodPresets.map((item) => ({ ...item }))
    payload.foodLogs = daily.foodLogs.map((log) => ({
      date: log.date,
      entries: log.entries.map((entry) => ({ ...entry })),
    }))
    payload.supplementItems = daily.supplementItems.map((item) => ({ ...item }))
    payload.supplementLogs = daily.supplementLogs.map((log) => ({
      date: log.date,
      checkedIds: [...log.checkedIds],
    }))
    payload.nutrition = { ...daily.nutrition }
    payload.energyOverrides = daily.energyOverrides.map((item) => ({ ...item }))
    payload.mealPresets = {
      breakfast: daily.mealPresets.breakfast.map((item) => ({ ...item })),
      lunchTraining: daily.mealPresets.lunchTraining.map((item) => ({ ...item })),
      lunchRest: daily.mealPresets.lunchRest.map((item) => ({ ...item })),
      dinnerTraining: daily.mealPresets.dinnerTraining.map((item) => ({ ...item })),
      dinnerRest: daily.mealPresets.dinnerRest.map((item) => ({ ...item })),
    }
    payload.mealDayLogs = daily.mealDayLogs.map((log) => ({
      date: log.date,
      breakfast: { checkedAt: log.breakfast.checkedAt, items: log.breakfast.items.map((item) => ({ ...item })) },
      lunch: { checkedAt: log.lunch.checkedAt, items: log.lunch.items.map((item) => ({ ...item })) },
      dinner: { checkedAt: log.dinner.checkedAt, items: log.dinner.items.map((item) => ({ ...item })) },
      snacks: log.snacks.map((snack) => ({
        checkedAt: snack.checkedAt,
        items: snack.items.map((item) => ({ ...item })),
      })),
    }))
    payload.waterLogs = daily.waterLogs.map((item) => ({ ...item }))
    payload.bowelLogs = daily.bowelLogs.map((log) => ({
      date: log.date,
      entries: log.entries.map((entry) => ({ ...entry })),
    }))
    payload.scheduleLogs = daily.scheduleLogs.map((item) => ({ ...item }))
  }
  if (watchWorkouts) {
    payload.watchWorkouts = watchWorkouts.map((item) => ({ ...item }))
  }
  return payload
}

export function downloadTextFile(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}

export function workoutsToCsv(workouts: Workout[]): string {
  const header = [
    'workoutId',
    'date',
    'muscleGroup',
    'durationMinutes',
    'cardioNote',
    'bodyWeightKg',
    'notes',
    'exerciseId',
    'exerciseName',
    'equipment',
    'mode',
    'setIndex',
    'weightKg',
    'reps',
    'rir',
    'completed',
  ]
  const rows = [header.join(',')]
  const escape = (value: string | number | boolean | null) => {
    const text = value === null || value === undefined ? '' : String(value)
    if (/[",\n]/.test(text)) return `"${text.replaceAll('"', '""')}"`
    return text
  }
  for (const workout of workouts) {
    for (const exercise of workout.exercises) {
      exercise.sets.forEach((set, index) => {
        rows.push(
          [
            workout.id,
            workout.date,
            workout.muscleGroup,
            workout.durationMinutes,
            workout.cardioNote,
            workout.bodyWeightKg,
            workout.notes,
            exercise.id,
            exercise.name,
            exercise.equipment,
            exercise.mode,
            index + 1,
            set.weightKg,
            set.reps,
            set.rir,
            set.completed,
          ]
            .map(escape)
            .join(','),
        )
      })
    }
  }
  return `\uFEFF${rows.join('\n')}`
}
