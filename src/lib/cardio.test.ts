import { describe, expect, it } from 'vitest'
import { compareCardioToPrevious } from './compare'
import {
  createCardioWorkout,
  findPreviousCardioWorkout,
  isCompletePaceInput,
  parseCardioMetrics,
  parsePaceMinPerKm,
} from './cardio'
import { parseImportJson } from './importExport'
import type { Workout } from '../types'

function cardioWorkout(partial: Partial<Workout> & Pick<Workout, 'id' | 'date'>): Workout {
  return {
    muscleGroup: '其他',
    durationMinutes: 30,
    cardioNote: '',
    bodyWeightKg: null,
    notes: '',
    exercises: [],
    kind: 'cardio',
    cardio: {
      activity: 'treadmill',
      durationMinutes: 30,
      inclinePercent: 6,
      paceMinPerKm: 7,
      speedKmh: 8.6,
      distanceKm: 4,
      avgHr: null,
      activeKcal: null,
    },
    ...partial,
  }
}

describe('cardio session fields', () => {
  it('creates a treadmill session without sets, reps, or weight', () => {
    const workout = createCardioWorkout('treadmill')
    expect(workout.kind).toBe('cardio')
    expect(workout.exercises).toEqual([])
    expect(workout.cardio?.activity).toBe('treadmill')
    expect(workout.cardio?.durationMinutes).toBeNull()
  })

  it('parses pace written as minutes or mm:ss and keeps incline', () => {
    expect(parsePaceMinPerKm('6:30')).toBe(6.5)
    expect(parsePaceMinPerKm('6.5')).toBe(6.5)
    expect(parsePaceMinPerKm(7)).toBe(7)
    expect(parsePaceMinPerKm('6:')).toBeNull()
    expect(parsePaceMinPerKm('6:3')).toBeNull()
    expect(isCompletePaceInput('6:')).toBe(false)
    expect(isCompletePaceInput('6:3')).toBe(false)
    expect(isCompletePaceInput('6:30')).toBe(true)
    expect(isCompletePaceInput('6.5')).toBe(true)
    const parsed = parseCardioMetrics({
      activity: 'treadmill',
      durationMinutes: 28,
      inclinePercent: 8,
      paceMinPerKm: '6:30',
      distanceKm: 3.2,
    })
    expect(parsed?.inclinePercent).toBe(8)
    expect(parsed?.paceMinPerKm).toBe(6.5)
    expect(parsed?.distanceKm).toBe(3.2)
  })

  it('imports historical strength records without requiring cardio fields', () => {
    const payload = parseImportJson(`{
      "version": 1,
      "exportedAt": "2026-12-21T19:30:00+08:00",
      "workouts": [{
        "id": "w-old",
        "date": "2026-12-18",
        "muscleGroup": "胸",
        "durationMinutes": 60,
        "cardioNote": "",
        "bodyWeightKg": null,
        "notes": "",
        "exercises": [{
          "id": "ex-1",
          "name": "杠铃卧推",
          "equipment": "",
          "mode": "barbell",
          "sets": [{ "weightKg": 50, "reps": 10, "rir": 2, "completed": true }]
        }]
      }]
    }`)
    expect(payload.workouts[0]?.kind).toBe('strength')
    expect(payload.workouts[0]?.exercises[0]?.sets[0]?.weightKg).toBe(50)
  })

  it('compares treadmill duration, incline, and pace with the previous session', () => {
    const history = [
      cardioWorkout({
        id: 'c-prev',
        date: '2026-12-10',
        cardio: {
          activity: 'treadmill',
          durationMinutes: 25,
          inclinePercent: 5,
          paceMinPerKm: 7.5,
          speedKmh: 8,
          distanceKm: 3.2,
          avgHr: null,
          activeKcal: null,
        },
      }),
    ]
    const current = cardioWorkout({
      id: 'c-now',
      date: '2026-12-18',
      durationMinutes: 30,
      cardio: {
        activity: 'treadmill',
        durationMinutes: 30,
        inclinePercent: 6,
        paceMinPerKm: 7,
        speedKmh: 8.6,
        distanceKm: 4,
        avgHr: null,
        activeKcal: null,
      },
    })
    expect(findPreviousCardioWorkout(history, current)?.id).toBe('c-prev')
    const compared = compareCardioToPrevious(history, current)
    expect(compared.durationMinutes.delta).toBe(5)
    expect(compared.inclinePercent.delta).toBe(1)
    expect(compared.paceMinPerKm.delta).toBe(-0.5)
    expect(compared.distanceKm.delta).toBe(0.8)
  })
})
