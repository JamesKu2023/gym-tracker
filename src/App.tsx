import { useEffect, useMemo, useRef, useState } from 'react'
import { CardioView } from './components/CardioView'
import { DailyView } from './components/DailyView'
import { HistoryView } from './components/HistoryView'
import { HomeView } from './components/HomeView'
import { ImportModal, type ImportMode } from './components/ImportModal'
import { TemplateEditor } from './components/TemplateEditor'
import { TrendsView } from './components/TrendsView'
import { WorkoutView } from './components/WorkoutView'
import { parseRestAudioMode, prepareRestAudio, unlockRestAudio } from './lib/audio'
import {
  autoCloseToast,
  completeSaveHint,
  evaluateAutoClose,
  hasSavableProgress,
  isSessionFullyComplete,
  remainingCompleteSaveMs,
} from './lib/autoClose'
import { resolveWorkoutDurationMinutes, resolveWorkoutEndedAt } from './lib/duration'
import { createCardioWorkout } from './lib/cardio'
import { exerciseKey, findPreviousExercise } from './lib/compare'
import { mergeDailyImport, parseDailyState } from './lib/daily'
import {
  applyHealthSync,
  healthSyncToast,
  parseHealthSyncParams,
  stripHealthSyncFromUrl,
} from './lib/healthSync'
import { todayIsoDate } from './lib/ids'
import {
  buildExportPayload,
  downloadTextFile,
  ImportError,
  parseImportJson,
  replaceWorkouts,
  smartMergeWorkouts,
  workoutsToCsv,
} from './lib/importExport'
import { resolveHrBaseline } from './lib/heartRate'
import { ensureSessionClock, startSessionClock } from './lib/sessionClock'
import { dailyFromAppData, loadAppData, saveAppData, templatesFromAppData } from './lib/storage'
import { createWorkoutFromTemplate } from './lib/templates'
import { applyWatchWorkouts, mergeWatchWorkoutLists } from './lib/watchWorkouts'
import { isCardioWorkout, normalizeWorkout } from './lib/workoutKind'
import type {
  AutoCloseReason,
  DailyState,
  MuscleGroup,
  PlanTemplates,
  RestAudioMode,
  RestTimerState,
  SessionClock,
  WatchWorkoutSummary,
  Workout,
} from './types'

type Tab = 'home' | 'daily' | 'trends' | 'history'

function sortWorkouts(workouts: Workout[]): Workout[] {
  return [...workouts].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id))
}

function finalizeWorkout(
  workout: Workout,
  lastActiveAt: number | null,
  autoReason: AutoCloseReason | null = null,
  fallbackStartMs: number | null = null,
): Workout {
  const durationMinutes = resolveWorkoutDurationMinutes({
    workout,
    lastActiveAt,
    fallbackStartMs,
  })
  const endedAt = resolveWorkoutEndedAt({ workout, lastActiveAt })
  if (isCardioWorkout(workout)) {
    return normalizeWorkout({
      ...workout,
      durationMinutes: workout.cardio?.durationMinutes || durationMinutes,
      endedAt,
      autoClosed: Boolean(autoReason) || Boolean(workout.autoClosed),
      autoCloseReason: autoReason ?? workout.autoCloseReason ?? null,
    })
  }

  return normalizeWorkout({
    ...workout,
    durationMinutes,
    endedAt,
    autoClosed: Boolean(autoReason) || Boolean(workout.autoClosed),
    autoCloseReason: autoReason ?? workout.autoCloseReason ?? null,
    exercises: workout.exercises
      .map((exercise) => ({
        ...exercise,
        sets: exercise.sets.filter((set) => set.completed || set.reps > 0 || set.weightKg > 0),
      }))
      .filter((exercise) => exercise.sets.some((set) => set.completed)),
  })
}

function canSaveWorkout(workout: Workout): boolean {
  if (isCardioWorkout(workout)) return hasSavableProgress(workout)
  if (workout.exercises.some((exercise) => exercise.sets.some((set) => set.completed))) return true
  return Boolean(workout.watch)
}

