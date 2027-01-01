import { describe, expect, it } from 'vitest'
import type { FoodEntry, Workout } from '../types'
import {
  buildEnergyBalance,
  buildNutritionGuidance,
  defaultNutritionSettings,
  estimateWorkoutKcal,
  mifflinStJeorBmr,
  parseNutritionState,
  portionMacros,
  recordedWorkoutKcal,
  resolveExerciseBurn,
  sumMacros,
  tdeeFromBmr,
} from './nutrition'

const CHICKEN: FoodEntry = {
  id: 'e1',
  presetId: 'food-chicken',
  name: '鸡胸肉',
  grams: 150,
  kcalPer100g: 165,
  proteinPer100g: 31,
  carbsPer100g: 0,
  fatPer100g: 3.6,
}

const RICE: FoodEntry = {
  id: 'e2',
  presetId: 'food-rice',
  name: '熟米饭',
  grams: 200,
  kcalPer100g: 116,
  proteinPer100g: 2.6,
  carbsPer100g: 25.9,
  fatPer100g: 0.3,
}

const STRENGTH: Workout = {
  id: 'w-strength',
  date: '2026-12-22',
  muscleGroup: '胸',
  durationMinutes: 50,
  cardioNote: '',
  bodyWeightKg: 70,
  notes: '',
  exercises: [
    {
      id: 'ex-1',
      name: '杠铃卧推',
      equipment: '',
      mode: 'barbell',
      sets: [{ weightKg: 60, reps: 8, rir: 2, completed: true }],
    },
  ],
}

const CARDIO: Workout = {
  id: 'w-cardio',
  date: '2026-12-22',
  muscleGroup: '其他',
  durationMinutes: 30,
  cardioNote: '',
  bodyWeightKg: 70,
  notes: '',
  exercises: [],
  kind: 'cardio',
  cardio: {
    activity: 'treadmill',
    durationMinutes: 30,
    inclinePercent: null,
    paceMinPerKm: null,
    speedKmh: null,
    distanceKm: 4,
    avgHr: 140,
    activeKcal: 280,
  },
}

describe('food calorie and macro math', () => {
  it('scales per-100g values by grams', () => {
    expect(portionMacros(CHICKEN)).toEqual({
      kcal: 247.5,
      protein: 46.5,
      carbs: 0,
      fat: 5.4,
    })
  })

  it('sums today intake across entries', () => {
    const totals = sumMacros([CHICKEN, RICE])
    expect(totals.kcal).toBe(479.5)
    expect(totals.protein).toBe(51.7)
    expect(totals.carbs).toBe(51.8)
    expect(totals.fat).toBe(6)
  })
})

describe('expenditure and deficit math', () => {
  it('computes Mifflin-St Jeor BMR and TDEE', () => {
    expect(mifflinStJeorBmr({ weightKg: 70, heightCm: 175, age: 30, sex: 'male' })).toBe(1649)
    expect(tdeeFromBmr(1649, 'light')).toBe(2267)
  })

  it('prefers recorded cardio kcal and estimates strength when kcal is missing', () => {
    expect(recordedWorkoutKcal(CARDIO)).toBe(280)
    expect(recordedWorkoutKcal(STRENGTH)).toBeNull()
    expect(estimateWorkoutKcal(STRENGTH, 70)).toBe(280)
  })

  it('uses Apple Health active energy when it exceeds logged workout burn', () => {
    const burn = resolveExerciseBurn({
      date: '2026-12-22',
      workouts: [CARDIO],
      healthLogs: [
        {
          date: '2026-12-22',
          sleepHours: null,
          deepSleepMinutes: null,
          remSleepMinutes: null,
          awakeMinutes: null,
          restingHr: null,
          hrv: null,
          respiratoryRate: null,
          spo2: null,
          steps: 9000,
          activeKcal: 520,
          exerciseMinutes: 40,
          mindfulMinutes: null,
          energy: null,
          morningWeightKg: null,
          vo2Max: null,
        },
      ],
      overrideKcal: null,
      weightKg: 70,
    })
    expect(burn.kcal).toBe(520)
    expect(burn.source).toBe('health')
  })

  it('honors a manual exercise burn override and computes deficit', () => {
    const settings = {
      ...defaultNutritionSettings(),
      baseExpenditureOverride: 2200,
      goalMode: 'cut' as const,
      targetDeltaKcal: 400,
    }
    const balance = buildEnergyBalance({
      date: '2026-12-22',
      foodLogs: [{ date: '2026-12-22', entries: [CHICKEN, RICE] }],
      settings,
      measurements: [],
      healthLogs: [],
      workouts: [CARDIO],
      energyOverrides: [{ date: '2026-12-22', exerciseBurnKcal: 300 }],
    })
    expect(balance.intakeKcal).toBe(480)
    expect(balance.exercise.kcal).toBe(300)
    expect(balance.exercise.source).toBe('manual')
    expect(balance.expenditureKcal).toBe(2500)
    expect(balance.deficitKcal).toBe(2020)
  })
})

