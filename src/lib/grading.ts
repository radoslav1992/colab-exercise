/** The order in which a teacher goes through the submissions of one assignment. */

export interface Gradable {
  id: string
  submittedAt: number | null
  gradedAt: number | null
}

/** Handed in, and not graded since: never graded, or handed in again after the grade was given. */
export function needsGrade(row: Gradable): boolean {
  return row.submittedAt !== null && (row.gradedAt === null || row.gradedAt < row.submittedAt)
}

export interface GradingPlace<T> {
  /** Place of this submission among all of them, from 1; 0 if it is not in the list. */
  position: number
  total: number
  previous: T | null
  next: T | null
  /** The next one that still needs a grade: further down the list first, then from its top. */
  nextToGrade: T | null
}

/** Where a student's submission stands in the list, in the order of the table on the assignment page. */
export function gradingPlace<T extends Gradable>(rows: readonly T[], id: string): GradingPlace<T> {
  const submitted = rows.filter((row) => row.submittedAt !== null)
  const at = submitted.findIndex((row) => row.id === id)
  const others = at < 0 ? submitted : [...submitted.slice(at + 1), ...submitted.slice(0, at)]
  return {
    position: at + 1,
    total: submitted.length,
    previous: at > 0 ? submitted[at - 1] : null,
    next: at >= 0 && at + 1 < submitted.length ? submitted[at + 1] : null,
    nextToGrade: others.find(needsGrade) ?? null,
  }
}
