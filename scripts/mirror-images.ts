/**
 * `jiti scripts/mirror-images.ts [--write] [--root <dir>]`
 *
 * 210 event records point `image.src` at the organiser's server. When that file
 * disappears the card loses its cover, which already happened with the Python
 * Brasil 2025 banner. Downloading each banner into `public/img/events/` turns
 * someone else's retention policy into a file in this repository.
 *
 * The reason this is not a `curl` loop:
 *
 * 1. **Cloudinary serves a phone book.** 166 of the URLs are
 *    `res.cloudinary.com/<cloud>/image/{fetch|upload}/<transform>/...` and the
 *    stored size is often above 300 KB. The first path segment after
 *    `fetch/`/`upload/` is the transformation, so swapping it for
 *    `c_fill,w_800,h_450,f_auto,q_auto` returns the same picture at ~35 KB.
 *    Everything after that segment — a version, further transforms, or the
 *    remote URL `fetch` is proxying — is kept byte for byte.
 * 2. **Names are content.** The file is `<sha256[0..12]>.<ext>`, so two events
 *    that share a banner share one file and a re-run is a no-op.
 * 3. **The original URL is not lost.** It moves to `image.origin`, a URL field
 *    in `shared/event-schema.ts`, so the provenance of a mirrored banner
 *    survives the rewrite.
 * 4. **The write is paranoia-checked.** Only the `image` block changes, the
 *    file is re-rendered by `renderEventFile` (the ingest's renderer), and it
 *    is re-parsed before being kept: any other frontmatter key or a single
 *    changed body byte refuses the write.
 *
 * Dry run is the default and it still fetches — the hash, the size check and
 * the extension all come from the bytes, so an estimate that does not fetch is
 * a guess. It writes nothing: not the image, not the record.
 *
 * This file is also the write path, not only a one-off pass: `mirrorEventFile`
 * is the per-record half, and both `scripts/ingest/run.ts` (after a `--write`
 * ingest) and `scripts/apply-issue-new-event.ts` (before a submission reports
 * success) call it, so an event that enters the archive enters with its image
 * already local. The CLI below is that same function in a loop over the corpus.
 */

import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

import type { EventFrontmatter } from '../shared/event-schema'
import { parseMarkdownFrontmatter } from './events-validate'
import { EVENTS_DIR, renderEventFile, TEMPLATE_FILE } from './ingest/normalize'
import { http } from './ingest/types'

/** Where a mirrored banner lands, repo-relative. */
export const IMAGE_DIR = 'public/img/events'
/** The `image.src` prefix that marks a record as already mirrored. */
export const LOCAL_IMAGE_PREFIX = '/img/events/'
/** A banner above this size is refused instead of shipped: 1.5 MB. */
// 2 MB: the largest legitimate banner in the corpus is a 1080x1350 portrait
// card at 1.7 MB, and refusing it left one record hotlinking.
export const MAX_IMAGE_BYTES = 2_097_152
/** Cloudinary's `c_fill` at 16:9, in the size the card actually renders. */
export const CLOUDINARY_TRANSFORM = 'c_fill,w_800,h_450,f_auto,q_auto'

const CLOUDINARY_HOST = 'res.cloudinary.com'
const HASH_LENGTH = 12
const BIGGEST_LIMIT = 10

const IMAGE_EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}

const REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')

/**
 * A Cloudinary transformation component: a short flag, an underscore, a value
 * (`c_fill`, `w_800`, `q_auto:good`, `dpr_2.0`). A public id like
 * `codecon-events` and a version like `v1786388391` match neither, which is how
 * a URL that carries no transform is told apart from one that does.
 */
const TRANSFORM_COMPONENT = /^[a-z]{1,4}_[^/]+$/i

function looksLikeTransform(segment: string): boolean {
  return segment.length > 0 && segment.split(',').every(part => TRANSFORM_COMPONENT.test(part))
}