describe('cut / maintain / bulk guidance', () => {
  const baseBalance = {
    intakeKcal: 1800,
    macros: { kcal: 1800, protein: 140, carbs: 160, fat: 50 },
    baseKcal: 2200,
    baseSource: 'override' as const,
    exercise: { kcal: 200, source: 'recorded' as const, estimated: false, label: '来自训练记录中的热量' },
    expenditureKcal: 2400,
    deficitKcal: 600,
  }

  it('marks a cut day on track when the deficit is near target', () => {
    const guidance = buildNutritionGuidance({
      goalMode: 'cut',
      targetDeltaKcal: 400,
      balance: { ...baseBalance, deficitKcal: 420, intakeKcal: 1980 },
      proteinTarget: 140,
      dayKind: 'training',
    })
    expect(guidance.status).toBe('on_track')
    expect(guidance.advice).toContain('减脂')
  })

  it('warns when a cut deficit is too large', () => {
    const guidance = buildNutritionGuidance({
      goalMode: 'cut',
      targetDeltaKcal: 400,
      balance: { ...baseBalance, deficitKcal: 650, intakeKcal: 1750 },
      proteinTarget: 140,
      dayKind: 'rest',
    })
    expect(guidance.status).toBe('too_large')
    expect(guidance.badge).toContain('缺口偏大')
  })

  it('flags bulk days that fail to reach the surplus target', () => {
    const guidance = buildNutritionGuidance({
      goalMode: 'bulk',
      targetDeltaKcal: 250,
      balance: { ...baseBalance, intakeKcal: 2300, deficitKcal: 100, macros: { ...baseBalance.macros, kcal: 2300 } },
      proteinTarget: 150,
      dayKind: 'training',
    })
    expect(guidance.status).toBe('over_target')
    expect(guidance.advice).toContain('训练后')
  })

  it('treats maintain as on track inside a 250 kcal band', () => {
    const guidance = buildNutritionGuidance({
      goalMode: 'maintain',
      targetDeltaKcal: 0,
      balance: { ...baseBalance, intakeKcal: 2350, deficitKcal: 50, macros: { ...baseBalance.macros, kcal: 2350, protein: 130 } },
      proteinTarget: 120,
      dayKind: 'rest',
    })
    expect(guidance.status).toBe('on_track')
    expect(guidance.badge).toContain('维持')
  })
})

describe('nutrition persistence defaults', () => {
  it('seeds generic food and supplement presets without personal data', () => {
    const seeded = parseNutritionState({}, true)
    expect(seeded.foodPresets.some((item) => item.name === '鸡胸肉(生重)')).toBe(true)
    expect(seeded.supplementItems.some((item) => item.name === '肌酸')).toBe(true)
    expect(seeded.supplementItems.every((item) => item.category === 'supplement')).toBe(true)
    expect(seeded.nutrition.weightKg).toBeNull()
    expect(JSON.stringify(seeded)).not.toMatch(/处方|诊断/)
  })

  it('includes accurate catalog data for the default meal foods', () => {
    const foods = parseNutritionState({}, true).foodPresets
    for (const name of ['西兰花', '南瓜籽', '土豆', '绿叶菜', '鱼柳', '巴旦木', '红薯(生重)', '燕麦(干)', '脱脂奶', '全蛋', '鸡胸肉(生重)', '老豆腐', '橄榄油']) {
      const item = foods.find((food) => food.name === name)
      expect(item, name).toBeTruthy()
      expect(item!.kcalPer100g).toBeGreaterThan(0)
    }
  })

  it('migrates untouched v18 supplement defaults and keeps custom lists', () => {
    const migrated = parseNutritionState({
      supplementItems: [
        { id: 'supp-fish-oil', name: '鱼油', category: 'supplement', dose: '1粒', slot: 'morning', mealGroup: 'breakfast' },
        { id: 'supp-coq10', name: '辅酶Q10', category: 'supplement', dose: '150mg', slot: 'morning', mealGroup: 'breakfast' },
        { id: 'supp-b-complex', name: '复合维生素B', category: 'supplement', dose: '1粒', slot: 'morning', mealGroup: 'breakfast' },
        { id: 'supp-vit-c', name: '维生素C', category: 'supplement', dose: '0.1g', slot: 'morning', mealGroup: 'breakfast' },
        { id: 'supp-curcumin', name: '姜黄素+黑胡椒', category: 'supplement', dose: '2粒', slot: 'preworkout', mealGroup: 'lunch' },
        { id: 'supp-creatine', name: '一水肌酸', category: 'supplement', dose: '3g', slot: 'postworkout', mealGroup: 'evening', trainingOnly: true },
        { id: 'supp-cal-mag-d3', name: '钙镁D3', category: 'supplement', dose: '2粒', slot: 'evening', mealGroup: 'evening' },
      ],
    })
    expect(migrated.supplementItems.some((item) => item.name === 'α-硫辛酸')).toBe(true)
    expect(migrated.supplementItems.find((item) => item.id === 'supp-creatine')?.mealGroup).toBe('lunch')
    const custom = parseNutritionState({
      supplementItems: [{ id: 'supp-custom', name: '自选补剂', category: 'supplement', dose: '', slot: 'any' }],
    })
    expect(custom.supplementItems).toHaveLength(1)
    expect(custom.supplementItems[0]?.name).toBe('自选补剂')
  })
})
