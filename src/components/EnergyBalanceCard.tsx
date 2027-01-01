import { useMemo, useState } from 'react'
import type {
  ActivityLevel,
  BodyMeasurement,
  DailyState,
  DayKind,
  NutritionSettings,
  NutritionSex,
  Workout,
} from '../types'
import {
  ACTIVITY_LABELS,
  ACTIVITY_LEVELS,
  GOAL_LABELS,
  GOAL_MODES,
  SEX_LABELS,
  applyGoalMode,
  buildEnergyBalance,
  buildNutritionGuidance,
  deficitDisplay,
  deficitLabel,
  findEnergyOverride,
  formatKcal,
  proteinTargetGrams,
  resolveBodyWeightKg,
  upsertEnergyOverride,
} from '../lib/nutrition'

interface EnergyBalanceCardProps {
  date: string
  daily: DailyState
  workouts: Workout[]
  dayKind: DayKind
  onChange: (next: DailyState) => void
}

function fieldValue(value: number | null): string {
  return value === null ? '' : String(value)
}

function parseOptionalPositive(value: string): number | null {
  if (!value.trim()) return null
  const n = Number(value)
  return Number.isFinite(n) && n > 0 ? n : null
}

function parseOptionalNonNeg(value: string): number | null {
  if (!value.trim()) return null
  const n = Number(value)
  return Number.isFinite(n) && n >= 0 ? n : null
}

