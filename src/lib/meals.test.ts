import { describe, expect, it } from 'vitest'
import { defaultDailyState } from './daily'
import {
  addBowelEntry,
  addWaterMl,
  buildMealReminderIcs,
  checklistProgress,
  defaultMealDayLog,
  defaultMealPresets,
  dueMealReminders,
  isV18DefaultMealPresets,
  migrateMealPresets,
  parseMealPresets,
  parseMealTimes,
  v18DefaultMealPresets,
  markWaterTarget,
  mealItemsForSlot,
  mealMacros,
  syncFoodLogsFromMeals,
} from './meals'
import { defaultFoodPresets, defaultNutritionSettings, resolveDynamicWeight } from './nutrition'

describe('meal presets', () => {
  const catalog = defaultFoodPresets()
  const presets = defaultMealPresets(catalog)

  it('uses the 10:00 / 14:00 / 17:30 default meal templates', () => {
    expect(presets.breakfast.map((item) => item.name)).toEqual(['燕麦(干)', '红薯(生重)', '全蛋', '脱脂奶', '巴旦木'])
    expect(presets.breakfast.find((item) => item.presetId === 'food-oats')?.grams).toBe(40)
    expect(presets.breakfast.find((item) => item.presetId === 'food-sweet-potato')?.grams).toBe(80)
    expect(presets.breakfast.find((item) => item.presetId === 'food-skim-milk')?.grams).toBe(200)
    expect(mealItemsForSlot(presets, 'lunch', 'training').map((item) => item.name)).toEqual([
      '鸡胸肉(生重)',
      '老豆腐',
      '西兰花',
      '橄榄油',
      '红薯(生重)',
      '南瓜籽',
    ])
    expect(mealItemsForSlot(presets, 'lunch', 'training').find((item) => item.presetId === 'food-chicken')?.grams).toBe(200)
    expect(mealItemsForSlot(presets, 'lunch', 'training').find((item) => item.presetId === 'food-sweet-potato')?.grams).toBe(150)
    expect(mealItemsForSlot(presets, 'lunch', 'rest').find((item) => item.presetId === 'food-sweet-potato')?.grams).toBe(100)
    expect(mealItemsForSlot(presets, 'dinner', 'training').map((item) => item.name)).toEqual([
      '土豆',
      '绿叶菜',
      '豆腐',
      '橄榄油',
      '鱼柳',
    ])
    expect(defaultMealPresets(catalog).breakfast.map((item) => item.id)).toEqual(
      presets.breakfast.map((item) => item.id),
    )
    expect(presets.breakfast[0]?.id).toBe('meal-breakfast-0-food-oats')
  })

  it('sums default training lunch calories and protein from grams', () => {
    const totals = mealMacros(presets.lunchTraining)
    expect(totals.kcal).toBeGreaterThan(500)
    expect(totals.protein).toBeGreaterThan(30)
  })
})

describe('water and bowel check-ins', () => {
  it('adds water and auto-stamps when the 3L target is reached', () => {
    const first = addWaterMl(undefined, '2027-01-01', 500, 3000, '08:10')
    expect(first.ml).toBe(500)
    expect(first.checkedAt).toBeNull()
    const done = markWaterTarget('2027-01-01', 3000, '19:00')
    expect(done.ml).toBe(3000)
    expect(done.checkedAt).toBe('19:00')
  })

  it('records a bowel check-in timestamp and optional second entry', () => {
    const first = addBowelEntry(undefined, '2027-01-01', '08:40', '正常')
    expect(first.entries).toHaveLength(1)
    expect(first.entries[0]?.time).toBe('08:40')
    const second = addBowelEntry(first, '2027-01-01', '20:10', '偏硬')
    expect(second.entries).toHaveLength(2)
  })
})

