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
  markWaterTarget,
  mealItemsForSlot,
  mealMacros,
  syncFoodLogsFromMeals,
} from './meals'
import { defaultFoodPresets, defaultNutritionSettings, resolveDynamicWeight } from './nutrition'

describe('meal presets', () => {
  const catalog = defaultFoodPresets()
  const presets = defaultMealPresets(catalog)

  it('keeps breakfast the same and changes lunch/dinner on rest days', () => {
    expect(presets.breakfast.map((item) => item.name)).toEqual([
      '燕麦(干)',
      '脱脂奶',
      '鸡蛋',
      '扁桃仁',
      '纯黑咖啡',
    ])
    expect(mealItemsForSlot(presets, 'lunch', 'training').some((item) => item.name === '馒头')).toBe(true)
    expect(mealItemsForSlot(presets, 'lunch', 'rest').some((item) => item.name === '馒头')).toBe(false)
    expect(mealItemsForSlot(presets, 'lunch', 'training').find((item) => item.presetId === 'food-sweet-potato')?.grams).toBe(350)
    expect(mealItemsForSlot(presets, 'lunch', 'rest').find((item) => item.presetId === 'food-sweet-potato')?.grams).toBe(300)
    expect(mealItemsForSlot(presets, 'dinner', 'training').some((item) => item.name === '馒头')).toBe(true)
    expect(mealItemsForSlot(presets, 'dinner', 'rest').find((item) => item.presetId === 'food-firm-tofu')?.grams).toBe(150)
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

  it('exports recurring calendar reminders for the three meals', () => {
    const ics = buildMealReminderIcs(defaultNutritionSettings().mealTimes, new Date('2027-01-01T08:00:00'))
    expect(ics).toContain('BEGIN:VCALENDAR')
    expect(ics).toContain('RRULE:FREQ=DAILY')
    expect(ics).toContain('早餐提醒')
    expect(ics).toContain('T100000')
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
    expect(progress.total).toBe(8)
  })
})
