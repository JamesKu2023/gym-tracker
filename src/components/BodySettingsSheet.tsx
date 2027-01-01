import { useState } from 'react'
import type { ActivityLevel, NutritionSettings, NutritionSex } from '../types'
import {
  ACTIVITY_LABELS,
  ACTIVITY_LEVELS,
  SEX_LABELS,
} from '../lib/nutrition'
import { todayIsoDate } from '../lib/ids'
import { draftFromNumber, parsePositiveDraft } from '../lib/numeric'
import { NumericInput } from './NumericInput'

interface BodySettingsSheetProps {
  settings: NutritionSettings
  syncedWeightKg: number | null
  syncedLabel: string | null
  onSave: (next: NutritionSettings) => void
  onClose: () => void
  onToast: (message: string) => void
}

export function BodySettingsSheet({
  settings,
  syncedWeightKg,
  syncedLabel,
  onSave,
  onClose,
  onToast,
}: BodySettingsSheetProps) {
  const [weightKg, setWeightKg] = useState(draftFromNumber(settings.weightKg ?? syncedWeightKg))
  const [heightCm, setHeightCm] = useState(draftFromNumber(settings.heightCm))
  const [age, setAge] = useState(draftFromNumber(settings.age))
  const [sex, setSex] = useState<NutritionSex | ''>(settings.sex ?? '')
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>(settings.activityLevel)
  const [baseExpenditure, setBaseExpenditure] = useState(draftFromNumber(settings.baseExpenditureOverride))
  const [proteinGPerKg, setProteinGPerKg] = useState(draftFromNumber(settings.proteinGPerKg))
  const [waterTargetMl, setWaterTargetMl] = useState(draftFromNumber(settings.waterTargetMl))
  const [breakfast, setBreakfast] = useState(settings.mealTimes.breakfast)
  const [lunch, setLunch] = useState(settings.mealTimes.lunch)
  const [dinner, setDinner] = useState(settings.mealTimes.dinner)
  const [dinnerFinishBy, setDinnerFinishBy] = useState(settings.mealTimes.dinnerFinishBy)

  const save = () => {
    const nextWeight = weightKg.trim() ? parsePositiveDraft(weightKg) : null
    const nextHeight = heightCm.trim() ? parsePositiveDraft(heightCm) : null
    const nextAge = age.trim() ? parsePositiveDraft(age) : null
    const nextBase = baseExpenditure.trim() ? parsePositiveDraft(baseExpenditure) : null
    const nextProtein = proteinGPerKg.trim() ? parsePositiveDraft(proteinGPerKg) : settings.proteinGPerKg
    const nextWater = parsePositiveDraft(waterTargetMl)
    if (weightKg.trim() && !nextWeight) {
      onToast('体重请填写有效数字')
      return
    }
    if (heightCm.trim() && !nextHeight) {
      onToast('身高请填写有效数字')
      return
    }
    if (age.trim() && !nextAge) {
      onToast('年龄请填写有效数字')
      return
    }
    if (baseExpenditure.trim() && !nextBase) {
      onToast('基础消耗请填写有效数字')
      return
    }
    if (!nextWater) {
      onToast('饮水目标请填写有效数字')
      return
    }
    onSave({
      ...settings,
      weightKg: nextWeight,
      heightCm: nextHeight,
      age: nextAge,
      sex: sex === 'male' || sex === 'female' ? sex : null,
      activityLevel,
      baseExpenditureOverride: nextBase,
      proteinGPerKg: nextProtein,
      proteinTargetGrams: null,
      waterTargetMl: Math.round(nextWater),
      mealTimes: { breakfast, lunch, dinner, dinnerFinishBy },
      weightUpdatedAt: nextWeight ? todayIsoDate() : settings.weightUpdatedAt,
      settingsSaved: true,
    })
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(event) => event.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <div className="font-bold">身体参数</div>
            <div className="muted text-xs">保存一次即可，之后只在需要时再改</div>
          </div>
          <button className="btn btn-ghost" onClick={onClose}>
            关闭
          </button>
        </div>
        {syncedLabel ? <p className="muted mb-3 text-xs">{syncedLabel}</p> : null}
        <div className="grid gap-2">
          <div className="grid grid-cols-2 gap-2">
            <label className="grid gap-1">
              <span className="muted text-xs">体重 kg</span>
              <NumericInput value={weightKg} onChange={setWeightKg} placeholder={syncedWeightKg ? String(syncedWeightKg) : '未设置'} />
            </label>
            <label className="grid gap-1">
              <span className="muted text-xs">身高 cm</span>
              <NumericInput value={heightCm} onChange={setHeightCm} />
            </label>
            <label className="grid gap-1">
              <span className="muted text-xs">年龄</span>
              <NumericInput value={age} onChange={setAge} allowDecimal={false} />
            </label>
            <label className="grid gap-1">
              <span className="muted text-xs">性别</span>
              <select value={sex} onChange={(event) => setSex(event.target.value as NutritionSex | '')}>
                <option value="">未设置</option>
                <option value="male">{SEX_LABELS.male}</option>
                <option value="female">{SEX_LABELS.female}</option>
              </select>
            </label>
          </div>
          <label className="grid gap-1">
            <span className="muted text-xs">日常活动水平</span>
            <select value={activityLevel} onChange={(event) => setActivityLevel(event.target.value as ActivityLevel)}>
              {ACTIVITY_LEVELS.map((level) => (
                <option key={level} value={level}>
                  {ACTIVITY_LABELS[level]}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1">
            <span className="muted text-xs">手动基础消耗 kcal（可选）</span>
            <NumericInput value={baseExpenditure} onChange={setBaseExpenditure} placeholder="留空则按公式计算" />
          </label>
          <label className="grid gap-1">
            <span className="muted text-xs">蛋白质目标 g/kg</span>
            <NumericInput value={proteinGPerKg} onChange={setProteinGPerKg} />
          </label>
          <label className="grid gap-1">
            <span className="muted text-xs">饮水目标 ml</span>
            <NumericInput value={waterTargetMl} onChange={setWaterTargetMl} allowDecimal={false} />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="grid gap-1">
              <span className="muted text-xs">早餐时间</span>
              <input type="time" value={breakfast} onChange={(event) => setBreakfast(event.target.value)} />
            </label>
            <label className="grid gap-1">
              <span className="muted text-xs">午餐时间</span>
              <input type="time" value={lunch} onChange={(event) => setLunch(event.target.value)} />
            </label>
            <label className="grid gap-1">
              <span className="muted text-xs">晚餐时间</span>
              <input type="time" value={dinner} onChange={(event) => setDinner(event.target.value)} />
            </label>
            <label className="grid gap-1">
              <span className="muted text-xs">晚餐吃完</span>
              <input type="time" value={dinnerFinishBy} onChange={(event) => setDinnerFinishBy(event.target.value)} />
            </label>
          </div>
          <button className="btn btn-primary" onClick={save}>
            保存并收起
          </button>
        </div>
      </div>
    </div>
  )
}