describe('meal check-in sync and reminders', () => {
  it('writes checked meal items into the food log for calorie totals', () => {
    const daily = defaultDailyState()
    const mealLog = defaultMealDayLog('2027-01-01', daily.mealPresets, 'training')
    mealLog.breakfast.checkedAt = '10:05'
    const foodLogs = syncFoodLogsFromMeals([], mealLog)
    expect(foodLogs[0]?.entries.length).toBe(mealLog.breakfast.items.length)
    expect(foodLogs[0]?.entries.every((entry) => entry.mealSlot === 'breakfast')).toBe(true)
  })

  it('shows a reminder only after meal time if that meal is still unchecked', () => {
    const daily = defaultDailyState()
    const mealLog = defaultMealDayLog('2027-01-01', daily.mealPresets, 'rest')
    const due = dueMealReminders({
      date: '2027-01-01',
      today: '2027-01-01',
      nowHm: '10:01',
      mealTimes: daily.nutrition.mealTimes,
      mealLog,
    })
    expect(due.map((item) => item.slot)).toEqual(['breakfast'])
    mealLog.breakfast.checkedAt = '10:05'
    expect(
      dueMealReminders({
        date: '2027-01-01',
        today: '2027-01-01',
        nowHm: '10:06',
        mealTimes: daily.nutrition.mealTimes,
        mealLog,
      }),
    ).toEqual([])
  })

  it('exports recurring calendar reminders for meals, lemon water, training, and sleep', () => {
    const ics = buildMealReminderIcs(defaultNutritionSettings().mealTimes, new Date('2027-01-01T08:00:00'))
    expect(ics).toContain('BEGIN:VCALENDAR')
    expect(ics).toContain('RRULE:FREQ=DAILY')
    expect(ics).toContain('早餐提醒')
    expect(ics).toContain('第一杯柠檬水')
    expect(ics).toContain('午餐提醒')
    expect(ics).toContain('第二杯柠檬水')
    expect(ics).toContain('力量训练提醒')
    expect(ics).toContain('晚餐提醒')
    expect(ics).toContain('准备睡觉')
    expect(ics).toContain('T100000')
    expect(ics).toContain('T110000')
    expect(ics).toContain('T140000')
    expect(ics).toContain('T150000')
    expect(ics).toContain('T153000')
    expect(ics).toContain('T173000')
    expect(ics).toContain('T223000')
  })
})

describe('v18 meal default migration', () => {
  it('migrates untouched v18 meal templates and times to the latest defaults', () => {
    const catalog = defaultFoodPresets()
    const v18 = v18DefaultMealPresets(catalog)
    expect(isV18DefaultMealPresets(v18, catalog)).toBe(true)
    const migrated = migrateMealPresets(v18, catalog)
    expect(migrated.breakfast.find((item) => item.presetId === 'food-oats')?.grams).toBe(40)
    expect(parseMealPresets(v18, catalog).lunchTraining.some((item) => item.name === '西兰花')).toBe(true)
    expect(parseMealTimes({ breakfast: '10:00', lunch: '13:00', dinner: '17:00', dinnerFinishBy: '18:00' })).toEqual(
      defaultNutritionSettings().mealTimes,
    )
  })

  it('keeps customized meal templates instead of overwriting them', () => {
    const catalog = defaultFoodPresets()
    const custom = defaultMealPresets(catalog)
    custom.breakfast = custom.breakfast.map((item, index) => (index === 0 ? { ...item, grams: 55 } : item))
    expect(migrateMealPresets(custom, catalog).breakfast[0]?.grams).toBe(55)
    expect(parseMealTimes({ breakfast: '09:30', lunch: '13:00', dinner: '17:00', dinnerFinishBy: '18:00' }).lunch).toBe(
      '13:00',
    )
  })
})

describe('dynamic weight recalculation', () => {
  it('prefers a newer Apple Health or measurement weight over the saved setting', () => {
    const settings = { ...defaultNutritionSettings(), weightKg: 80, weightUpdatedAt: '2026-12-20' }
    const resolved = resolveDynamicWeight(
      settings,
      [{ id: 'm-1', date: '2026-12-28', weightKg: 81.4, waistCm: 82, hipCm: null, note: '' }],
      [
        {
          date: '2026-12-30',
          sleepHours: null,
          deepSleepMinutes: null,
          remSleepMinutes: null,
          awakeMinutes: null,
          restingHr: null,
          hrv: null,
          respiratoryRate: null,
          spo2: null,
          steps: null,
          activeKcal: null,
          exerciseMinutes: null,
          mindfulMinutes: null,
          energy: null,
          morningWeightKg: 81.2,
          vo2Max: null,
        },
      ],
      '2027-01-01',
    )
    expect(resolved.kg).toBe(81.2)
    expect(resolved.source).toBe('health')
    expect(resolved.synced).toBe(true)
  })

  it('counts checklist progress from meals, water, bowel, and supplement groups', () => {
    const daily = defaultDailyState()
    const mealLog = defaultMealDayLog('2027-01-01', daily.mealPresets, 'training')
    mealLog.breakfast.checkedAt = '10:02'
    const progress = checklistProgress({
      mealLog,
      water: { date: '2027-01-01', ml: 3000, checkedAt: '18:00' },
      waterTargetMl: 3000,
      bowel: { date: '2027-01-01', entries: [{ id: 'b1', time: '08:40', note: '正常' }] },
      supplements: daily.supplementItems,
      checkedIds: [],
      kind: 'training',
    })
    expect(progress.done).toBe(3)
    expect(progress.total).toBe(11)
  })
})
