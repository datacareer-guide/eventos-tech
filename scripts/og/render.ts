/**
 * Fonts and rasterisation for the share cards.
 *
 * Three facts shape this file:
 *
 * - resvg draws with a font *file*, and every face the site ships is woff2
 *   (PixelOperator in `public/`, IBM Plex Mono from the @fontsource copy of the
 *   same family @nuxt/fonts loads). resvg's font database reads TrueType only,
 *   so `wawoff2` decompresses each woff2 into a temp directory during the build.
 * - Wrapping needs real advances, not an assumed 0.5em: PixelOperator is not
 *   monospaced (`t` is 0.438em, `space` 0.25em), so `fontkitten` — the reader
 *   @nuxt/fonts already depends on — supplies both the advances and the ascender
 *   the baseline placement uses.
 * - The font names itself: `IBM Plex Mono SemiBold` is its own family, not a
 *   weight of `IBM Plex Mono`, so the family string comes from the file rather
 *   than from the CSS alias, and resvg always finds the face it should.
 */

import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { Resvg } from '@resvg/resvg-js'
import { create as openFont, type Font } from 'fontkitten'
import { decompress } from 'wawoff2'

import type { CardFaces, FontFace } from './svg'

/** The three faces the cards use, and what each one is for. */
const FACES = {
  display: {
    label: 'PixelOperator Bold',
    weight: 700,
    woff2: (root: string) => join(root, 'public/PixelOperator-Bold.woff2'),
  },
  body: {
    label: 'IBM Plex Mono Regular',
    weight: 400,
    woff2: () => fontsourceFile('ibm-plex-mono-latin-400-normal.woff2'),
  },
  bodyStrong: {
    label: 'IBM Plex Mono SemiBold',
    weight: 600,
    woff2: () => fontsourceFile('ibm-plex-mono-latin-600-normal.woff2'),
  },
} as const

/** The file inside the @fontsource package, resolved from this script, not from node_modules by hand. */
function fontsourceFile(name: string): string {
  const require = createRequire(import.meta.url)
  return require.resolve(`@fontsource/ibm-plex-mono/files/${name}`)
}

export interface CardRenderer {
  faces: CardFaces
  render(svg: string): Buffer
  /** Removes the decompressed fonts. */
  dispose(): void
}

/** A `FontFace` that answers the layout's questions from the font file itself. */
function faceFrom(font: Font, weight: number): FontFace {
  const em = font.unitsPerEm
  const cache = new Map<string, number>()

  return {
    family: font.familyName,
    weight,
    ascent: font.hhea.ascent / em,
    descent: Math.abs(font.hhea.descent) / em,
    width(text, size) {
      const key = `${size}\u0000${text}`
      const known = cache.get(key)
      if (known !== undefined) return known

      let advance = 0
      for (const char of text) {
        advance += font.glyphForCodePoint(char.codePointAt(0) ?? 0).advanceWidth
      }
      const width = (advance / em) * size
      cache.set(key, width)
      return width
    },
    supports: codePoint => font.hasGlyphForCodePoint(codePoint),
  }
}

/**
 * Builds the renderer, decompressing the three faces into a temp directory.
 * Async because `wawoff2.decompress` runs in WebAssembly.
 */
export async function createCardRenderer(root: string): Promise<CardRenderer> {
  const dir = mkdtempSync(join(tmpdir(), 'og-fonts-'))
  const fontFiles: string[] = []
  const faces = {} as Record<keyof typeof FACES, FontFace>

  try {
    for (const key of ['display', 'body', 'bodyStrong'] as const) {
      const spec = FACES[key]
      const woff2 = readFileSync(spec.woff2(root))
      const ttf = Buffer.from(await decompress(woff2))
      const file = join(dir, `${key}.ttf`)
      writeFileSync(file, ttf)
      fontFiles.push(file)

      const font = openFont(ttf)
      if (font.isCollection) throw new Error(`${spec.label} is a font collection, expected a single face`)
      faces[key] = faceFrom(font, spec.weight)
    }
  }
  catch (error) {
    rmSync(dir, { recursive: true, force: true })
    throw error
  }

  const render = (svg: string): Buffer =>
    Buffer.from(
      new Resvg(svg, {
        // The site's own faces and nothing else: a system font would make the
        // cards depend on the machine that built them.
        font: {
          fontFiles,
          loadSystemFonts: false,
          defaultFontFamily: faces.body.family,
        },
      }).render().asPng(),
    )

  return {
    faces: { display: faces.display, body: faces.body, bodyStrong: faces.bodyStrong },
    render,
    dispose: () => rmSync(dir, { recursive: true, force: true }),
  }
}
