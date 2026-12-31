import { useEffect, useMemo, useState } from 'react'
import { CardioView } from './components/CardioView'
import { DailyView } from './components/DailyView'
import { HistoryView } from './components/HistoryView'
import { HomeView } from './components/HomeView'
import { ImportModal, type ImportMode } from './components/ImportModal'
import { TemplateEditor } from './components/TemplateEditor'
import { TrendsView } from './components/TrendsView'
import { WorkoutView } from './components/WorkoutView'
import { parseRestAudioMode, unlockRestAudio } from './lib/audio'
import {
  autoCloseToast,
  COMPLETE_AUTO_CLOSE_DELAY_MS,
  evaluateAutoClose,
  hasSavableProgress,
  isSessionFullyComplete,
} from './lib/autoClose'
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
import { durationMinutesFromElapsed } from './lib/rest'
import { ensureSessionClock, sessionElapsedMs, startSessionClock } from './lib/sessionClock'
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
  elapsedMs: number | null,
  autoReason: AutoCloseReason | null = null,
): Workout {
  const durationMinutes =
    workout.durationMinutes > 0
      ? workout.durationMinutes
      : workout.cardio?.durationMinutes && workout.cardio.durationMinutes > 0
        ? workout.cardio.durationMinutes
        : elapsedMs != null
          ? durationMinutesFromElapsed(elapsedMs)
          : 0

  const endedAt = workout.endedAt ?? new Date().toISOString()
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
    now: Date.now(),
    today: todayIsoDate(),
  })
  if (!decision.close || !decision.reason) return { data, toast: '' }
  if (!decision.save) {
    return {
      data: { ...data, draft: null, sessionClock: null, restTimer: null, draftUpdatedAt: null },
      toast: autoCloseToast(decision.reason, false),
    }
  }
  const elapsed = data.sessionClock ? sessionElapsedMs(data.sessionClock) : null
  const finished = finalizeWorkout(data.draft, elapsed, decision.reason)
  if (!canSaveWorkout(finished) && !hasSavableProgress(data.draft)) {
    return {
      data: { ...data, draft: null, sessionClock: null, restTimer: null, draftUpdatedAt: null },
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
  const [autoCloseHint, setAutoCloseHint] = useState('')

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
    elapsedMs: number | null,
    autoReason: AutoCloseReason | null = null,
  ) => {
    const finished = finalizeWorkout(workout, elapsedMs, autoReason)
    if (!canSaveWorkout(finished)) {
      showToast(isCardioWorkout(workout) ? '请先填写有氧时长或距离再保存' : '请至少完成一组再保存')
      return false
    }
    setWorkouts((current) => sortWorkouts([finished, ...current.filter((item) => item.id !== finished.id)]))
    return true
  }

  const closeDraft = (reason: AutoCloseReason | null, savedMessage: string) => {
    if (!draft) return
    if (persistFinished(draft, sessionClock ? sessionElapsedMs(sessionClock) : 0, reason)) {
      setDraft(null)
      setSessionClock(null)
      setRestTimer(null)
      setDraftUpdatedAt(null)
      setAutoCloseHint('')
      setTab('history')
      showToast(savedMessage)
    }
  }

  useEffect(() => {
    if (!draft || editing) {
      setAutoCloseHint('')
      return
    }
    if (!isSessionFullyComplete(draft) || !hasSavableProgress(draft)) {
      setAutoCloseHint('')
      return
    }
    setAutoCloseHint('全部计划已完成，即将自动结束并保存')
    const timer = window.setTimeout(() => {
      closeDraft('complete', autoCloseToast('complete', true))
    }, COMPLETE_AUTO_CLOSE_DELAY_MS)
    return () => window.clearTimeout(timer)
    // closeDraft depends on draft/sessionClock; re-run when those change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft, editing, sessionClock])

  useEffect(() => {
    const maybeCloseIdle = () => {
      if (!draft || editing) return
      const decision = evaluateAutoClose({
        workout: draft,
        lastActiveAt: draftUpdatedAt,
        now: Date.now(),
        today: todayIsoDate(),
      })
      if (!decision.close || !decision.reason) return
      if (decision.reason === 'complete') return
      if (!decision.save) {
        setDraft(null)
        setSessionClock(null)
        setRestTimer(null)
        setDraftUpdatedAt(null)
        showToast(autoCloseToast(decision.reason, false))
        return
      }
      closeDraft(decision.reason, autoCloseToast(decision.reason, true))
    }
    const onVisible = () => {
      if (document.visibilityState === 'visible') maybeCloseIdle()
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
  }, [draft, draftUpdatedAt, editing, sessionClock])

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
          onFinish={() => {
            if (editing) {
              if (persistFinished(editing, null)) {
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
          onFinish={() => {
            if (editing) {
              if (persistFinished(editing, null)) {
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