function applyForgottenDraftClose(data: ReturnType<typeof loadAppData>): {
  data: ReturnType<typeof loadAppData>
  toast: string
} {
  if (!data.draft) return { data, toast: '' }
  const decision = evaluateAutoClose({
    workout: data.draft,
    lastActiveAt: data.draftUpdatedAt ?? null,
    completeSince: data.draftCompleteSince ?? null,
    now: Date.now(),
    today: todayIsoDate(),
  })
  if (!decision.close || !decision.reason) return { data, toast: '' }
  if (!decision.save) {
    return {
      data: {
        ...data,
        draft: null,
        sessionClock: null,
        restTimer: null,
        draftUpdatedAt: null,
        draftCompleteSince: null,
      },
      toast: autoCloseToast(decision.reason, false),
    }
  }
  const fallbackStartMs =
    data.sessionClock?.runningSince != null
      ? data.sessionClock.runningSince - data.sessionClock.elapsedBeforeMs
      : data.draftUpdatedAt
  const finished = finalizeWorkout(data.draft, data.draftUpdatedAt ?? null, decision.reason, fallbackStartMs)
  if (!canSaveWorkout(finished) && !hasSavableProgress(data.draft)) {
    return {
      data: {
        ...data,
        draft: null,
        sessionClock: null,
        restTimer: null,
        draftUpdatedAt: null,
        draftCompleteSince: null,
      },
      toast: autoCloseToast(decision.reason, false),
    }
  }
  return {
    data: {
      ...data,
      workouts: sortWorkouts([finished, ...data.workouts.filter((item) => item.id !== finished.id)]),
      draft: null,
      sessionClock: null,
      restTimer: null,
      draftUpdatedAt: null,
      draftCompleteSince: null,
    },
    toast: autoCloseToast(decision.reason, true),
  }
}

function bootstrapApp() {
  let data = loadAppData()
  if (typeof window === 'undefined') {
    return { data, tab: 'home' as Tab, toast: '', cleanUrl: null as string | null }
  }

  let toast = ''
  let cleanUrl: string | null = null
  const parsed = parseHealthSyncParams(window.location.search, window.location.hash)
  if (parsed) {
    cleanUrl = stripHealthSyncFromUrl(window.location.href)
    const daily = dailyFromAppData(data)
    let next = { ...data, ...daily }
    if (parsed.log) {
      next = { ...next, healthLogs: applyHealthSync(daily.healthLogs, parsed.log) }
    }
    if (parsed.workouts.length > 0) {
      const applied = applyWatchWorkouts(next.workouts, next.draft, parsed.workouts)
      next = {
        ...next,
        workouts: sortWorkouts(applied.workouts),
        draft: applied.draft,
        watchWorkouts: mergeWatchWorkoutLists(next.watchWorkouts ?? [], parsed.workouts),
      }
    }
    if (!parsed.log && parsed.workouts.length === 0) {
      toast = parsed.error ?? ''
    } else {
      toast = healthSyncToast(parsed.log?.date ?? parsed.date, parsed.workouts.length)
      saveAppData(next)
    }
    data = next
  }

  const closed = applyForgottenDraftClose(data)
  if (closed.toast) {
    data = closed.data
    toast = closed.toast
    saveAppData(data)
  }

  return { data, tab: 'home' as Tab, toast, cleanUrl }
}