/**
 * The URL to download for a record's `image.src`.
 *
 * A Cloudinary `fetch`/`upload` URL gets the transform right after the verb
 * replaced; a URL whose first segment is a version or the public id itself gets
 * the transform inserted before it, because replacing the public id would
 * download a 404. Any other host is returned untouched.
 */
export function transformImageUrl(url: string): string {
  let parsed: URL
  try {
    parsed = new URL(url)
  }
  catch {
    return url
  }
  if (parsed.hostname !== CLOUDINARY_HOST) return url

  const verb = /\/image\/(fetch|upload)\//.exec(parsed.pathname)
  if (!verb) return url

  const head = parsed.pathname.slice(0, verb.index + verb[0].length)
  const rest = parsed.pathname.slice(head.length)
  const slash = rest.indexOf('/')
  const segment = slash === -1 ? rest : rest.slice(0, slash)
  const tail = slash === -1 ? '' : rest.slice(slash)

  const pathname = looksLikeTransform(segment)
    ? `${head}${CLOUDINARY_TRANSFORM}${tail}`
    : `${head}${CLOUDINARY_TRANSFORM}/${rest}`

  return `${parsed.origin}${pathname}${parsed.search}`
}

/** The extension for a response's content-type, or `null` when it is not an image. */
export function extensionForContentType(contentType: string | null | undefined): string | null {
  if (!contentType) return null
  const mime = contentType.split(';')[0]?.trim().toLowerCase() ?? ''
  return IMAGE_EXTENSIONS[mime] ?? null
}

/** Content-addressed name: the same bytes always produce the same file. */
export function imageFileName(bytes: Uint8Array, extension: string): string {
  const digest = createHash('sha256').update(bytes).digest('hex')
  return `${digest.slice(0, HASH_LENGTH)}.${extension}`
}

export type ImageFetchFailure =
  /** Not an http(s) URL, so it is not something to download. */
  | 'invalid-url'
  /** The request itself failed: DNS, timeout, HTTP 4xx/5xx. */
  | 'fetch-failed'
  /** Answered with something that is not a jpeg/png/webp. */
  | 'bad-type'
  /** Bigger than `MAX_IMAGE_BYTES`; a banner is not worth a megabyte. */
  | 'too-large'

export type ImageFetchResult =
  | { ok: true, bytes: Uint8Array, extension: string }
  | { ok: false, failure: ImageFetchFailure, detail: string }

export interface ImageFetchOptions {
  /** `fetch` injection point; tests pass a fake so no test touches the network. */
  fetchImpl?: typeof fetch
  /** Minimum spacing between two requests to the same host. Default 1000 ms. */
  throttleMs?: number
  /** Size ceiling, default `MAX_IMAGE_BYTES`. */
  maxBytes?: number
}

/**
 * One image downloader, created per run so every request shares the same
 * per-host throttle the adapters use (`http()` in `ingest/types.ts`).
 */
export function createImageFetcher(options: ImageFetchOptions = {}) {
  const maxBytes = options.maxBytes ?? MAX_IMAGE_BYTES
  const client = http({ fetchImpl: options.fetchImpl, throttleMs: options.throttleMs })

  return async function fetchImage(url: string): Promise<ImageFetchResult> {
    let parsed: URL
    try {
      parsed = new URL(url)
    }
    catch {
      return { ok: false, failure: 'invalid-url', detail: `não é uma URL: ${url}` }
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { ok: false, failure: 'invalid-url', detail: `${parsed.protocol} não é http(s): ${url}` }
    }

    let response: Response
    try {
      response = await client(url)
    }
    catch (error) {
      return {
        ok: false,
        failure: 'fetch-failed',
        detail: `${error instanceof Error ? error.message : String(error)} (${url})`,
      }
    }
    if (!response.ok) {
      return { ok: false, failure: 'fetch-failed', detail: `HTTP ${response.status} em ${url}` }
    }

    const contentType = response.headers.get('content-type')
    const extension = extensionForContentType(contentType)
    if (!extension) {
      // Refused before the body is read: downloading an HTML error page to
      // discover it is not a banner helps nobody.
      return {
        ok: false,
        failure: 'bad-type',
        detail: `${contentType ?? '(sem content-type)'} em ${url}`,
      }
    }

    const declared = Number(response.headers.get('content-length') ?? Number.NaN)
    if (Number.isFinite(declared) && declared > maxBytes) {
      return { ok: false, failure: 'too-large', detail: `${declared} bytes em ${url}` }
    }
    const bytes = new Uint8Array(await response.arrayBuffer())
    if (bytes.byteLength > maxBytes) {
      return { ok: false, failure: 'too-large', detail: `${bytes.byteLength} bytes em ${url}` }
    }
    return { ok: true, bytes, extension }
  }
}

