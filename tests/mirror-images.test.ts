/**
 * `scripts/mirror-images.ts` tests. Offline and deterministic: every download is
 * a fake `fetch` answering from the bytes below, `throttleMs` is zero so no test
 * waits, and each corpus is a throwaway directory.
 *
 * The cases are the promises the script makes: the Cloudinary transform happens
 * before the request, the file name is the content hash, the record keeps the
 * organiser's URL in `image.origin`, and a second run does not touch anything.
 */

import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it, vi } from 'vitest'

import type { EventFrontmatter } from '../shared/event-schema'
import { parseMarkdownFrontmatter } from '../scripts/events-validate'
import { renderEventFile } from '../scripts/ingest/normalize'
import {
  CLOUDINARY_TRANSFORM,
  formatReport,
  imageFileName,
  mirrorEventFile,
  mirrorImages,
  transformImageUrl,
} from '../scripts/mirror-images'

const BODY = 'O evento acontece no sábado, das 9h às 18h.\n'
const CLOUDINARY_SRC
  = 'https://res.cloudinary.com/demo/image/fetch/c_scale,w_2560/https://example.test/banner.png'
const IMAGE_BYTES = new Uint8Array([0xFF, 0xD8, 0xFF, 0xE0, 1, 2, 3, 4, 5, 6, 7, 8])

const roots: string[] = []

afterAll(() => {
  for (const root of roots) rmSync(root, { recursive: true, force: true })
})

function makeRoot(): string {
  const root = mkdtempSync(join(tmpdir(), 'mirror-images-'))
  roots.push(root)
  mkdirSync(join(root, 'content', 'events', '2026'), { recursive: true })
  return root
}

function frontmatter(src: string | null): EventFrontmatter {
  return {
    name: 'Evento de teste',
    status: 'confirmed',
    startDate: '2026-03-01T09:00:00-03:00',
    timezone: 'America/Sao_Paulo',
    allDay: false,
    format: 'in-person',
    city: 'São Paulo',
    state: 'SP',
    country: 'BR',
    isFree: true,
    price: null,
    links: [],
    tickets: null,
    c4p: null,
    categories: ['web'],
    image: { src, alt: 'Cartaz', credit: 'https://example.test/evento' },
    sources: [],
    verifiedAt: null,
  }
}

function writeRecord(root: string, slug: string, src: string | null, body = BODY): string {
  const path = join(root, 'content', 'events', '2026', `${slug}.md`)
  writeFileSync(path, renderEventFile(frontmatter(src), body), 'utf8')
  return path
}

function imageResponse(bytes: Uint8Array<ArrayBuffer> = IMAGE_BYTES, contentType = 'image/jpeg'): Response {
  return new Response(bytes, { status: 200, headers: { 'content-type': contentType } })
}

function mirror(root: string, fetchImpl: typeof fetch, extra: { write?: boolean } = {}) {
  const lines: string[] = []
  return mirrorImages({
    root,
    fetchImpl,
    throttleMs: 0,
    write: extra.write,
    log: (line: string) => lines.push(line),
  }).then(report => ({ report, lines }))
}

describe('transformImageUrl', () => {
  it('replaces the transform of a fetch URL and keeps the proxied URL', () => {
    expect(transformImageUrl(CLOUDINARY_SRC)).toBe(
      `https://res.cloudinary.com/demo/image/fetch/${CLOUDINARY_TRANSFORM}/https://example.test/banner.png`,
    )
  })

  it('replaces the transform of an upload URL and keeps the public id', () => {
    expect(transformImageUrl(
      'https://res.cloudinary.com/demo/image/upload/c_fill,dpr_2,f_auto,g_center,q_auto:good/v1/gcs/banner.png',
    )).toBe(
      `https://res.cloudinary.com/demo/image/upload/${CLOUDINARY_TRANSFORM}/v1/gcs/banner.png`,
    )
  })

  it('inserts the transform when the segment after the verb is a version', () => {
    expect(transformImageUrl(
      'https://res.cloudinary.com/dmslsrxjq/image/upload/v1786388391/codecon-events/events/lj74.png',
    )).toBe(
      `https://res.cloudinary.com/dmslsrxjq/image/upload/${CLOUDINARY_TRANSFORM}/v1786388391/codecon-events/events/lj74.png`,
    )
  })

  it('inserts the transform when there is no transform segment at all', () => {
    expect(transformImageUrl(
      'https://res.cloudinary.com/demo/image/upload/codecon-events/events/lj74.png',
    )).toBe(
      `https://res.cloudinary.com/demo/image/upload/${CLOUDINARY_TRANSFORM}/codecon-events/events/lj74.png`,
    )
  })

  it('leaves other hosts and non-URLs untouched', () => {
    expect(transformImageUrl('https://guild.host/media/banner.png')).toBe('https://guild.host/media/banner.png')
    expect(transformImageUrl('/img/events/abc.png')).toBe('/img/events/abc.png')
  })
})

describe('imageFileName', () => {
  it('uses the first 12 hex chars of the sha256 of the bytes', () => {
    expect(imageFileName(IMAGE_BYTES, 'jpg')).toBe('09b5552834e9.jpg')
  })
})

