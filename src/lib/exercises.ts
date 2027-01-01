import type { ExerciseLibraryGroup, ExerciseMode, RestTierId } from '../types'

export interface LibraryExercise {
  id: string
  name: string
  group: ExerciseLibraryGroup
  equipment: string
  mode: ExerciseMode
  restSeconds: number
  restTier: RestTierId
  restLabel: string
  aliases: string[]
}

const TIER_LABELS: Record<RestTierId, string> = {
  lower_heavy: '重型复合',
  upper_compound: '上肢复合',
  machine_medium: '中等复合',
  isolation: '孤立动作',
  cardio: '有氧连续',
  fallback: '未识别动作',
}

function item(
  id: string,
  name: string,
  group: ExerciseLibraryGroup,
  mode: ExerciseMode,
  restSeconds: number,
  restTier: RestTierId,
  equipment = '',
  aliases: string[] = [],
): LibraryExercise {
  return {
    id,
    name,
    group,
    equipment,
    mode,
    restSeconds,
    restTier,
    restLabel: TIER_LABELS[restTier],
    aliases,
  }
}

export const EXERCISE_LIBRARY: LibraryExercise[] = [
  item('chest-bb-bench', '杠铃卧推', '胸', 'barbell', 150, 'upper_compound', '', [
    '平板卧推',
    '卧推',
    '平板杠铃卧推',
    '杠铃平板卧推',
  ]),
  item('chest-bb-incline', '上斜杠铃卧推', '胸', 'barbell', 150, 'upper_compound', '', ['上斜卧推', '杠铃上斜卧推']),
  item('chest-bb-decline', '下斜杠铃卧推', '胸', 'barbell', 150, 'upper_compound', '', ['下斜卧推', '杠铃下斜卧推']),
  item('chest-db-incline', '上斜哑铃卧推', '胸', 'dumbbell_single', 120, 'upper_compound', '', ['上斜哑铃']),
  item('chest-db-flat', '平板哑铃卧推', '胸', 'dumbbell_single', 120, 'upper_compound', '', ['哑铃卧推']),
  item('chest-db-fly', '哑铃飞鸟', '胸', 'dumbbell_single', 60, 'isolation', '', ['飞鸟']),
  item('chest-cable-fly', '龙门架夹胸', '胸', 'machine', 60, 'isolation', '', ['绳索夹胸', '夹胸', '龙门架绳索夹胸']),
  item('chest-pec-deck', '蝴蝶机夹胸', '胸', 'machine', 60, 'isolation', '', ['蝴蝶机', '夹胸机']),
  item('chest-machine-press', '器械推胸', '胸', 'machine', 90, 'machine_medium', '', ['坐姿推胸']),
  item('chest-pushup', '俯卧撑', '胸', 'bodyweight', 90, 'machine_medium'),
  item('chest-dips', '双杠臂屈伸', '胸', 'bodyweight', 120, 'upper_compound', '', ['双杠臂屈伸（胸）', '臂屈伸']),

  item('back-pullup', '自重引体向上', '背', 'bodyweight', 150, 'upper_compound', '', [
    '引体向上',
    '自重引体',
    '引体',
    '中立握引体向上',
    '对握引体向上',
  ]),
  item('back-weighted-pullup', '负重引体向上', '背', 'bodyweight', 150, 'upper_compound', '', [
    '负重引体',
    '中立握负重引体向上',
    '对握负重引体向上',
  ]),
  item('back-lat-pulldown', '高位下拉', '背', 'machine', 90, 'machine_medium', '', ['下拉']),
  item('back-seated-row', '坐姿划船', '背', 'machine', 120, 'upper_compound', '', ['坐姿绳索划船']),
  item('back-bb-row', '杠铃划船', '背', 'barbell', 150, 'upper_compound', '', [
    '俯身划船',
    '杠铃俯身划船',
    '俯身杠铃划船',
  ]),
  item('back-db-row', '单臂哑铃划船', '背', 'dumbbell_single', 120, 'upper_compound', '', ['哑铃划船']),
  item('back-tbar-row', 'T杠划船', '背', 'barbell', 150, 'upper_compound'),
  item('back-reverse-pec', '反向蝴蝶机', '背', 'machine', 60, 'isolation', '', ['反向飞鸟机', '后束']),
  item('back-straight-arm', '直臂下压', '背', 'machine', 60, 'isolation', '', ['直臂绳索下压']),
  item('back-hyperextension', '山羊挺身', '背', 'bodyweight', 75, 'isolation', '', ['罗马椅挺身']),
  item('back-deadlift', '硬拉', '背', 'barbell', 180, 'lower_heavy', '', ['传统硬拉']),
  item('back-rdl', '罗马尼亚硬拉', '背', 'barbell', 180, 'lower_heavy', '', ['RDL']),
  item('back-assisted-pullup', '辅助引体向上', '背', 'machine', 90, 'machine_medium', '', ['助力引体']),

  item('legs-bb-squat', '杠铃深蹲', '腿', 'barbell', 180, 'lower_heavy', '', [
    '深蹲',
    '颈后深蹲',
    '杠铃颈后深蹲',
    '颈后杠铃深蹲',
  ]),
  item('legs-front-squat', '前蹲', '腿', 'barbell', 180, 'lower_heavy', '', ['杠铃前蹲']),
  item('legs-leg-press', '倒蹬腿举', '腿', 'machine', 180, 'lower_heavy', '', [
    '腿举',
    '倒蹬',
    '45°腿举',
    '45度腿举',
    '45°倒蹬',
    '45度倒蹬',
  ]),
  item('legs-hack-squat', '哈克深蹲', '腿', 'machine', 180, 'lower_heavy'),
  item('legs-seated-curl', '坐姿腿弯举', '腿', 'machine', 90, 'machine_medium', '', ['腿弯举']),
  item('legs-lying-curl', '俯卧腿弯举', '腿', 'machine', 90, 'machine_medium', '', ['躺姿腿弯举']),
  item('legs-extension', '坐姿腿屈伸', '腿', 'machine', 90, 'machine_medium', '', ['腿屈伸']),
  item('legs-standing-calf', '站姿提踵', '腿', 'machine', 60, 'isolation', '', ['提踵']),
  item('legs-seated-calf', '坐姿提踵', '腿', 'machine', 60, 'isolation'),
  item('legs-lunge', '箭步蹲', '腿', 'dumbbell_single', 150, 'lower_heavy', '', ['弓步蹲']),
  item('legs-bulgarian', '保加利亚分腿蹲', '腿', 'dumbbell_single', 180, 'lower_heavy', '', ['分腿蹲']),
  item('legs-hip-thrust', '臀桥', '腿', 'barbell', 150, 'lower_heavy', '', ['臀推', '杠铃臀推']),
  item('legs-abduction', '髋外展', '腿', 'machine', 60, 'isolation', '', ['坐姿髋外展']),
  item('legs-adduction', '髋内收', '腿', 'machine', 60, 'isolation'),

  item('shoulders-db-press', '哑铃推举', '肩', 'dumbbell_single', 120, 'upper_compound', '', [
    '哑铃推肩',
    '坐姿哑铃推肩',
    '坐姿哑铃推举',
  ]),
  item('shoulders-bb-press', '杠铃推举', '肩', 'barbell', 150, 'upper_compound', '', ['站姿推举', '实力推']),
  item('shoulders-lateral', '哑铃侧平举', '肩', 'dumbbell_single', 60, 'isolation', '', ['侧平举']),
  item('shoulders-cable-lateral', '绳索侧平举', '肩', 'machine', 60, 'isolation'),
  item('shoulders-front-raise', '哑铃前平举', '肩', 'dumbbell_single', 60, 'isolation', '', ['前平举']),
  item('shoulders-face-pull', '绳索面拉', '肩', 'machine', 75, 'isolation', '', ['面拉']),
  item('shoulders-rear-fly', '俯身反向飞鸟', '肩', 'dumbbell_single', 60, 'isolation', '', ['反向飞鸟', '俯身飞鸟']),
  item('shoulders-arnold', '阿诺德推举', '肩', 'dumbbell_single', 120, 'upper_compound'),
  item('shoulders-machine-press', '器械推肩', '肩', 'machine', 90, 'machine_medium'),

  item('arms-db-curl', '哑铃弯举', '手臂', 'dumbbell_single', 75, 'isolation', '', ['二头弯举']),
  item('arms-bb-curl', '杠铃弯举', '手臂', 'barbell', 75, 'isolation'),
  item('arms-hammer', '锤式弯举', '手臂', 'dumbbell_single', 75, 'isolation'),
  item('arms-cable-curl', '绳索弯举', '手臂', 'machine', 75, 'isolation'),
  item('arms-pushdown', '绳索三头下压', '手臂', 'machine', 60, 'isolation', '', ['三头下压', '下压']),
  item('arms-skullcrusher', '仰卧臂屈伸', '手臂', 'barbell', 75, 'isolation', '', ['碎颅者']),
  item('arms-overhead-ext', '过头臂屈伸', '手臂', 'dumbbell_single', 75, 'isolation', '', ['颈后臂屈伸']),
  item('arms-kickback', '哑铃臂屈伸', '手臂', 'dumbbell_single', 60, 'isolation'),

  item('core-crunch', '卷腹', '核心', 'bodyweight', 60, 'isolation'),
  item('core-plank', '平板支撑', '核心', 'bodyweight', 60, 'isolation', '', ['平板']),
  item('core-hanging-leg', '悬垂举腿', '核心', 'bodyweight', 75, 'isolation', '', ['举腿']),
  item('core-russian-twist', '俄罗斯转体', '核心', 'bodyweight', 60, 'isolation'),
  item('core-dead-bug', '死虫', '核心', 'bodyweight', 60, 'isolation'),
  item('core-ab-wheel', '健腹轮', '核心', 'bodyweight', 75, 'isolation'),
  item('core-cable-crunch', '绳索卷腹', '核心', 'machine', 60, 'isolation'),

  item('cardio-incline-walk', '坡度快走', '有氧', 'bodyweight', 45, 'cardio', '', ['坡度走', '快走']),
  item('cardio-treadmill-walk', '跑步机快走', '有氧', 'bodyweight', 45, 'cardio', '', ['跑步机']),
  item('cardio-elliptical', '椭圆机', '有氧', 'machine', 45, 'cardio'),
  item('cardio-bike', '动感单车', '有氧', 'machine', 45, 'cardio', '', ['单车', '健身车']),
  item('cardio-rower', '划船机', '有氧', 'machine', 45, 'cardio'),
  item('cardio-stair', '爬楼机', '有氧', 'machine', 45, 'cardio'),
]

export function normalizeSearch(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, '')
}

export function searchLibrary(
  query: string,
  group: ExerciseLibraryGroup | '全部' = '全部',
): LibraryExercise[] {
  const needle = normalizeSearch(query)
  return EXERCISE_LIBRARY.filter((exercise) => {
    if (group !== '全部' && exercise.group !== group) return false
    if (!needle) return true
    const haystack = [exercise.name, exercise.group, exercise.equipment, ...exercise.aliases]
      .map(normalizeSearch)
      .join('|')
    return haystack.includes(needle)
  })
}

export function findLibraryExercise(name: string): LibraryExercise | undefined {
  const needle = normalizeSearch(name)
  if (!needle) return undefined
  const byName = EXERCISE_LIBRARY.find((exercise) => normalizeSearch(exercise.name) === needle)
  if (byName) return byName
  return EXERCISE_LIBRARY.find((exercise) =>
    exercise.aliases.some((alias) => normalizeSearch(alias) === needle),
  )
}

/** Canonical library name for matching; unknown names stay trimmed originals. */
export function canonicalExerciseName(name: string): string {
  return findLibraryExercise(name)?.name ?? name.trim()
}