/** Structural equality; order-insensitive for objects, so YAML key order is not a diff. */
function sameValue(left: unknown, right: unknown): boolean {
  if (left === right) return true
  if (Array.isArray(left) || Array.isArray(right)) {
    if (!Array.isArray(left) || !Array.isArray(right)) return false
    if (left.length !== right.length) return false
    return left.every((entry, index) => sameValue(entry, right[index]))
  }
  if (typeof left === 'object' && left !== null && typeof right === 'object' && right !== null) {
    const leftKeys = Object.keys(left)
    const rightKeys = Object.keys(right)
    if (leftKeys.length !== rightKeys.length) return false
    return leftKeys.every(key =>
      Object.hasOwn(right, key) && sameValue((left as Record<string, unknown>)[key], (right as Record<string, unknown>)[key]),
    )
  }
  return false
}

export type MirrorFailure = ImageFetchFailure | 'frontmatter' | 'render-drift'

/** One record's outcome, whether it was rewritten or refused. */
export interface MirrorResult {
  /** Repo-relative path, e.g. `content/events/2026/x.md`. */
  file: string
  /** The URL the record carried, kept in `image.origin` when mirrored. */
  url: string
  /** The URL actually requested (transformed, for Cloudinary). */
  downloadUrl: string
  /** `/img/events/<hash>.<ext>`, once the bytes are known. */
  target?: string
  bytes?: number
  failure?: MirrorFailure
  detail?: string
}

export interface MirrorReport {
  write: boolean
  /** Records with an `image.src`; the denominator of every count below. */
  total: number
  mirrored: MirrorResult[]
  alreadyLocal: MirrorResult[]
  skipped: MirrorResult[]
  /** Bytes of the images that pass every check: what would land in the repo. */
  bytes: number
  /** The largest mirrored files, for a look at what the repo is about to carry. */
  biggest: MirrorResult[]
}

export interface MirrorOptions {
  /** Repository root; defaults to the repo this script lives in. */
  root?: string
  /** `fetch` injection point, forwarded to `http()`. */
  fetchImpl?: typeof fetch
  /** Per-host spacing, default 1000 ms. */
  throttleMs?: number
  maxBytes?: number
  /** Write the image and the rewritten record. Default false. */
  write?: boolean
  /** Where warnings go; `console.log` by default, a collector in tests. */
  log?: (line: string) => void
}

export interface MirrorFileContext {
  /** Repository root: the outcome's `file` is relative to it and the image lands
   * in `<root>/public/img/events/`. Defaults to the repo this script lives in. */
  root?: string
  /** Write the image and the rewritten record. Default false. */
  write?: boolean
  /** The downloader to use; one per run keeps the per-host throttle shared
   * between records. Built from `fetchImpl`/`throttleMs`/`maxBytes` when omitted. */
  fetchImage?: (url: string) => Promise<ImageFetchResult>
  fetchImpl?: typeof fetch
  throttleMs?: number
  maxBytes?: number
  /** Where warnings go; `console.log` by default, a collector in tests. */
  log?: (line: string) => void
}