describe('mirrorImages', () => {
  it('downloads the transformed Cloudinary URL and hashes the file name', async () => {
    const root = makeRoot()
    const path = writeRecord(root, 'evento-teste', CLOUDINARY_SRC)
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(imageResponse())

    const { report } = await mirror(root, fetchImpl, { write: true })

    expect(fetchImpl).toHaveBeenCalledTimes(1)
    expect(String(fetchImpl.mock.calls[0]?.[0])).toBe(transformImageUrl(CLOUDINARY_SRC))
    expect(String(fetchImpl.mock.calls[0]?.[0])).toContain(CLOUDINARY_TRANSFORM)
    expect(String(fetchImpl.mock.calls[0]?.[0])).not.toContain('w_2560')

    expect(report.total).toBe(1)
    expect(report.mirrored).toHaveLength(1)
    expect(report.bytes).toBe(IMAGE_BYTES.byteLength)

    const files = readdirSync(join(root, 'public', 'img', 'events'))
    expect(files).toEqual([imageFileName(IMAGE_BYTES, 'jpg')])
    expect(readFileSync(join(root, 'public', 'img', 'events', files[0]!)).byteLength)
      .toBe(IMAGE_BYTES.byteLength)

    const parsed = parseMarkdownFrontmatter(readFileSync(path, 'utf8'))
    const image = parsed?.data.image as Record<string, unknown>
    expect(image.src).toBe(`/img/events/${imageFileName(IMAGE_BYTES, 'jpg')}`)
    expect(image.origin).toBe(CLOUDINARY_SRC)
    expect(image.alt).toBe('Cartaz')
    expect(image.credit).toBe('https://example.test/evento')
    // The canonical file has one blank line between the fence and the body.
    expect(parsed?.body).toBe(`\n${BODY}`)
    expect(parsed?.data.name).toBe('Evento de teste')
  })

  it('derives the extension from the content-type', async () => {
    const root = makeRoot()
    const path = writeRecord(root, 'evento-png', 'https://guild.host/media/banner')
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(imageResponse(IMAGE_BYTES, 'image/png'))

    await mirror(root, fetchImpl, { write: true })

    expect(readdirSync(join(root, 'public', 'img', 'events'))).toEqual([
      imageFileName(IMAGE_BYTES, 'png'),
    ])
    const parsed = parseMarkdownFrontmatter(readFileSync(path, 'utf8'))
    expect((parsed?.data.image as Record<string, unknown>).src)
      .toBe(`/img/events/${imageFileName(IMAGE_BYTES, 'png')}`)
  })

  it('skips an oversized response with a warning and writes nothing', async () => {
    const root = makeRoot()
    const path = writeRecord(root, 'evento-grande', 'https://images.sympla.com.br/banner.jpg')
    const before = readFileSync(path, 'utf8')
    // Above the 2 MB ceiling, which exists because a legitimate 1080x1350
    // portrait card weighs 1.7 MB.
    const huge = new Uint8Array(2_200_000)
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(imageResponse(huge, 'image/png'))

    const { report, lines } = await mirror(root, fetchImpl, { write: true })

    expect(report.mirrored).toEqual([])
    expect(report.skipped).toHaveLength(1)
    expect(report.skipped[0]?.failure).toBe('too-large')
    expect(report.bytes).toBe(0)
    expect(lines.join('\n')).toContain('too-large')
    expect(() => readdirSync(join(root, 'public', 'img', 'events'))).toThrow()
    expect(readFileSync(path, 'utf8')).toBe(before)
  })

  it('skips a non-image content-type', async () => {
    const root = makeRoot()
    const path = writeRecord(root, 'evento-html', 'https://guild.host/media/banner')
    const before = readFileSync(path, 'utf8')
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockResolvedValue(imageResponse(new TextEncoder().encode('<html></html>'), 'text/html'))

    const { report, lines } = await mirror(root, fetchImpl, { write: true })

    expect(report.skipped.map(result => result.failure)).toEqual(['bad-type'])
    expect(lines.join('\n')).toContain('bad-type')
    expect(readFileSync(path, 'utf8')).toBe(before)
  })

  it('skips a fetch failure and a URL that is not http(s)', async () => {
    const root = makeRoot()
    writeRecord(root, 'evento-404', 'https://guild.host/media/gone.jpg')
    writeRecord(root, 'evento-relativo', '/assets/banner.png')
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(new Response('not found', { status: 404 }))

    const { report } = await mirror(root, fetchImpl, { write: true })

    expect(report.skipped.map(result => result.failure)).toEqual(['fetch-failed', 'invalid-url'])
    // Only the http URL was requested; `/assets/...` is refused before the fetch.
    expect(fetchImpl).toHaveBeenCalledTimes(1)
  })

  it('does nothing on a second run over the same record', async () => {
    const root = makeRoot()
    const path = writeRecord(root, 'evento-teste', CLOUDINARY_SRC)
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(imageResponse())

    const first = await mirror(root, fetchImpl, { write: true })
    expect(first.report.mirrored).toHaveLength(1)
    const afterFirst = readFileSync(path, 'utf8')
    const fileAfterFirst = readdirSync(join(root, 'public', 'img', 'events'))

    const second = await mirror(root, fetchImpl, { write: true })

    expect(fetchImpl).toHaveBeenCalledTimes(1)
    expect(second.report.mirrored).toEqual([])
    expect(second.report.alreadyLocal).toHaveLength(1)
    expect(second.report.total).toBe(1)
    expect(readFileSync(path, 'utf8')).toBe(afterFirst)
    expect(readdirSync(join(root, 'public', 'img', 'events'))).toEqual(fileAfterFirst)
  })

  it('writes one file for two records sharing a picture', async () => {
    const root = makeRoot()
    writeRecord(root, 'evento-a', CLOUDINARY_SRC)
    writeRecord(root, 'evento-b', CLOUDINARY_SRC)
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(imageResponse())

    const { report } = await mirror(root, fetchImpl, { write: true })

    expect(report.mirrored).toHaveLength(2)
    expect(readdirSync(join(root, 'public', 'img', 'events'))).toHaveLength(1)
    expect(report.mirrored[0]?.target).toBe(report.mirrored[1]?.target)
  })

  it('writes nothing on a dry run but reports what it would mirror', async () => {
    const root = makeRoot()
    const path = writeRecord(root, 'evento-teste', CLOUDINARY_SRC)
    const before = readFileSync(path, 'utf8')
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(imageResponse())

    const { report } = await mirror(root, fetchImpl)

    expect(report.mirrored).toHaveLength(1)
    expect(report.write).toBe(false)
    expect(readFileSync(path, 'utf8')).toBe(before)
    expect(() => readdirSync(join(root, 'public', 'img', 'events'))).toThrow()
    expect(formatReport(report)).toContain('dry-run')
  })
})

