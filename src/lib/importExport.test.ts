import { describe, expect, it } from 'vitest'
import type { Workout } from '../types'
import { mergeWorkoutsById, parseImportJson } from './importExport'

const SAMPLE = `{
  "version": 1,
  "exportedAt": "2026-12-21T19:30:00+08:00",
  "workouts": [
    {
      "id": "w-2026-12-18-chest",
      "date": "2026-12-18",
      "muscleGroup": "胸",
      "durationMinutes": 60,
      "cardioNote": "快走20分钟",
      "bodyWeightKg": 81.4,
      "notes": "肩无不适",
      "exercises": [
        {
          "id": "ex-1",
          "name": "杠铃卧推",
          "equipment": "",
          "mode": "barbell",
          "sets": [
            { "weightKg": 50, "reps": 10, "rir": 2, "completed": true }
          ]
        }
      ]
    }
  ]
}`

describe('JSON import deduplication', () => {
  it('parses the version 1 schema', () => {
    const payload = parseImportJson(SAMPLE)
    expect(payload.version).toBe(1)
    expect(payload.workouts).toHaveLength(1)
    expect(payload.workouts[0]?.id).toBe('w-2026-12-18-chest')
    expect(payload.workouts[0]?.exercises[0]?.sets[0]?.weightKg).toBe(50)
    expect(payload.workouts[0]?.exercises[0]?.restSeconds).toBeUndefined()
  })

  it('keeps optional restSeconds when present and ignores missing values', () => {
    const withRest = SAMPLE.replace(
      '"mode": "barbell"',
      '"mode": "barbell", "restSeconds": 150',
    )
    const payload = parseImportJson(withRest)
    expect(payload.workouts[0]?.exercises[0]?.restSeconds).toBe(150)
  })

  it('does not duplicate workouts when the same file is imported twice', () => {
    const incoming = parseImportJson(SAMPLE).workouts
    const first = mergeWorkoutsById([], incoming)
    expect(first.added).toBe(1)
    expect(first.workouts).toHaveLength(1)

    const second = mergeWorkoutsById(first.workouts, incoming)
    expect(second.added).toBe(0)
    expect(second.skipped).toBe(1)
    expect(second.workouts).toHaveLength(1)
    expect(second.workouts[0]?.id).toBe('w-2026-12-18-chest')
  })

  it('adds only unseen ids during merge', () => {
    const existing: Workout[] = parseImportJson(SAMPLE).workouts
    const extra: Workout = {
      ...existing[0]!,
      id: 'w-2026-12-19-back',
      date: '2026-12-19',
      muscleGroup: '背',
    }
    const merged = mergeWorkoutsById(existing, [...existing, extra])
    expect(merged.added).toBe(1)
    expect(merged.skipped).toBe(1)
    expect(merged.workouts.map((workout) => workout.id).sort()).toEqual([
      'w-2026-12-18-chest',
      'w-2026-12-19-back',
    ])
  })
})
