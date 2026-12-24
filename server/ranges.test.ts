import { describe, expect, it } from 'vitest'
import { byteRange, isVideo, withRange } from './ranges.ts'

const ask = (headers: Record<string, string>, method = 'GET') =>
  withRange(new Request('https://lab.test/videos/loops.mp4', { method, headers }), new Response(method === 'HEAD' ? null : '0123456789', { headers: { ETag: '"a"', 'Content-Type': 'video/mp4' } }))

describe('parts of a file', () => {
  it('reads the header', () => {
    expect(byteRange('bytes=0-1', 10)).toEqual([0, 1])
    expect(byteRange('bytes=4-', 10)).toEqual([4, 9])
    expect(byteRange('bytes=-3', 10)).toEqual([7, 9])
    expect(byteRange('bytes=-30', 10)).toEqual([0, 9])
    expect(byteRange('bytes=8-99', 10)).toEqual([8, 9])
    for (const header of ['bytes=10-', 'bytes=-0']) expect(byteRange(header, 10)).toBe('none')
    for (const header of [null, '', 'bytes=-', 'bytes=3-1', 'bytes=0-1,4-5', 'lines=0-1']) expect(byteRange(header, 10)).toBeNull()
  })

  it('answers with the part, as Safari asks for it', async () => {
    const part = await ask({ Range: 'bytes=0-1' })
    expect([part.status, part.headers.get('Content-Range'), part.headers.get('Content-Type'), await part.text()]).toEqual([206, 'bytes 0-1/10', 'video/mp4', '01'])
    const beyond = await ask({ Range: 'bytes=50-' })
    expect([beyond.status, beyond.headers.get('Content-Range')]).toEqual([416, 'bytes */10'])
  })

  it('answers with the whole file otherwise, and says that parts can be had', async () => {
    for (const answer of [await ask({}), await ask({ Range: 'bytes=0-1', 'If-Range': '"b"' })]) {
      expect([answer.status, answer.headers.get('Accept-Ranges'), await answer.text()]).toEqual([200, 'bytes', '0123456789'])
    }
    expect((await ask({ Range: 'bytes=0-1' }, 'HEAD')).status).toBe(200)
    const missing = new Response('no', { status: 404 })
    expect(await withRange(new Request('https://lab.test/videos/x.mp4', { headers: { Range: 'bytes=0-1' } }), missing)).toBe(missing)
  })

  it('is for the videos only', () => {
    expect([isVideo('/videos/loops.mp4'), isVideo('/videos/loops.jpg'), isVideo('/lesson/loops')]).toEqual([true, false, false])
  })
})
