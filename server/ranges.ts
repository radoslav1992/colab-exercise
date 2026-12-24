/**
 * Parts of a file. Safari plays a video only when the server answers a request for a part of it
 * (`Range`) with that part, and Cloudflare's static assets always send the whole file. So the
 * requests for /videos/ go through the Worker, which cuts the part out here; the Node server that
 * stands in for Cloudflare does the same.
 */
export const isVideo = (pathname: string): boolean => pathname.startsWith('/videos/') && pathname.endsWith('.mp4')

/** The first and last byte that are asked for, `null` for the whole file, or `'none'` for a part that does not exist. */
export function byteRange(header: string | null, size: number): [number, number] | null | 'none' {
  // Several parts at once are allowed to be answered with the whole file.
  const match = /^bytes=(\d*)-(\d*)$/.exec(header?.trim() ?? '')
  if (!match || (match[1] === '' && match[2] === '')) return null
  if (match[1] === '') return Number(match[2]) === 0 || size === 0 ? 'none' : [Math.max(0, size - Number(match[2])), size - 1]
  const from = Number(match[1])
  const to = match[2] === '' ? size - 1 : Math.min(Number(match[2]), size - 1)
  if (match[2] !== '' && Number(match[2]) < from) return null
  return from >= size ? 'none' : [from, to]
}

/** Answer a request for a file with the part of it that was asked for. `whole` is the answer without a range. */
export async function withRange(request: Request, whole: Response): Promise<Response> {
  if (whole.status !== 200 || (request.method !== 'GET' && request.method !== 'HEAD')) return whole
  const headers = new Headers(whole.headers)
  headers.set('Accept-Ranges', 'bytes')
  // A part of a version of the file that is no longer the one served must not be joined to it.
  const same = request.headers.get('If-Range')
  const header = request.method === 'GET' && (same === null || same === headers.get('ETag')) ? request.headers.get('Range') : null
  if (!header) return new Response(whole.body, { status: 200, headers })
  const bytes = await whole.arrayBuffer()
  const range = byteRange(header, bytes.byteLength)
  if (range === null) return new Response(bytes, { status: 200, headers })
  headers.delete('Content-Length')
  if (range === 'none') {
    headers.set('Content-Range', `bytes */${bytes.byteLength}`)
    return new Response(null, { status: 416, headers })
  }
  headers.set('Content-Range', `bytes ${range[0]}-${range[1]}/${bytes.byteLength}`)
  return new Response(bytes.slice(range[0], range[1] + 1), { status: 206, headers })
}
