/**
 * Ask the AI for one draft, the way the site does, and say what came back. For checking a key or a
 * model before relying on them (README: "AI drafts and the paid plan"). It uses one draft's worth
 * of the AI service, and nothing of the site: no account, no database.
 *
 *   FAL_KEY=... npm run ai:try                      the default model
 *   FAL_KEY=... AI_MODEL=google/gemini-2.5-pro npm run ai:try "Matrix multiplication for beginners"
 *   AI_PROVIDER=fake npm run ai:try                 the fixed notebook of the fake writer, no key needed
 */
import { fakeWriter, notebookFromDraft } from '../server/ai.ts'
import { aiFromEnv } from '../server/settings.ts'

const env = process.env
const writer = env.AI_PROVIDER === 'fake' ? fakeWriter() : aiFromEnv(env)
if (!writer) {
  console.error('Set FAL_KEY (and optionally AI_MODEL), or AI_PROVIDER=fake.')
  process.exit(1)
}
const topic = process.argv.slice(2).join(' ').trim() || 'Cosine similarity between word vectors, using NumPy only'
const started = Date.now()
try {
  const { draft, usage } = await writer.write({ topic, level: 'beginner', exercises: 2, notes: '' })
  const { notebook, name, solutions } = notebookFromDraft(draft)
  const cells = notebook.cells as Array<{ cell_type: string; metadata: { tags?: string[] } }>
  const checks = cells.filter((cell) => cell.metadata.tags?.includes('check')).length
  console.log(`A draft came back in ${((Date.now() - started) / 1000).toFixed(1)} s from ${usage.model ?? 'the model'}.`)
  console.log(`  "${draft.title}" (${name}): ${cells.length} cells, ${checks} checks, ${solutions.length} solutions.`)
  console.log(`  Tokens: ${usage.inputTokens ?? '?'} in, ${usage.outputTokens ?? '?'} out.`)
  for (const [index, cell] of draft.cells.entries()) console.log(`  ${String(index + 1).padStart(2)}. ${cell.type.padEnd(8)} ${cell.source.split('\n')[0].slice(0, 70)}`)
} catch (err) {
  console.error(`No usable draft: ${(err as Error).message}`)
  process.exit(1)
}