export default function App() {
  const boot = useMemo(() => bootstrapApp(), [])
  const initial = boot.data
  const [workouts, setWorkouts] = useState<Workout[]>(() => sortWorkouts(initial.workouts))
  const [draft, setDraft] = useState<Workout | null>(initial.draft)
  const [editing, setEditing] = useState<Workout | null>(null)
  const [tab, setTab] = useState<Tab>(boot.tab)
  const [importOpen, setImportOpen] = useState(false)
  const [templatesOpen, setTemplatesOpen] = useState(false)
  const [templates, setTemplates] = useState<PlanTemplates>(() => templatesFromAppData(initial))
  const [toast, setToast] = useState(boot.toast)
  const [sessionClock, setSessionClock] = useState<SessionClock | null>(() => {
    if (!initial.draft) return null
    return ensureSessionClock(initial.sessionClock, initial.draft.id)
  })
  const [restTimer, setRestTimer] = useState<RestTimerState | null>(() => {
    if (!initial.draft || !initial.restTimer) return null
    return initial.restTimer.workoutId === initial.draft.id ? initial.restTimer : null
  })
  const [restEnabled, setRestEnabled] = useState(initial.restEnabled !== false)
  const [restAudioMode, setRestAudioMode] = useState<RestAudioMode>(() =>
    parseRestAudioMode(initial.restAudioMode, Boolean(initial.restMuted)),
  )
  const [wakeLockEnabled, setWakeLockEnabled] = useState(initial.wakeLockEnabled !== false)
  const [daily, setDaily] = useState<DailyState>(() => dailyFromAppData(initial))
  const [watchWorkouts, setWatchWorkouts] = useState<WatchWorkoutSummary[]>(initial.watchWorkouts ?? [])
  const [draftUpdatedAt, setDraftUpdatedAt] = useState<number | null>(initial.draftUpdatedAt ?? null)
  const [draftCompleteSince, setDraftCompleteSince] = useState<number | null>(initial.draftCompleteSince ?? null)
  const [autoCloseHint, setAutoCloseHint] = useState('')
  const draftWatchReady = useRef(false)

  useEffect(() => {
    saveAppData({
      workouts,
      draft,
      sessionClock: draft ? sessionClock : null,
      restTimer: draft ? restTimer : null,
      restMuted: restAudioMode === 'mute',
      restEnabled,
      restAudioMode,
      wakeLockEnabled,
      ...daily,
      templates,
      watchWorkouts,
      draftUpdatedAt: draft ? draftUpdatedAt : null,
      draftCompleteSince: draft ? draftCompleteSince : null,
    })
  }, [
    workouts,
    draft,
    sessionClock,
    restTimer,
    restAudioMode,
    restEnabled,
    wakeLockEnabled,
    daily,
    templates,
    watchWorkouts,
    draftUpdatedAt,
    draftCompleteSince,
  ])

  useEffect(() => {
    if (!boot.cleanUrl) return
    window.history.replaceState(null, '', boot.cleanUrl)
  }, [boot.cleanUrl])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(''), 4200)
    return () => window.clearTimeout(timer)
  }, [toast])

  const showToast = (message: string) => setToast(message)

  const touchDraft = () => setDraftUpdatedAt(Date.now())

  const persistFinished = (
    workout: Workout,
    lastActiveAt: number | null,
    autoReason: AutoCloseReason | null = null,
  ) => {
    const fallbackStartMs =
      sessionClock?.runningSince != null
        ? sessionClock.runningSince - sessionClock.elapsedBeforeMs
        : lastActiveAt
    const finished = finalizeWorkout(workout, lastActiveAt, autoReason, fallbackStartMs)
    if (!canSaveWorkout(finished)) {
      showToast(isCardioWorkout(workout) ? '请先填写有氧时长或距离再保存' : '请至少完成一组再保存')
      return false
    }
    setWorkouts((current) => sortWorkouts([finished, ...current.filter((item) => item.id !== finished.id)]))
    return true
  }

  const closeDraft = (reason: AutoCloseReason | null, savedMessage: string) => {
    if (!draft) return
    if (persistFinished(draft, draftUpdatedAt, reason)) {
      setDraft(null)
      setSessionClock(null)
      setRestTimer(null)
      setDraftUpdatedAt(null)
      setDraftCompleteSince(null)
      setAutoCloseHint('')
      setTab('history')
      showToast(savedMessage)
    }
  }

  useEffect(() => {
    if (!draftWatchReady.current) {
      draftWatchReady.current = true
      if (draft && isSessionFullyComplete(draft) && hasSavableProgress(draft) && draftCompleteSince == null) {
        setDraftCompleteSince(Date.now())
      }
      return
    }
    if (!draft || editing || !isSessionFullyComplete(draft) || !hasSavableProgress(draft)) {
      setDraftCompleteSince(null)
      return
    }
    setDraftCompleteSince(Date.now())
    // Restart the 15-minute save wait whenever the completed draft is edited.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft, editing])

  useEffect(() => {
    if (!draft || editing) {
      setAutoCloseHint('')
      return
    }
    if (!isSessionFullyComplete(draft) || !hasSavableProgress(draft)) {
      setAutoCloseHint('')
      setDraftCompleteSince(null)
      return
    }
    const since = draftCompleteSince ?? Date.now()
    if (draftCompleteSince == null) setDraftCompleteSince(since)
    const tick = () => setAutoCloseHint(completeSaveHint(since, Date.now()))
    tick()
    const remaining = remainingCompleteSaveMs(since, Date.now())
    const saveTimer = window.setTimeout(() => {
      closeDraft('complete', autoCloseToast('complete', true))
    }, remaining)
    const hintTimer = window.setInterval(tick, 30_000)
    return () => {
      window.clearTimeout(saveTimer)
      window.clearInterval(hintTimer)
    }
    // closeDraft depends on draft; re-run when those change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft, editing, draftCompleteSince])

  useEffect(() => {
    const maybeCloseIdle = () => {
      if (!draft || editing) return
      const decision = evaluateAutoClose({
        workout: draft,
        lastActiveAt: draftUpdatedAt,
        completeSince: draftCompleteSince,
        now: Date.now(),
        today: todayIsoDate(),
      })
      if (!decision.close || !decision.reason) return
      if (!decision.save) {
        setDraft(null)
        setSessionClock(null)
        setRestTimer(null)
        setDraftUpdatedAt(null)
        setDraftCompleteSince(null)
        showToast(autoCloseToast(decision.reason, false))
        return
      }
      closeDraft(decision.reason, autoCloseToast(decision.reason, true))
    }
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        prepareRestAudio()
        maybeCloseIdle()
      }
    }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('pageshow', onVisible)
    const timer = window.setInterval(maybeCloseIdle, 60_000)
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('pageshow', onVisible)
      window.clearInterval(timer)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft, draftUpdatedAt, draftCompleteSince, editing, sessionClock])

  const startWorkout = (group: Exclude<MuscleGroup, '其他'>) => {
    if (draft && !window.confirm('已有进行中的训练，开始新训练会覆盖当前草稿。继续？')) return
    unlockRestAudio()
    setWakeLockEnabled(true)
    const latest = new Map<string, (typeof workouts)[number]['exercises'][number]>()
    const probe = createWorkoutFromTemplate(group, new Map(), exerciseKey, templates)
    for (const exercise of probe.exercises) {
      const previous = findPreviousExercise(workouts, probe, exercise.name, exercise.equipment)
      if (previous) latest.set(exerciseKey(exercise.name, exercise.equipment), previous.exercise)
    }
    const workout = createWorkoutFromTemplate(group, latest, exerciseKey, templates)
    setDraft(workout)
    setSessionClock(startSessionClock(workout.id))
    setRestTimer(null)
    setDraftUpdatedAt(Date.now())
    setDraftCompleteSince(null)
    setEditing(null)
  }

  const startCardio = () => {
    if (draft && !window.confirm('已有进行中的训练，开始新训练会覆盖当前草稿。继续？')) return
    unlockRestAudio()
    setWakeLockEnabled(true)
    const workout = createCardioWorkout('treadmill')
    setDraft(workout)
    setSessionClock(startSessionClock(workout.id))
    setRestTimer(null)
    setDraftUpdatedAt(Date.now())
    setDraftCompleteSince(null)
    setEditing(null)
  }

  const handleImportText = (text: string, mode: ImportMode) => {
    try {
      const payload = parseImportJson(text)
      if (mode === 'overwrite') {
        setWorkouts(replaceWorkouts(payload.workouts))
        setDaily((current) => {
          const incoming = parseDailyState(payload, false)
          return {
            habits: payload.habits !== undefined ? incoming.habits : current.habits,
            dailyLogs: payload.dailyLogs !== undefined ? incoming.dailyLogs : current.dailyLogs,
            measurements: payload.measurements !== undefined ? incoming.measurements : current.measurements,
            goals: payload.goals !== undefined ? incoming.goals : current.goals,
            healthLogs: payload.healthLogs !== undefined ? incoming.healthLogs : current.healthLogs,
            foodPresets: payload.foodPresets !== undefined ? incoming.foodPresets : current.foodPresets,
            foodLogs: payload.foodLogs !== undefined ? incoming.foodLogs : current.foodLogs,
            supplementItems:
              payload.supplementItems !== undefined ? incoming.supplementItems : current.supplementItems,
            supplementLogs:
              payload.supplementLogs !== undefined ? incoming.supplementLogs : current.supplementLogs,
            nutrition: payload.nutrition !== undefined ? incoming.nutrition : current.nutrition,
            energyOverrides:
              payload.energyOverrides !== undefined ? incoming.energyOverrides : current.energyOverrides,
            mealPresets: payload.mealPresets !== undefined ? incoming.mealPresets : current.mealPresets,
            mealDayLogs: payload.mealDayLogs !== undefined ? incoming.mealDayLogs : current.mealDayLogs,
            waterLogs: payload.waterLogs !== undefined ? incoming.waterLogs : current.waterLogs,
            bowelLogs: payload.bowelLogs !== undefined ? incoming.bowelLogs : current.bowelLogs,
            scheduleLogs: payload.scheduleLogs !== undefined ? incoming.scheduleLogs : current.scheduleLogs,
          }
        })
        if (payload.watchWorkouts) setWatchWorkouts(payload.watchWorkouts)
        setImportOpen(false)
        showToast(`已全量覆盖：现有 ${payload.workouts.length} 条训练记录`)
        return
      }
      const merged = smartMergeWorkouts(workouts, payload.workouts)
      setWorkouts(sortWorkouts(merged.workouts))
      setDaily((current) => mergeDailyImport(current, payload))
      if (payload.watchWorkouts) {
        setWatchWorkouts((current) => mergeWatchWorkoutLists(current, payload.watchWorkouts ?? []))
      }
      setImportOpen(false)
      showToast(`智能合并完成：新增 ${merged.added} 条，跳过重复 ${merged.skipped} 条`)
    } catch (error) {
      showToast(error instanceof ImportError ? error.message : '导入失败')
    }
  }

  const activeWorkout = editing ?? draft
  const cardioActive = activeWorkout ? isCardioWorkout(activeWorkout) : false
  const hrBaseline = resolveHrBaseline(daily.nutrition, daily.healthLogs, todayIsoDate())

  return (
    <div className={`app-shell ${activeWorkout ? 'app-shell-workout' : ''}`}>
      {activeWorkout && cardioActive ? (
        <CardioView
          workout={activeWorkout}
          history={workouts}
          restAudioMode={restAudioMode}
          wakeLockEnabled={wakeLockEnabled}
          sessionClock={editing ? null : sessionClock}
          editing={Boolean(editing)}
          autoCloseHint={editing ? '' : autoCloseHint}
          onChange={(next) => {
            if (editing) setEditing(next)
            else {
              setDraft(next)
              touchDraft()
            }
          }}
          onSessionClockChange={setSessionClock}
          onRestAudioModeChange={setRestAudioMode}
          onWakeLockEnabledChange={setWakeLockEnabled}
          onEnsureSessionClock={() => {
            if (!draft) return
            setSessionClock((current) => ensureSessionClock(current, draft.id))
          }}
          hrBaseline={hrBaseline}
          onFinish={() => {
            if (editing) {
              if (persistFinished(editing, Date.now())) {
                setEditing(null)
                setTab('history')
                showToast('有氧记录已更新')
              }
              return
            }
            closeDraft(null, '有氧记录已保存')
          }}
          onCancel={() => {
            if (editing) {
              setEditing(null)
              return
            }
            if (window.confirm('放弃当前未完成的训练？')) {
              setDraft(null)
              setSessionClock(null)
              setRestTimer(null)
              setDraftUpdatedAt(null)
              setDraftCompleteSince(null)
            }
          }}
        />
      ) : activeWorkout ? (
        <WorkoutView
          workout={activeWorkout}
          history={workouts}
          restEnabled={restEnabled}
          restAudioMode={restAudioMode}
          wakeLockEnabled={wakeLockEnabled}
          sessionClock={editing ? null : sessionClock}
          restTimer={editing ? null : restTimer}
          editing={Boolean(editing)}
          autoCloseHint={editing ? '' : autoCloseHint}
          onChange={(next) => {
            if (editing) setEditing(next)
            else {
              setDraft(next)
              touchDraft()
            }
          }}
          onSessionClockChange={setSessionClock}
          onRestTimerChange={setRestTimer}
          onRestAudioModeChange={setRestAudioMode}
          onWakeLockEnabledChange={setWakeLockEnabled}
          onEnsureSessionClock={() => {
            if (!draft) return
            setSessionClock((current) => ensureSessionClock(current, draft.id))
          }}
          hrBaseline={hrBaseline}
          onFinish={() => {
            if (editing) {
              if (persistFinished(editing, Date.now())) {
                setEditing(null)
                setTab('history')
                showToast('训练已更新')
              }
              return
            }
            closeDraft(null, '训练已保存')
          }}
          onCancel={() => {
            if (editing) {
              setEditing(null)
              return
            }
            if (window.confirm('放弃当前未完成的训练？')) {
              setDraft(null)
              setSessionClock(null)
              setRestTimer(null)
              setDraftUpdatedAt(null)
              setDraftCompleteSince(null)
            }
          }}
        />
      ) : (
        <>
          {tab === 'home' ? (
            <HomeView
              workouts={workouts}
              draft={draft}
              healthLogs={daily.healthLogs}
              onStart={startWorkout}
              onStartCardio={startCardio}
              onResume={() => undefined}
              onImport={() => setImportOpen(true)}
              onEditTemplates={() => setTemplatesOpen(true)}
              onOpenDaily={() => setTab('daily')}
              onToast={showToast}
            />
          ) : null}
          {tab === 'daily' ? (
            <DailyView daily={daily} workouts={workouts} onChange={setDaily} onToast={showToast} />
          ) : null}
          {tab === 'trends' ? <TrendsView workouts={workouts} /> : null}
          {tab === 'history' ? (
            <HistoryView
              workouts={workouts}
              onOpen={(workout) => setEditing(structuredClone(workout))}
              onDelete={(id) => setWorkouts((current) => current.filter((workout) => workout.id !== id))}
              onExportJson={() => {
                const payload = buildExportPayload(workouts, new Date(), daily, watchWorkouts)
                downloadTextFile(
                  `gym-tracker-${payload.exportedAt.slice(0, 10)}.json`,
                  JSON.stringify(payload, null, 2),
                  'application/json',
                )
              }}
              onExportCsv={() => {
                downloadTextFile(
                  `gym-tracker-${new Date().toISOString().slice(0, 10)}.csv`,
                  workoutsToCsv(workouts),
                  'text/csv;charset=utf-8',
                )
              }}
              onImport={() => setImportOpen(true)}
            />
          ) : null}

          {tab === 'home' ? (
            <div className="px-4 pt-3">
              <label className="card flex items-center justify-between p-4 text-sm">
                <span>完成一组后按动作启动组间休息计时</span>
                <input
                  type="checkbox"
                  checked={restEnabled}
                  onChange={(event) => setRestEnabled(event.target.checked)}
                />
              </label>
            </div>
          ) : null}

          <nav className="tabbar">
            <button className={tab === 'home' ? 'active' : ''} onClick={() => setTab('home')}>
              打卡
            </button>
            <button className={tab === 'daily' ? 'active' : ''} onClick={() => setTab('daily')}>
              日常
            </button>
            <button className={tab === 'trends' ? 'active' : ''} onClick={() => setTab('trends')}>
              趋势
            </button>
            <button className={tab === 'history' ? 'active' : ''} onClick={() => setTab('history')}>
              历史
            </button>
          </nav>
        </>
      )}

      {importOpen ? <ImportModal onClose={() => setImportOpen(false)} onImportText={handleImportText} /> : null}

      {templatesOpen ? (
        <TemplateEditor
          templates={templates}
          onChange={setTemplates}
          onClose={() => setTemplatesOpen(false)}
        />
      ) : null}

      {toast ? (
        <div className="fixed top-[calc(12px+var(--safe-top))] right-4 left-4 z-50 rounded-2xl bg-teal-300 px-4 py-3 text-center font-bold text-teal-950">
          {toast}
        </div>
      ) : null}
    </div>
  )
}
