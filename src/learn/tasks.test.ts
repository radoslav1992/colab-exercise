import { describe, expect, it } from 'vitest'
import { guideInText } from '../views/errors.ts'
import { ERROR_GUIDES, explainError, guideFor } from './errors.ts'
import { shiftDay } from './game.ts'
import { DAILY, puzzleOf, TEST, testResult } from './tasks.ts'
import { LESSON_ORDER } from './tracks.ts'

describe('the puzzle of the day', () => {
  it('is easy on Monday, hard on Sunday, and does not come back for four weeks', () => {
    expect(puzzleOf('2026-12-21').level).toBe('Beginner')
    expect(puzzleOf('2026-12-23').level).toBe('Intermediate')
    expect(puzzleOf('2026-12-27').level).toBe('Advanced')
    const days = Array.from({ length: 28 }, (_, i) => puzzleOf(shiftDay('2026-12-21', i)).id)
    expect(new Set(days).size).toBe(28)
    expect(new Set(days)).toEqual(new Set(DAILY.map((task) => task.id)))
  })
})

describe('the skills test', () => {
  const all = (right: boolean) => TEST.map(() => right)
  it('names a level and a first lesson that exists', () => {
    const upTo = (level: string) => TEST.map((task) => task.level === level || (level === 'Intermediate' && task.level === 'Beginner'))
    expect(testResult(all(false)).level).toBe('New to Python')
    expect(testResult(upTo('Beginner')).level).toBe('Beginner')
    expect(testResult(upTo('Intermediate')).level).toBe('Intermediate')
    expect(testResult(all(true)).level).toBe('Advanced')
    for (const right of [all(false), upTo('Beginner'), upTo('Intermediate'), all(true)]) expect(LESSON_ORDER).toContain(testResult(right).start)
  })
})

describe('the guide to errors', () => {
  it('points to lessons that exist and quotes the message of its own error', () => {
    for (const guide of ERROR_GUIDES) {
      expect(LESSON_ORDER, guide.name).toContain(guide.lesson)
      expect(guide.message.startsWith(guide.name), guide.name).toBe(true)
    }
  })
  it('finds the error in a pasted traceback, and still answers for one it does not know', () => {
    expect(guideInText("Traceback (most recent call last):\n  KeyError: 'a'\nValueError: no")).toBe(guideFor('ValueError'))
    expect(guideInText('all is well')).toBeNull()
    expect(explainError('NameError')).toContain('/errors#nameerror')
    expect(explainError('WeirdError')).toContain('stopped with an error')
  })
})
