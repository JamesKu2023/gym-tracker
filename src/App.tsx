import { useEffect, useMemo, useState } from 'react'
import { DailyView } from './components/DailyView'
import { HistoryView } from './components/HistoryView'
import { HomeView } from './components/HomeView'
import { ImportModal, type ImportMode } from './components/ImportModal'
import { TemplateEditor } from './components/TemplateEditor'
import { TrendsView } from './components/TrendsView'
import { WorkoutView } from './components/WorkoutView'
import { parseRestAudioMode, unlockRestAudio } from './lib/audio'
import { exerciseKey, findPreviousExercise } from './lib/compare'
import {
  buildExportPayload,
  downloadTextFile,
  ImportError,
  parseImportJson,
  replaceWorkouts,
  smartMergeWorkouts,
  workoutsToCsv,
} from './lib/importExport'
import { mergeDailyImport, parseDailyState } from './lib/daily'
import { durationMinutesFromElapsed } from './lib/rest'
import { ensureSessionClock, sessionElapsedMs, startSessionClock } from './lib/sessionClock'
import { applyHealthSync, healthSyncToast, parseHealthSyncParams, stripHealthSyncFromUrl } from './lib/healthSync'
import { dailyFromAppData, loadAppData, saveAppData, templatesFromAppData } from './lib/storage'
import { createWorkoutFromTemplate } from './lib/templates'
import type { DailyState, MuscleGroup, PlanTemplates, RestAudioMode, RestTimerState, SessionClock, Workout } from './types'

type Tab = 'home' | 'daily' | 'trends' | 'history'

function sortWorkouts(workouts: Workout[]): Workout[] {
  return [...workouts].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id))
}

function finalizeWorkout(workout: Workout, elapsedMs: number | null): Workout {
  const durationMinutes =
    workout.durationMinutes > 0
      ? workout.durationMinutes
      : elapsedMs != null
        ? durationMinutesFromElapsed(elapsedMs)
        : 0

  return {
    ...workout,
    durationMinutes,
    exercises: workout.exercises
      .map((exercise) => ({
        ...exercise,
        sets: exercise.sets.filter((set) => set.completed || set.reps > 0 || set.weightKg > 0),
      }))
      .filter((exercise) => exercise.sets.some((set) => set.completed)),
  }
}

function bootstrapApp() {
  const data = loadAppData()
  if (typeof window === 'undefined') {
    return { data, tab: 'home' as Tab, toast: '', cleanUrl: null as string | null }
  }
  const parsed = parseHealthSyncParams(window.location.search, window.location.hash)
  if (!parsed) {
    return { data, tab: 'home' as Tab, toast: '', cleanUrl: null as string | null }
  }
  const cleanUrl = stripHealthSyncFromUrl(window.location.href)
  if (!parsed.log) {
    return { data, tab: 'home' as Tab, toast: parsed.error ?? '', cleanUrl }
  }
  const daily = dailyFromAppData(data)
  const next = { ...data, ...daily, healthLogs: applyHealthSync(daily.healthLogs, parsed.log) }
  saveAppData(next)
  return { data: next, tab: 'home' as Tab, toast: healthSyncToast(parsed.log.date), cleanUrl }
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
    })
  }, [workouts, draft, sessionClock, restTimer, restAudioMode, restEnabled, wakeLockEnabled, daily, templates])

  useEffect(() => {
    if (!boot.cleanUrl) return
    window.history.replaceState(null, '', boot.cleanUrl)
  }, [boot.cleanUrl])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(''), 3200)
    return () => window.clearTimeout(timer)
  }, [toast])

  const showToast = (message: string) => setToast(message)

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
    setEditing(null)
  }

  const persistFinished = (workout: Workout, elapsedMs: number | null) => {
    const finished = finalizeWorkout(workout, elapsedMs)
    if (finished.exercises.length === 0) {
      showToast('请至少完成一组再保存')
      return false
    }
    setWorkouts((current) => sortWorkouts([finished, ...current.filter((item) => item.id !== finished.id)]))
    return true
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
        setImportOpen(false)
        showToast(`已全量覆盖：现有 ${payload.workouts.length} 条训练记录`)
        return
      }
      const merged = smartMergeWorkouts(workouts, payload.workouts)
      setWorkouts(sortWorkouts(merged.workouts))
      setDaily((current) => mergeDailyImport(current, payload))
      setImportOpen(false)
      showToast(`智能合并完成：新增 ${merged.added} 条，跳过重复 ${merged.skipped} 条`)
    } catch (error) {
      showToast(error instanceof ImportError ? error.message : '导入失败')
    }
  }

  const activeWorkout = editing ?? draft

  return (
    <div className={`app-shell ${activeWorkout ? 'app-shell-workout' : ''}`}>
      {activeWorkout ? (
        <WorkoutView
          workout={activeWorkout}
          history={workouts}
          restEnabled={restEnabled}
          restAudioMode={restAudioMode}
          wakeLockEnabled={wakeLockEnabled}
          sessionClock={editing ? null : sessionClock}
          restTimer={editing ? null : restTimer}
          editing={Boolean(editing)}
          onChange={(next) => {
            if (editing) setEditing(next)
            else setDraft(next)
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
            if (draft && persistFinished(draft, sessionClock ? sessionElapsedMs(sessionClock) : 0)) {
              setDraft(null)
              setSessionClock(null)
              setRestTimer(null)
              setTab('history')
              showToast('训练已保存')
            }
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
                const payload = buildExportPayload(workouts, new Date(), daily)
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