export type MirrorFileStatus =
  /** Rewritten to point at a file that is now in the repository. */
  | 'mirrored'
  /** Already pointing at `/img/...`: nothing to download, nothing to rewrite. */
  | 'already-local'
  /** Remote, but refused (`failure` says why): the record keeps the URL. */
  | 'skipped'
  /** No readable frontmatter; not counted as a record with an image. */
  | 'unreadable'
  /** Readable, but carries no `image.src`: not an image record at all. */
  | 'no-image'

/** One record's outcome: `MirrorResult` plus what actually happened to it. */
export interface MirrorFileOutcome extends MirrorResult {
  status: MirrorFileStatus
}

function listEventFiles(root: string): string[] {
  const files: string[] = []
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name)
      if (entry.isDirectory()) {
        walk(path)
        continue
      }
      if (!entry.isFile() || !entry.name.endsWith('.md')) continue
      if (entry.name === TEMPLATE_FILE) continue
      files.push(path)
    }
  }
  try {
    walk(join(root, EVENTS_DIR))
  }
  catch {
    return []
  }
  return files.sort()
}

/**
 * Everything the rewrite must not touch. `image` is the block being changed, so
 * it is compared field by field by its caller instead of wholesale.
 */
function driftFields(before: Record<string, unknown>, after: Record<string, unknown>): string[] {
  const keys = new Set([...Object.keys(before), ...Object.keys(after)])
  const drifted: string[] = []
  for (const key of keys) {
    if (key === 'image') continue
    if (!sameValue(before[key], after[key])) drifted.push(key)
  }
  return drifted
}

