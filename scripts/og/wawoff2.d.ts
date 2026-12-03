/**
 * `wawoff2` ships no types. Only decompression is used: the cards go from the
 * woff2 the site serves to the TrueType resvg's font database can read.
 */
declare module 'wawoff2' {
  export function compress(input: Uint8Array): Promise<Uint8Array>
  export function decompress(input: Uint8Array): Promise<Uint8Array>
}
