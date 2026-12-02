/**
 * The progress in the lessons as this browser's storage holds it, for what the rest of the app
 * needs from it when somebody signs out or deletes their account: sending what the account does
 * not have yet, and taking the progress out of the browser. The lessons themselves read and write
 * it in src/learn/store.ts, which is only loaded on the pages of the lessons; this file is small
 * and always there.
 */

/** The entry is { owner, dirty, progress }: whose progress it is (null: nobody signed in), and whether the account lacks part of it. */
export const LESSONS_KEY = 'notebook-lab:lessons'

/** What the store does for this file once it is loaded: it holds the progress in memory too. */
export interface LoadedStore {
  /** Take the progress of an account out of the browser (see `forgetLessonsOf`). */
  forget(userId: string, everything: boolean): void
  /** Send what the account does not have yet. Never throws; offline, the progress stays as it is. */
  send(): Promise<void>
}

let loadedStore: LoadedStore | null = null

export function registerLessonStore(store: LoadedStore): void {
  loadedStore = store
}

function saved(): { owner?: unknown; dirty?: unknown } | null {
  try {
    const raw = localStorage.getItem(LESSONS_KEY)
    return raw ? (JSON.parse(raw) as { owner?: unknown; dirty?: unknown } | null) : null
  } catch {
    // Storage is blocked, or the entry is damaged.
    return null
  }
}

/** How long signing out waits for the progress to reach the account. */
const SEND_PATIENCE_MS = 4000

/**
 * Before signing out: progress of this account that the account does not have yet (a step done a
 * moment ago, or while offline) is sent while the session still works. Without that, it would
 * have to stay in the browser.
 */
export async function sendWaitingLessons(userId: string): Promise<void> {
  if (!loadedStore) {
    const entry = saved()
    if (entry?.owner !== userId || entry.dirty !== true) return
    try {
      // Loading the store registers it here.
      await import('./store.ts')
    } catch {
      return
    }
  }
  const store = loadedStore as LoadedStore | null
  if (!store) return
  await Promise.race([store.send(), new Promise((done) => setTimeout(done, SEND_PATIENCE_MS))])
}

/**
 * Take the progress of an account out of this browser. Progress the account never got (steps done
 * while offline) stays for the next time the same person signs in, unless `everything` is set, as
 * it is after the account was deleted.
 */
export function forgetLessonsOf(userId: string, everything: boolean): void {
  if (loadedStore) {
    loadedStore.forget(userId, everything)
    return
  }
  const entry = saved()
  if (entry?.owner !== userId) return
  if (entry.dirty === true && !everything) return
  try {
    localStorage.removeItem(LESSONS_KEY)
  } catch {
    // Storage is blocked: there is nothing this can remove.
  }
}
