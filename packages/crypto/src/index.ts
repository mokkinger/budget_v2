/** Verschlüsselung im Browser, nur mit WebCrypto. Formate: siehe README.md. */
import { CryptoError } from './error'
import { derive } from './hkdf'
import {
  decryptError,
  fromBase64Url,
  openParams,
  sealParams,
  toBase64Url,
  toPackage,
  type SealedHouseholdKey,
  type SealedPackage,
} from './package'
import { recoverySecret } from './recovery'

export { CryptoError, type CryptoErrorCode } from './error'
export { FORMAT_VERSION, type PackageKind, type SealedHouseholdKey, type SealedPackage } from './package'
export { deriveLoginValue, generateRecoveryCode, normalizeRecoveryCode } from './recovery'

const ECDH = { name: 'ECDH', namedCurve: 'P-256' } as const

type PrivateKeyKind = 'private-key-prf' | 'private-key-recovery'

export interface OpenOptions {
  /** Nur nötig, wenn der Schlüssel neu gesperrt werden soll (Einladung, neuer Code). */
  extractable?: boolean
}

export interface PersonKeyPair {
  /** Unkomprimierter Punkt (65 Byte) als Base64url. Nicht geheim. */
  publicKey: string
  privateKey: CryptoKey
}

/** Neu erzeugte Schlüssel sind exportierbar, sonst liessen sie sich nicht sperren. */
export function createHouseholdKey(): Promise<CryptoKey> {
  return crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt'])
}

export async function createPersonKeyPair(): Promise<PersonKeyPair> {
  const pair = await crypto.subtle.generateKey(ECDH, true, ['deriveBits'])
  const publicKey = await crypto.subtle.exportKey('raw', pair.publicKey)
  return { publicKey: toBase64Url(new Uint8Array(publicKey)), privateKey: pair.privateKey }
}

export async function encrypt(
  householdKey: CryptoKey,
  householdId: string,
  plaintext: Uint8Array,
): Promise<SealedPackage<'data'>> {
  const params = sealParams('data', householdId)
  const data = await crypto.subtle.encrypt(params, householdKey, new Uint8Array(plaintext))
  return toPackage('data', params.iv, data)
}

export async function decrypt(
  householdKey: CryptoKey,
  householdId: string,
  pkg: SealedPackage<'data'>,
): Promise<Uint8Array> {
  const { params, data } = openParams(pkg, 'data', householdId)
  try {
    return new Uint8Array(await crypto.subtle.decrypt(params, householdKey, data))
  } catch {
    throw decryptError()
  }
}

/** Sperrt den Haushaltsschlüssel für den öffentlichen Schlüssel einer Person. */
export async function sealHouseholdKey(
  householdKey: CryptoKey,
  householdId: string,
  recipientPublicKey: string,
): Promise<SealedHouseholdKey> {
  const recipient = await importPublicKey(recipientPublicKey)
  const sender = await crypto.subtle.generateKey(ECDH, false, ['deriveBits'])
  const lock = await agreeLockKey(sender.privateKey, recipient)
  const params = sealParams('household-key', householdId)
  const data = await crypto.subtle.wrapKey('raw', householdKey, lock, params)
  const epk = await crypto.subtle.exportKey('raw', sender.publicKey)
  return { ...toPackage('household-key', params.iv, data), epk: toBase64Url(new Uint8Array(epk)) }
}

export async function openHouseholdKey(
  privateKey: CryptoKey,
  householdId: string,
  pkg: SealedHouseholdKey,
  { extractable = false }: OpenOptions = {},
): Promise<CryptoKey> {
  const { params, data } = openParams(pkg, 'household-key', householdId)
  const sender = await importPublicKey(pkg.epk)
  try {
    const lock = await agreeLockKey(privateKey, sender)
    return await crypto.subtle.unwrapKey('raw', data, lock, params, 'AES-GCM', extractable, ['encrypt', 'decrypt'])
  } catch {
    throw decryptError()
  }
}

export async function lockPrivateKeyWithPrf(
  privateKey: CryptoKey,
  householdId: string,
  prfOutput: Uint8Array,
): Promise<SealedPackage<'private-key-prf'>> {
  return lockPrivateKey('private-key-prf', privateKey, householdId, await prfLockKey(prfOutput))
}

export async function unlockPrivateKeyWithPrf(
  prfOutput: Uint8Array,
  householdId: string,
  pkg: SealedPackage<'private-key-prf'>,
  options?: OpenOptions,
): Promise<CryptoKey> {
  return unlockPrivateKey('private-key-prf', pkg, householdId, await prfLockKey(prfOutput), options)
}

export async function lockPrivateKeyWithRecoveryCode(
  privateKey: CryptoKey,
  householdId: string,
  recoveryCode: string,
): Promise<SealedPackage<'private-key-recovery'>> {
  return lockPrivateKey('private-key-recovery', privateKey, householdId, await recoveryLockKey(recoveryCode))
}

export async function unlockPrivateKeyWithRecoveryCode(
  recoveryCode: string,
  householdId: string,
  pkg: SealedPackage<'private-key-recovery'>,
  options?: OpenOptions,
): Promise<CryptoKey> {
  return unlockPrivateKey('private-key-recovery', pkg, householdId, await recoveryLockKey(recoveryCode), options)
}

async function lockPrivateKey<K extends PrivateKeyKind>(
  kind: K,
  privateKey: CryptoKey,
  householdId: string,
  lock: CryptoKey,
): Promise<SealedPackage<K>> {
  const params = sealParams(kind, householdId)
  const data = await crypto.subtle.wrapKey('pkcs8', privateKey, lock, params)
  return toPackage(kind, params.iv, data)
}

async function unlockPrivateKey(
  kind: PrivateKeyKind,
  pkg: SealedPackage,
  householdId: string,
  lock: CryptoKey,
  { extractable = false }: OpenOptions = {},
): Promise<CryptoKey> {
  const { params, data } = openParams(pkg, kind, householdId)
  try {
    return await crypto.subtle.unwrapKey('pkcs8', data, lock, params, ECDH, extractable, ['deriveBits'])
  } catch {
    throw decryptError()
  }
}

async function prfLockKey(prfOutput: Uint8Array): Promise<CryptoKey> {
  if (prfOutput.length !== 32) {
    throw new CryptoError('input', 'Die PRF-Ausgabe muss 32 Byte lang sein.')
  }
  return importLockKey(await derive(prfOutput, 'prf-lock'))
}

async function recoveryLockKey(recoveryCode: string): Promise<CryptoKey> {
  return importLockKey(await derive(recoverySecret(recoveryCode), 'recovery-lock'))
}

async function agreeLockKey(privateKey: CryptoKey, publicKey: CryptoKey): Promise<CryptoKey> {
  const shared = await crypto.subtle.deriveBits({ name: 'ECDH', public: publicKey }, privateKey, 256)
  return importLockKey(await derive(new Uint8Array(shared), 'household-key-seal'))
}

function importLockKey(bytes: Uint8Array<ArrayBuffer>): Promise<CryptoKey> {
  return crypto.subtle.importKey('raw', bytes, 'AES-GCM', false, ['wrapKey', 'unwrapKey'])
}

async function importPublicKey(publicKey: string): Promise<CryptoKey> {
  const bytes = fromBase64Url(publicKey)
  try {
    return await crypto.subtle.importKey('raw', bytes, ECDH, false, [])
  } catch {
    throw new CryptoError('format', 'Der öffentliche Schlüssel ist ungültig.')
  }
}