describe('mirrorEventFile: one record, in place', () => {
  function mirrorOne(
    root: string,
    file: string,
    fetchImpl?: typeof fetch,
    extra: { write?: boolean } = {},
  ) {
    const lines: string[] = []
    return mirrorEventFile(file, {
      root,
      fetchImpl,
      throttleMs: 0,
      write: extra.write ?? true,
      log: (line: string) => lines.push(line),
    }).then(outcome => ({ outcome, lines }))
  }

  it('downloads, names the file by its bytes and points the record at it', async () => {
    const root = makeRoot()
    const path = writeRecord(root, 'evento-teste', CLOUDINARY_SRC)
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(imageResponse())

    // A repo-relative path and an absolute one address the same record.
    const { outcome } = await mirrorOne(
      root,
      'content/events/2026/evento-teste.md',
      fetchImpl,
    )

    expect(outcome.status).toBe('mirrored')
    expect(outcome.file).toBe('content/events/2026/evento-teste.md')
    expect(outcome.url).toBe(CLOUDINARY_SRC)
    expect(outcome.target).toBe(`/img/events/${imageFileName(IMAGE_BYTES, 'jpg')}`)
    expect(outcome.bytes).toBe(IMAGE_BYTES.byteLength)
    expect(fetchImpl).toHaveBeenCalledTimes(1)

    const image = parseMarkdownFrontmatter(readFileSync(path, 'utf8'))?.data.image as Record<string, unknown>
    expect(image.src).toBe(outcome.target)
    expect(image.origin).toBe(CLOUDINARY_SRC)
    expect(readdirSync(join(root, 'public', 'img', 'events'))).toEqual([
      imageFileName(IMAGE_BYTES, 'jpg'),
    ])
  })

  it('reports a record with no image as nothing to do, and requests nothing', async () => {
    const root = makeRoot()
    writeRecord(root, 'sem-imagem', null)
    const fetchImpl = vi.fn<typeof fetch>()

    const { outcome } = await mirrorOne(root, 'content/events/2026/sem-imagem.md', fetchImpl)

    expect(outcome.status).toBe('no-image')
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('leaves a record that already points at /img/ untouched', async () => {
    const root = makeRoot()
    const path = writeRecord(root, 'ja-local', '/img/events/abc.jpg')
    const before = readFileSync(path, 'utf8')
    const fetchImpl = vi.fn<typeof fetch>()

    const { outcome } = await mirrorOne(root, path, fetchImpl)

    expect(outcome.status).toBe('already-local')
    expect(fetchImpl).not.toHaveBeenCalled()
    expect(readFileSync(path, 'utf8')).toBe(before)
  })

  it('keeps the record byte-identical when the download fails, and says why', async () => {
    const root = makeRoot()
    const path = writeRecord(root, 'evento-404', 'https://guild.host/media/gone.jpg')
    const before = readFileSync(path, 'utf8')
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(new Response('gone', { status: 404 }))

    const { outcome, lines } = await mirrorOne(root, path, fetchImpl)

    expect(outcome.status).toBe('skipped')
    expect(outcome.failure).toBe('fetch-failed')
    expect(readFileSync(path, 'utf8')).toBe(before)
    expect(() => readdirSync(join(root, 'public', 'img', 'events'))).toThrow()
    expect(lines.join('\n')).toContain('fetch-failed')
  })
})
