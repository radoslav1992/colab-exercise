import { describe, expect, it } from 'vitest'
import { gradingPlace, needsGrade } from './grading.ts'

const row = (id: string, submittedAt: number | null, gradedAt: number | null = null) => ({ id, submittedAt, gradedAt })

describe('needsGrade', () => {
  it('is true for a submission without a grade, or handed in again after it', () => {
    expect(needsGrade(row('a', 10))).toBe(true)
    expect(needsGrade(row('a', 10, 5))).toBe(true)
    expect(needsGrade(row('a', 10, 10))).toBe(false)
    expect(needsGrade(row('a', 10, 20))).toBe(false)
    expect(needsGrade(row('a', null))).toBe(false)
  })
})

describe('gradingPlace', () => {
  const rows = [row('a', 1), row('b', null), row('c', 1, 2), row('d', 1), row('e', 1, 2)]

  it('counts and steps through the submissions only', () => {
    const place = gradingPlace(rows, 'c')
    expect([place.position, place.total, place.previous?.id, place.next?.id]).toEqual([2, 4, 'a', 'd'])
    expect(gradingPlace(rows, 'a').previous).toBe(null)
    expect(gradingPlace(rows, 'e').next).toBe(null)
  })

  it('finds the next one to grade further down, then from the top, never the same one', () => {
    expect(gradingPlace(rows, 'c').nextToGrade?.id).toBe('d')
    expect(gradingPlace(rows, 'd').nextToGrade?.id).toBe('a')
    expect(gradingPlace([row('a', 1), row('c', 1, 2)], 'a').nextToGrade).toBe(null)
  })

  it('copes with a student who is not in the list', () => {
    const place = gradingPlace(rows, 'x')
    expect([place.position, place.previous, place.next, place.nextToGrade?.id]).toEqual([0, null, null, 'a'])
  })
})
