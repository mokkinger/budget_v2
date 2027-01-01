/** HKDF-SHA-256 nach RFC 5869. */
export async function hkdf(
  ikm: Uint8Array,
  salt: Uint8Array,
  info: Uint8Array,
  length: number,
): Promise<Uint8Array<ArrayBuffer>> {
  const key = await crypto.subtle.importKey('raw', new Uint8Array(ikm), 'HKDF', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits(
    { name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(salt), info: new Uint8Array(info) },
    key,
    length * 8,
  )
  return new Uint8Array(bits)
}

export type Purpose = 'prf-lock' | 'recovery-lock' | 'recovery-login' | 'household-key-seal'

/** 32 Byte für einen Zweck. Jeder Zweck hat seinen eigenen Kontext. */
export function derive(ikm: Uint8Array, purpose: Purpose): Promise<Uint8Array<ArrayBuffer>> {
  return hkdf(ikm, new Uint8Array(), new TextEncoder().encode(`budget/v1/${purpose}`), 32)
}
