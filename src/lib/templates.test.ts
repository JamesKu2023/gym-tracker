import { describe, expect, it } from 'vitest'
import { PLAN_GROUPS } from '../types'
import { createExercise, createWorkoutFromTemplate, defaultTemplates, parseTemplates, TEMPLATES } from './templates'

describe('default fat-loss templates', () => {
  it('uses an every-other-day 4-split with compound-first work and RIR 2', () => {
    expect(PLAN_GROUPS).toEqual(['胸', '背', '腿', '肩'])
    for (const group of PLAN_GROUPS) {
      const plan = TEMPLATES[group]
      expect(plan.length).toBeGreaterThanOrEqual(4)
      expect(plan[0]?.setCount).toBeGreaterThanOrEqual(3)
      expect(plan.every((item) => (item.setCount ?? 0) >= 3 && (item.setCount ?? 0) <= 4)).toBe(true)
      expect(plan.every((item) => item.rir === 2)).toBe(true)
      expect(plan[0]?.restSeconds).toBeGreaterThanOrEqual(120)
    }
    expect(TEMPLATES.胸[0]?.name).toBe('杠铃卧推')
    expect(TEMPLATES.背[0]?.name).toBe('自重引体向上')
    expect(TEMPLATES.腿[0]?.name).toBe('杠铃深蹲')
    expect(TEMPLATES.肩[0]?.name).toBe('哑铃推举')
  })

  it('creates working sets from the template and keeps previous loads', () => {
    const created = createExercise(TEMPLATES.胸[0]!)
    expect(created.sets).toHaveLength(4)
    expect(created.sets.every((set) => set.rir === 2 && !set.completed)).toBe(true)
    expect(created.restSeconds).toBe(150)

    const previous = {
      ...created,
      sets: [
        { weightKg: 60, reps: 8, rir: 2, completed: true },
        { weightKg: 60, reps: 8, rir: 2, completed: true },
      ],
    }
    const next = createExercise(TEMPLATES.胸[0]!, previous)
    expect(next.sets).toHaveLength(2)
    expect(next.sets[0]?.weightKg).toBe(60)
    expect(next.sets.every((set) => !set.completed)).toBe(true)
  })

  it('starts a workout with optional incline-walk cardio note', () => {
    const workout = createWorkoutFromTemplate('胸', new Map(), (name, equipment) => `${name}||${equipment}`)
    expect(workout.cardioNote).toContain('坡度快走')
    expect(workout.notes).toContain('RIR 2–3')
    expect(workout.exercises).toHaveLength(4)
  })

  it('falls back to defaults when stored templates are missing or empty', () => {
    expect(parseTemplates(undefined).胸[0]?.name).toBe('杠铃卧推')
    expect(parseTemplates({ 胸: [] }).胸).toEqual(defaultTemplates().胸)
    const custom = parseTemplates({
      胸: [{ name: '器械推胸', mode: 'machine', restSeconds: 120, setCount: 3, rir: 2 }],
    })
    expect(custom.胸).toHaveLength(1)
    expect(custom.胸[0]?.name).toBe('器械推胸')
    expect(custom.背[0]?.name).toBe('自重引体向上')
  })
})
