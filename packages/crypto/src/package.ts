import { CryptoError } from './error'

export const FORMAT_VERSION = 1

export type PackageKind = 'data' | 'household-key' | 'private-key-prf' | 'private-key-recovery'

/** So wird ein Paket gespeichert. Bytes stehen als Base64url darin. */
export interface SealedPackage<K extends PackageKind = PackageKind> {
  v: typeof FORMAT_VERSION
  kind: K
  nonce: string
  data: string
}

/** Gesperrter Haushaltsschlüssel, mit dem öffentlichen Schlüssel des einmaligen Absenders. */
export interface SealedHouseholdKey extends SealedPackage<'household-key'> {
  epk: string
}

export function toBase64Url(bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function fromBase64Url(text: unknown): Uint8Array<ArrayBuffer> {
  if (typeof text !== 'string' || !/^[A-Za-z0-9_-]*$/.test(text) || text.length % 4 === 1) {
    throw new CryptoError('format', 'Das Paket ist beschädigt: ungültige Kodierung.')
  }
  const binary = atob(text.replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(binary, (char) => char.charCodeAt(0))
}

/** Verpackt Nonce und Geheimtext. */
export function toPackage<K extends PackageKind>(kind: K, nonce: Uint8Array, data: ArrayBuffer): SealedPackage<K> {
  return { v: FORMAT_VERSION, kind, nonce: toBase64Url(nonce), data: toBase64Url(new Uint8Array(data)) }
}

/** Parameter für AES-GCM mit neuem Nonce (96 Bit). */
export function sealParams(kind: PackageKind, householdId: string) {
  return gcmParams(crypto.getRandomValues(new Uint8Array(12)), kind, householdId)
}

/** Prüft Aufbau, Version und Art, bevor entschlüsselt wird. */
export function openParams(pkg: SealedPackage, kind: PackageKind, householdId: string) {
  if (typeof pkg !== 'object' || pkg === null) {
    throw new CryptoError('format', 'Das Paket ist beschädigt.')
  }
  if (pkg.v !== FORMAT_VERSION) {
    throw new CryptoError('version', 'Das Paket hat eine unbekannte Formatversion.')
  }
  if (pkg.kind !== kind) {
    throw new CryptoError('kind', 'Das Paket hat die falsche Art.')
  }
  const nonce = fromBase64Url(pkg.nonce)
  if (nonce.length !== 12) {
    throw new CryptoError('format', 'Das Paket ist beschädigt: ungültiger Nonce.')
  }
  return { params: gcmParams(nonce, kind, householdId), data: fromBase64Url(pkg.data) }
}

function gcmParams(nonce: Uint8Array<ArrayBuffer>, kind: PackageKind, householdId: string) {
  if (typeof householdId !== 'string' || householdId === '') {
    throw new CryptoError('input', 'Die Haushaltskennung fehlt.')
  }
  // Als JSON-Liste, damit die Grenzen zwischen den Feldern eindeutig sind.
  const aad = JSON.stringify(['budget', FORMAT_VERSION, kind, householdId])
  return { name: 'AES-GCM', iv: nonce, additionalData: new TextEncoder().encode(aad) }
}

export function decryptError(): CryptoError {
  return new CryptoError(
    'decrypt',
    'Entschlüsseln fehlgeschlagen: falscher Schlüssel, falsche Haushaltskennung oder veränderte Daten.',
  )
}
