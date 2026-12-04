/** Things that must stay true about the project as a whole: pinned versions, headers, sample files. */
import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { config, HF_INFERENCE_VERSION, PYODIDE_VERSION, TRANSFORMERS_VERSION } from '../../src/config.ts'
import { samples } from '../../src/samples.ts'
import { headersFor, parseHeaders } from '../e2e/server.mjs'

describe('versions', () => {
  it('pins exact versions of everything that is loaded at run time', () => {
    for (const version of [PYODIDE_VERSION, TRANSFORMERS_VERSION, HF_INFERENCE_VERSION]) expect(version).toMatch(/^\d+\.\d+\.\d+$/)
    expect(config.pyodideIndexUrl).toBe(`https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`)
    expect(config.transformersUrl).toBe(`https://cdn.jsdelivr.net/npm/@huggingface/transformers@${TRANSFORMERS_VERSION}`)
    expect(config.hfInferenceUrl).toBe(`https://cdn.jsdelivr.net/npm/@huggingface/inference@${HF_INFERENCE_VERSION}/+esm`)
  })

  it('tests against the same Pyodide version that production loads from the CDN', () => {
    const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { devDependencies: Record<string, string> }
    expect(pkg.devDependencies.pyodide).toBe(PYODIDE_VERSION)
    const installed = JSON.parse(readFileSync('node_modules/pyodide/package.json', 'utf8')) as { version: string }
    expect(installed.version).toBe(PYODIDE_VERSION)
    // The loader builds its package address from its own version, in exactly this form.
    expect(readFileSync('node_modules/pyodide/pyodide.mjs', 'utf8')).toContain('https://cdn.jsdelivr.net/pyodide/v${')
  })
})

describe('the server files', () => {
  it('run as they are under Node, which strips their types but compiles nothing: no parameter properties, enums or namespaces', () => {
    // Vitest and the Worker's bundler compile TypeScript and accept those; `node server/dev.ts` does not.
    const files = readdirSync('server').filter((name) => name.endsWith('.ts') && !name.endsWith('.test.ts') && name !== 'dev.ts')
    expect(files).toContain('billing.ts')
    const load = files.map((name) => `await import('./server/${name}')`).join(';')
    execFileSync(process.execPath, ['--disable-warning=ExperimentalWarning', '--input-type=module', '-e', load], { stdio: 'pipe' })
  })
})

describe('public/_headers', () => {
  const rules = parseHeaders(readFileSync('public/_headers', 'utf8'))
  const all = Object.fromEntries(rules.find((rule) => rule.pattern.test('/index.html'))!.headers.map(([name, value]) => [name.toLowerCase(), value]))

  it('sets a Content-Security-Policy without inline or eval scripts', () => {
    const csp = Object.fromEntries(
      all['content-security-policy'].split(';').map((part) => {
        const [name, ...values] = part.trim().split(/\s+/)
        return [name, values]
      }),
    )
    expect(csp['default-src']).toEqual(["'self'"])
    expect(csp['script-src']).toEqual(["'self'", "'wasm-unsafe-eval'", 'https://cdn.jsdelivr.net', 'blob:'])
    expect(csp['object-src']).toEqual(["'none'"])
    expect(csp['base-uri']).toEqual(["'none'"])
    expect(csp['frame-ancestors']).toEqual(["'none'"])
    expect(csp['form-action']).toEqual(["'none'"])
  })

  it('sets the usual security headers, allows the microphone for this site only, and no cookies', () => {
    expect(all['x-content-type-options']).toBe('nosniff')
    expect(all['strict-transport-security']).toContain('max-age=')
    expect(all['referrer-policy']).toBe('strict-origin-when-cross-origin')
    expect(all['permissions-policy']).toContain('microphone=(self)')
    expect(all['permissions-policy']).toContain('camera=()')
    expect(Object.keys(all)).not.toContain('set-cookie')
  })

  it('lets Paddle in on the payment page only, with one policy of its own, not two added up', () => {
    const csp = (path: string) => headersFor(rules, path)['Content-Security-Policy']
    const pay = headersFor(rules, '/checkout')
    // Exactly one policy, the page's own: the general one is detached, so the two are not joined with a comma.
    expect(pay['Content-Security-Policy']).not.toContain(',')
    expect(pay['Content-Security-Policy']).toContain("script-src 'self' https://*.paddle.com;")
    expect(pay['Content-Security-Policy']).toContain('frame-src https://*.paddle.com;')
    expect(pay['Content-Security-Policy']).not.toContain('jsdelivr')
    expect(pay['Content-Security-Policy']).not.toContain('wasm-unsafe-eval')
    expect(pay['Content-Security-Policy']).toContain("frame-ancestors 'none'")
    expect(pay['Content-Security-Policy']).toContain("object-src 'none'")
    expect(pay['Permissions-Policy']).toContain('payment=(self "https://*.paddle.com")')
    expect(pay['Permissions-Policy']).toContain('microphone=()')
    // The other security headers stay on the page.
    expect(pay['X-Frame-Options']).toBe('DENY')
    expect(pay['Strict-Transport-Security']).toContain('max-age=')
    // Nothing else on the site loads or frames anything from Paddle.
    for (const path of ['/', '/playground', '/plan', '/courses', '/assets/app.js', '/checkout.html', '/checkout/']) {
      const headers = headersFor(rules, path)
      expect(JSON.stringify(headers), path).not.toContain('paddle')
      expect(headers['Content-Security-Policy'], path).toBe(csp('/'))
    }
  })

  it('combines the rules of an address the way Cloudflare does', () => {
    const made = parseHeaders('/*\n  A: one\n  B: keep\n/x\n  ! A\n  A: two\n  B: more\n/x/*\n  ! B\n')
    expect(headersFor(made, '/other')).toEqual({ A: 'one', B: 'keep' })
    // A detached header is taken away first, then the rule's own is set; one that was not detached is added to.
    expect(headersFor(made, '/x')).toEqual({ A: 'two', B: 'keep, more' })
    expect(headersFor(made, '/x/y')).toEqual({ A: 'one' })
  })

  it('does not enable cross-origin isolation in this prototype', () => {
    expect(Object.keys(all)).not.toContain('cross-origin-opener-policy')
    expect(Object.keys(all)).not.toContain('cross-origin-embedder-policy')
  })
})

describe('sample notebooks', () => {
  it('has a file for every entry of the menu, and the other way round', async () => {
    const { readdirSync } = await import('node:fs')
    expect(samples.map((sample) => sample.file).sort()).toEqual(readdirSync('notebooks').filter((name) => name.endsWith('.ipynb')).sort())
    for (const sample of samples) expect(existsSync(`notebooks/${sample.file}`)).toBe(true)
  })
})
