import { CryptoError } from './error'
import { derive } from './hkdf'

const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'
/** Prüfzeichen nach Crockford: Wert modulo 37, mit fünf zusätzlichen Zeichen. */
const CHECK_ALPHABET = `${ALPHABET}*~$=U`
/** 27 Zeichen zu 5 Bit = 135 Bit, mit Prüfzeichen 7 Vierergruppen. */
const DATA_LENGTH = 27

function checkSymbol(data: string): string {
  let rest = 0
  for (const char of data) rest = (rest * 32 + ALPHABET.indexOf(char)) % 37
  return CHECK_ALPHABET.charAt(rest)
}

export function generateRecoveryCode(): string {
  const random = crypto.getRandomValues(new Uint8Array(DATA_LENGTH))
  // 256 ist durch 32 teilbar, jedes Zeichen ist gleich wahrscheinlich.
  const data = Array.from(random, (byte) => ALPHABET.charAt(byte % 32)).join('')
  const code = data + checkSymbol(data)
  return code.replace(/.{4}(?=.)/g, '$&-')
}

/**
 * Bringt eine Eingabe in die Normalform ohne Trennzeichen und prüft sie.
 * Wie bei Crockford üblich zählt O als 0, I und L zählen als 1.
 */
export function normalizeRecoveryCode(input: string): string {
  const code = input.replace(/[\s-]/g, '').toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1')
  const data = code.slice(0, DATA_LENGTH)
  const valid =
    code.length === DATA_LENGTH + 1 &&
    [...data].every((char) => ALPHABET.includes(char)) &&
    code.charAt(DATA_LENGTH) === checkSymbol(data)
  if (!valid) {
    throw new CryptoError('recovery-code', 'Der Recovery-Code ist unvollständig oder enthält einen Tippfehler.')
  }
  return code
}

/** Eingabe für die Ableitungen. Wirft bei Tippfehlern, bevor etwas entsperrt wird. */
export function recoverySecret(input: string): Uint8Array {
  return new TextEncoder().encode(normalizeRecoveryCode(input))
}

/** Anmeldewert für den Server (32 Byte). Er öffnet kein Paket. */
export async function deriveLoginValue(recoveryCode: string): Promise<Uint8Array> {
  return derive(recoverySecret(recoveryCode), 'recovery-login')
}