/** The `image` block must keep every field except the two this script sets. */
function imageDrift(
  before: Record<string, unknown>,
  after: Record<string, unknown>,
  expected: { src: string, origin: string },
): string[] {
  const drifted: string[] = []
  if (after.src !== expected.src) drifted.push(`src = ${String(after.src)}`)
  if (after.origin !== expected.origin) drifted.push(`origin = ${String(after.origin)}`)
  for (const [key, value] of Object.entries(before)) {
    if (key === 'src' || key === 'origin') continue
    if (!sameValue(value, after[key])) drifted.push(key)
  }
  for (const key of Object.keys(after)) {
    if (key in before || key === 'origin') continue
    drifted.push(`${key} (novo)`)
  }
  return drifted
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null
  return value as Record<string, unknown>
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function warning(reason: MirrorFailure, result: MirrorResult): string {
  return `aviso: ${result.file}: ${reason}: ${result.detail ?? result.url}`
}

const FAILURE_LABELS: Record<MirrorFailure, string> = {
  'invalid-url': 'URL não http(s)',
  'fetch-failed': 'falha no download',
  'bad-type': 'content-type que não é imagem',
  'too-large': 'maior que 1.5 MB',
  'frontmatter': 'arquivo sem frontmatter legível',
  'render-drift': 'o renderer mudaria outro campo',
}

/**
 * Mirrors ONE record, in place: read it, download what its `image.src` points at,
 * and — with `write` — save the bytes under `public/img/events/` and rewrite the
 * `image` block to point at them. The single-file path the CLI and the ingest
 * share, so "mirroring" means exactly one thing in this repository.
 *
 * Never throws for a refusal: the record staying remote is an outcome
 * (`status`, `failure`), not an error. A path that cannot be read does throw.
 */
export async function mirrorEventFile(
  path: string,
  context: MirrorFileContext = {},
): Promise<MirrorFileOutcome> {
  const root = context.root ?? REPO_ROOT
  const write = context.write === true
  const log = context.log ?? ((line: string) => console.log(line))
  const fetchImage = context.fetchImage ?? createImageFetcher({
    fetchImpl: context.fetchImpl,
    throttleMs: context.throttleMs,
    maxBytes: context.maxBytes,
  })

  const absolutePath = resolve(root, path)
  const file = relative(root, absolutePath).split(sep).join('/')
  const source = readFileSync(absolutePath, 'utf8')

  let parsed: { data: Record<string, unknown>, body: string } | null
  try {
    parsed = parseMarkdownFrontmatter(source)
  }
  catch {
    parsed = null
  }
  if (!parsed) {
    const outcome: MirrorFileOutcome = {
      status: 'unreadable',
      file,
      url: '',
      downloadUrl: '',
      failure: 'frontmatter',
    }
    log(warning('frontmatter', outcome))
    return outcome
  }

  const data = parsed.data
  const image = asRecord(data.image)
  const src = typeof image?.src === 'string' ? image.src.trim() : ''
  if (!image || !src) return { status: 'no-image', file, url: '', downloadUrl: '' }

  const downloadUrl = transformImageUrl(src)

  // `/img/...` is already this repository (or a hand-placed asset); nothing to
  // download, and re-running must not touch the record.
  if (src.startsWith('/img/')) {
    return { status: 'already-local', file, url: src, downloadUrl: src }
  }

  const fetched = await fetchImage(downloadUrl)
  if (!fetched.ok) {
    const outcome: MirrorFileOutcome = {
      status: 'skipped',
      file,
      url: src,
      downloadUrl,
      failure: fetched.failure,
      detail: fetched.detail,
    }
    log(warning(fetched.failure, outcome))
    return outcome
  }

  const target = `${LOCAL_IMAGE_PREFIX}${imageFileName(fetched.bytes, fetched.extension)}`
  const nextData = { ...data, image: { ...image, src: target, origin: src } }
  const markdown = renderEventFile(nextData as unknown as EventFrontmatter, parsed.body)

  // The renderer rewrites the whole file. Prove it touched only `image`
  // before keeping the result: a dropped key here is a silent data loss.
  const rewritten = parseMarkdownFrontmatter(markdown)
  const drifted = rewritten
    ? [
        ...driftFields(data, rewritten.data),
        ...imageDrift(image, asRecord(rewritten.data.image) ?? {}, { src: target, origin: src }),
      ]
    : ['(frontmatter)']
  if (!rewritten || drifted.length > 0 || rewritten.body !== parsed.body) {
    const detail = drifted.length > 0
      ? `o renderer alteraria: ${drifted.join(', ')}`
      : 'o renderer alteraria o corpo do arquivo'
    const outcome: MirrorFileOutcome = {
      status: 'skipped',
      file,
      url: src,
      downloadUrl,
      target,
      bytes: fetched.bytes.byteLength,
      failure: 'render-drift',
      detail,
    }
    log(warning('render-drift', outcome))
    return outcome
  }

  if (write) {
    const destination = join(root, IMAGE_DIR, target.slice(LOCAL_IMAGE_PREFIX.length))
    mkdirSync(dirname(destination), { recursive: true })
    // Content-addressed: two events sharing a banner write the same bytes.
    if (!existsSync(destination)) writeFileSync(destination, fetched.bytes)
    writeFileSync(absolutePath, markdown, 'utf8')
  }

  return {
    status: 'mirrored',
    file,
    url: src,
    downloadUrl,
    target,
    bytes: fetched.bytes.byteLength,
  }
}

/**
 * Reads every record with an `image.src`, downloads what is still remote, and —
 * with `write` — saves the image and rewrites the record to point at it.
 */
export async function mirrorImages(options: MirrorOptions = {}): Promise<MirrorReport> {
  const root = options.root ?? REPO_ROOT
  const write = options.write === true
  const log = options.log ?? ((line: string) => console.log(line))
  const fetchImage = createImageFetcher({
    fetchImpl: options.fetchImpl,
    throttleMs: options.throttleMs,
    maxBytes: options.maxBytes,
  })

  const report: MirrorReport = {
    write,
    total: 0,
    mirrored: [],
    alreadyLocal: [],
    skipped: [],
    bytes: 0,
    biggest: [],
  }

  for (const absolutePath of listEventFiles(root)) {
    const outcome = await mirrorEventFile(absolutePath, {
      root,
      write,
      fetchImage,
      log,
    })
    const { status, ...result } = outcome
    if (status === 'unreadable') {
      // Not an image record: it was never part of the denominator.
      report.skipped.push(result)
      continue
    }
    if (status === 'no-image') continue

    report.total += 1
    if (status === 'already-local') {
      report.alreadyLocal.push(result)
      continue
    }
    if (status === 'skipped') {
      report.skipped.push(result)
      continue
    }
    report.mirrored.push(result)
    report.bytes += result.bytes ?? 0
  }

  report.biggest = [...report.mirrored]
    .sort((left, right) => (right.bytes ?? 0) - (left.bytes ?? 0))
    .slice(0, BIGGEST_LIMIT)

  return report
}

/** The summary the CLI prints: counts, refusal reasons, bytes, largest files. */
export function formatReport(report: MirrorReport): string {
  const lines: string[] = []
  const verb = report.write ? 'espelhado' : 'espelhado (dry-run)'
  lines.push(`eventos com image.src: ${report.total}`)
  lines.push(`já local: ${report.alreadyLocal.length}`)
  lines.push(`${verb}: ${report.mirrored.length}`)
  lines.push(`ignorado: ${report.skipped.length}`)

  const byFailure = new Map<MirrorFailure, number>()
  for (const result of report.skipped) {
    if (!result.failure) continue
    byFailure.set(result.failure, (byFailure.get(result.failure) ?? 0) + 1)
  }
  for (const [failure, count] of [...byFailure].sort((left, right) => right[1] - left[1])) {
    lines.push(`   ${FAILURE_LABELS[failure]}: ${count}`)
  }

  lines.push(`bytes baixados: ${formatBytes(report.bytes)}`)
  if (report.biggest.length > 0) {
    lines.push('maiores arquivos:')
    for (const result of report.biggest) {
      lines.push(`   ${formatBytes(result.bytes ?? 0).padStart(9)}  ${result.target}  ${result.file}`)
    }
  }
  lines.push(report.write
    ? 'escrito: as imagens e os arquivos acima'
    : 'dry-run: nada foi escrito, rode com --write para aplicar')
  return lines.join('\n')
}

interface CliOptions {
  write: boolean
  root: string | null
}

function parseArgs(argv: string[]): CliOptions {
  const options: CliOptions = { write: false, root: null }
  for (let index = 0; index < argv.length; index += 1) {
    const flag = argv[index]
    switch (flag) {
      case '--write':
        options.write = true
        break
      case '--root': {
        const value = argv[index + 1]
        if (!value) throw new Error('--root precisa de um caminho')
        options.root = resolve(value)
        index += 1
        break
      }
      default:
        throw new Error(`argumento desconhecido: ${flag}`)
    }
  }
  return options
}

function isDirectRun(): boolean {
  const entry = process.argv[1]
  if (!entry) return false
  try {
    return resolve(entry) === fileURLToPath(import.meta.url)
  }
  catch {
    return false
  }
}

async function main(argv: string[]): Promise<number> {
  let options: CliOptions
  try {
    options = parseArgs(argv)
  }
  catch (error) {
    console.error(`mirror-images: ${error instanceof Error ? error.message : String(error)}`)
    return 2
  }
  const report = await mirrorImages({
    root: options.root ?? undefined,
    write: options.write,
  })
  console.log(formatReport(report))
  return report.skipped.some(result => result.failure === 'render-drift') ? 1 : 0
}

if (isDirectRun()) {
  main(process.argv.slice(2)).then((code) => {
    process.exitCode = code
  }, (error: unknown) => {
    console.error(`mirror-images: ${error instanceof Error ? error.message : String(error)}`)
    process.exitCode = 1
  })
}