export function EnergyBalanceCard({ date, daily, workouts, dayKind, onChange }: EnergyBalanceCardProps) {
  const [settingsOpen, setSettingsOpen] = useState(false)
  const settings = daily.nutrition
  const weightKg = resolveBodyWeightKg(settings, daily.measurements, daily.healthLogs, date)
  const balance = useMemo(
    () =>
      buildEnergyBalance({
        date,
        foodLogs: daily.foodLogs,
        settings,
        measurements: daily.measurements,
        healthLogs: daily.healthLogs,
        workouts,
        energyOverrides: daily.energyOverrides,
      }),
    [date, daily.foodLogs, settings, daily.measurements, daily.healthLogs, workouts, daily.energyOverrides],
  )
  const proteinTarget = proteinTargetGrams(settings, weightKg)
  const guidance = buildNutritionGuidance({
    goalMode: settings.goalMode,
    targetDeltaKcal: settings.targetDeltaKcal,
    balance,
    proteinTarget,
    dayKind,
  })
  const override = findEnergyOverride(daily.energyOverrides, date)?.exerciseBurnKcal ?? null
  const badgeClass =
    guidance.status === 'on_track'
      ? 'good'
      : guidance.status === 'too_large'
        ? 'low'
        : guidance.status === 'over_target'
          ? 'mild'
          : 'empty'

  const updateSettings = (nutrition: NutritionSettings) => onChange({ ...daily, nutrition })

  const latest = [...daily.measurements].sort((a: BodyMeasurement, b: BodyMeasurement) => a.date.localeCompare(b.date)).at(-1)

  return (
    <section className="card mb-3 p-4">
      <div className="mb-3">
        <div className="font-bold">热量缺口与目标</div>
        <div className="muted text-xs">摄入对照基础消耗 + 当日运动，数据只存在本机</div>
      </div>

      <div className="goal-toggle mb-3">
        {GOAL_MODES.map((mode) => (
          <button
            key={mode}
            className={settings.goalMode === mode ? 'active' : ''}
            onClick={() => updateSettings(applyGoalMode(settings, mode))}
          >
            {GOAL_LABELS[mode]}
          </button>
        ))}
      </div>

      <div className="mb-3 grid grid-cols-2 gap-2">
        <div className="rounded-2xl bg-black/20 p-3">
          <div className="muted text-xs">今日摄入</div>
          <div className="text-lg font-black">{formatKcal(balance.intakeKcal)}</div>
          <div className="muted text-[11px]">kcal</div>
        </div>
        <div className="rounded-2xl bg-black/20 p-3">
          <div className="muted text-xs">今日总消耗</div>
          <div className="text-lg font-black">{formatKcal(balance.expenditureKcal)}</div>
          <div className="muted text-[11px]">
            日常 {formatKcal(balance.baseKcal)} + 运动 {formatKcal(balance.exercise.kcal)}
          </div>
        </div>
        <div className="col-span-2 rounded-2xl bg-black/20 p-3">
          <div className="muted text-xs">{deficitLabel(balance.deficitKcal)}</div>
          <div className="text-lg font-black">{deficitDisplay(balance.deficitKcal)} kcal</div>
        </div>
      </div>

      <p className="muted mb-3 text-xs">
        {balance.exercise.label}
        {balance.exercise.estimated ? '（估算）' : ''}
        {balance.baseSource === 'mifflin' ? ' · 日常消耗按 Mifflin-St Jeor 计算' : ''}
        {balance.baseSource === 'override' ? ' · 日常消耗为手动填写' : ''}
      </p>

      <div className="mb-3 rounded-2xl bg-black/20 p-3">
        <span className={`recovery-badge mb-2 inline-flex max-w-full whitespace-normal ${badgeClass}`}>
          {guidance.badge}
        </span>
        <div className="text-xs font-bold text-teal-300">{guidance.title}</div>
        <p className="mt-1 text-sm">{guidance.advice}</p>
        {guidance.proteinHint ? <p className="muted mt-2 text-xs">{guidance.proteinHint}</p> : null}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="muted text-xs">
            {settings.goalMode === 'bulk' ? '目标盈余 kcal' : settings.goalMode === 'cut' ? '目标缺口 kcal' : '维持容差参考'}
          </label>
          <input
            type="number"
            inputMode="decimal"
            value={settings.goalMode === 'maintain' ? 0 : settings.targetDeltaKcal}
            disabled={settings.goalMode === 'maintain'}
            onChange={(event) =>
              updateSettings({
                ...settings,
                targetDeltaKcal: parseOptionalNonNeg(event.target.value) ?? 0,
              })
            }
          />
        </div>
        <div>
          <label className="muted text-xs">蛋白质目标 g/kg</label>
          <input
            type="number"
            inputMode="decimal"
            step="0.1"
            value={fieldValue(settings.proteinGPerKg)}
            onChange={(event) =>
              updateSettings({
                ...settings,
                proteinGPerKg: parseOptionalPositive(event.target.value),
              })
            }
          />
        </div>
      </div>
      <div className="mt-2">
        <label className="muted text-xs">或直接填写蛋白质目标 g（优先于 g/kg）</label>
        <input
          type="number"
          inputMode="decimal"
          value={fieldValue(settings.proteinTargetGrams)}
          placeholder="未设置则按体重 × g/kg"
          onChange={(event) =>
            updateSettings({
              ...settings,
              proteinTargetGrams: parseOptionalPositive(event.target.value),
            })
          }
        />
      </div>

      <button className="btn btn-ghost mt-3 w-full" onClick={() => setSettingsOpen((open) => !open)}>
        {settingsOpen ? '收起消耗设置' : '展开消耗设置'}
      </button>

      {settingsOpen ? (
        <div className="mt-3 grid gap-2">
          <p className="muted text-xs">
            体重、身高、年龄只存在本机。若已有体测
            {latest ? `（最近 ${latest.weightKg} kg）` : ''}
            ，未填体重时会自动沿用。
          </p>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="muted text-xs">体重 kg</label>
              <input
                type="number"
                inputMode="decimal"
                step="0.1"
                value={fieldValue(settings.weightKg)}
                placeholder={weightKg ? String(weightKg) : '未设置'}
                onChange={(event) =>
                  updateSettings({ ...settings, weightKg: parseOptionalPositive(event.target.value) })
                }
              />
            </div>
            <div>
              <label className="muted text-xs">身高 cm</label>
              <input
                type="number"
                inputMode="decimal"
                value={fieldValue(settings.heightCm)}
                onChange={(event) =>
                  updateSettings({ ...settings, heightCm: parseOptionalPositive(event.target.value) })
                }
              />
            </div>
            <div>
              <label className="muted text-xs">年龄</label>
              <input
                type="number"
                inputMode="numeric"
                value={fieldValue(settings.age)}
                onChange={(event) =>
                  updateSettings({ ...settings, age: parseOptionalPositive(event.target.value) })
                }
              />
            </div>
            <div>
              <label className="muted text-xs">性别</label>
              <select
                value={settings.sex ?? ''}
                onChange={(event) =>
                  updateSettings({
                    ...settings,
                    sex: event.target.value === 'male' || event.target.value === 'female' ? (event.target.value as NutritionSex) : null,
                  })
                }
              >
                <option value="">未设置</option>
                <option value="male">{SEX_LABELS.male}</option>
                <option value="female">{SEX_LABELS.female}</option>
              </select>
            </div>
          </div>
          <div>
            <label className="muted text-xs">日常活动水平</label>
            <select
              value={settings.activityLevel}
              onChange={(event) =>
                updateSettings({ ...settings, activityLevel: event.target.value as ActivityLevel })
              }
            >
              {ACTIVITY_LEVELS.map((level) => (
                <option key={level} value={level}>
                  {ACTIVITY_LABELS[level]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="muted text-xs">手动基础消耗 kcal（填写后不再用公式）</label>
            <input
              type="number"
              inputMode="decimal"
              value={fieldValue(settings.baseExpenditureOverride)}
              placeholder="留空则按公式计算"
              onChange={(event) =>
                updateSettings({
                  ...settings,
                  baseExpenditureOverride: parseOptionalPositive(event.target.value),
                })
              }
            />
          </div>
          <div>
            <label className="muted text-xs">今日运动消耗 kcal（可覆盖自动核算）</label>
            <input
              type="number"
              inputMode="decimal"
              value={override === null ? '' : String(override)}
              placeholder={String(balance.exercise.kcal)}
              onChange={(event) =>
                onChange({
                  ...daily,
                  energyOverrides: upsertEnergyOverride(daily.energyOverrides, {
                    date,
                    exerciseBurnKcal: parseOptionalNonNeg(event.target.value),
                  }),
                })
              }
            />
          </div>
        </div>
      ) : null}
    </section>
  )
}
