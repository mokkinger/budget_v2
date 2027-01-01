import { afterEach, describe, expect, it, vi } from 'vitest'
import { derive, hkdf } from './hkdf'
import {
  CryptoError,
  createHouseholdKey,
  createPersonKeyPair,
  decrypt,
  deriveLoginValue,
  encrypt,
  generateRecoveryCode,
  lockPrivateKeyWithPrf,
  lockPrivateKeyWithRecoveryCode,
  normalizeRecoveryCode,
  openHouseholdKey,
  sealHouseholdKey,
  unlockPrivateKeyWithPrf,
  unlockPrivateKeyWithRecoveryCode,
  type SealedPackage,
} from './index'
import { fromBase64Url, toBase64Url } from './package'

const HOUSEHOLD = 'haushalt-erfunden-1'
const OTHER = 'haushalt-erfunden-2'
const text = new TextEncoder().encode('Erfundener Testeintrag')
const prf = () => crypto.getRandomValues(new Uint8Array(32))

const hex = (value: string) => Uint8Array.from(value.match(/../g) ?? [], (pair) => parseInt(pair, 16))
const raw = async (key: CryptoKey) => new Uint8Array(await crypto.subtle.exportKey('raw', key))

/** Kippt ein Bit in einem Base64url-Feld. */
function tamper(value: string, index = 0): string {
  const bytes = fromBase64Url(value)
  bytes[index] = bytes[index]! ^ 1
  return toBase64Url(bytes)
}

const failsWith = (code: CryptoError['code']) => expect.objectContaining({ name: 'CryptoError', code })

/** Ein vollständiger Zugang mit allen Paketen. */
async function setup() {
  const householdKey = await createHouseholdKey()
  const person = await createPersonKeyPair()
  const prfOutput = prf()
  const code = generateRecoveryCode()
  return {
    householdKey,
    person,
    prfOutput,
    code,
    byPrf: await lockPrivateKeyWithPrf(person.privateKey, HOUSEHOLD, prfOutput),
    byCode: await lockPrivateKeyWithRecoveryCode(person.privateKey, HOUSEHOLD, code),
    sealed: await sealHouseholdKey(householdKey, HOUSEHOLD, person.publicKey),
  }
}

describe('Daten verschlüsseln', () => {
  it('ergibt wieder den Ausgangswert, auch leer und gross', async () => {
    const key = await createHouseholdKey()
    const large = Uint8Array.from({ length: 200_000 }, (_, i) => i % 251)
    for (const plain of [text, new Uint8Array(), large]) {
      expect(await decrypt(key, HOUSEHOLD, await encrypt(key, HOUSEHOLD, plain))).toEqual(plain)
    }
  })

  it('nimmt jedes Mal einen neuen Nonce von 96 Bit', async () => {
    const key = await createHouseholdKey()
    const first = await encrypt(key, HOUSEHOLD, text)
    const second = await encrypt(key, HOUSEHOLD, text)
    expect(fromBase64Url(first.nonce)).toHaveLength(12)
    expect(second.nonce).not.toBe(first.nonce)
    expect(second.data).not.toBe(first.data)
  })

  it('erzeugt einen AES-256-GCM-Schlüssel', async () => {
    expect((await createHouseholdKey()).algorithm).toEqual({ name: 'AES-GCM', length: 256 })
  })

  it('scheitert klar bei falschem Schlüssel, Haushalt, Bytes, Art und Version', async () => {
    const key = await createHouseholdKey()
    const pkg = await encrypt(key, HOUSEHOLD, text)
    const attempt = (change: object, id = HOUSEHOLD) =>
      decrypt(key, id, { ...pkg, ...change } as SealedPackage<'data'>)

    await expect(decrypt(await createHouseholdKey(), HOUSEHOLD, pkg)).rejects.toEqual(failsWith('decrypt'))
    await expect(attempt({}, OTHER)).rejects.toEqual(failsWith('decrypt'))
    await expect(attempt({ data: tamper(pkg.data) })).rejects.toEqual(failsWith('decrypt'))
    await expect(attempt({ nonce: tamper(pkg.nonce) })).rejects.toEqual(failsWith('decrypt'))
    await expect(attempt({ data: '%%%' })).rejects.toEqual(failsWith('format'))
    await expect(attempt({ nonce: '' })).rejects.toEqual(failsWith('format'))
    await expect(attempt({ v: 2 })).rejects.toEqual(failsWith('version'))
    await expect(attempt({ kind: 'household-key' })).rejects.toEqual(failsWith('kind'))
    await expect(attempt({}, '')).rejects.toEqual(failsWith('input'))
  })
})

describe('Zugang', () => {
  it('öffnet über PRF und Recovery-Code denselben Haushaltsschlüssel', async () => {
    const { householdKey, prfOutput, code, byPrf, byCode, sealed } = await setup()
    const viaPrf = await unlockPrivateKeyWithPrf(prfOutput, HOUSEHOLD, byPrf)
    const typed = ` ${code.toLowerCase().replaceAll('-', ' ')} `
    const viaCode = await unlockPrivateKeyWithRecoveryCode(typed, HOUSEHOLD, byCode)
    for (const privateKey of [viaPrf, viaCode]) {
      expect(privateKey.extractable).toBe(false)
      const opened = await openHouseholdKey(privateKey, HOUSEHOLD, sealed, { extractable: true })
      expect(await raw(opened)).toEqual(await raw(householdKey))
    }
    expect((await openHouseholdKey(viaPrf, HOUSEHOLD, sealed)).extractable).toBe(false)
  })

  it('gibt einer zweiten Person denselben Haushaltsschlüssel', async () => {
    const first = await setup()
    const opened = await openHouseholdKey(first.person.privateKey, HOUSEHOLD, first.sealed, { extractable: true })
    const second = await createPersonKeyPair()
    const sealed = await sealHouseholdKey(opened, HOUSEHOLD, second.publicKey)
    const prfOutput = prf()
    const locked = await lockPrivateKeyWithPrf(second.privateKey, HOUSEHOLD, prfOutput)
    const privateKey = await unlockPrivateKeyWithPrf(prfOutput, HOUSEHOLD, locked)
    const theirs = await openHouseholdKey(privateKey, HOUSEHOLD, sealed)

    const pkg = await encrypt(first.householdKey, HOUSEHOLD, text)
    expect(await decrypt(theirs, HOUSEHOLD, pkg)).toEqual(text)
    await expect(openHouseholdKey(second.privateKey, HOUSEHOLD, first.sealed)).rejects.toEqual(failsWith('decrypt'))
  })

  it('scheitert klar bei falschem Schlüssel, Haushalt, Bytes und Version', async () => {
    const { person, prfOutput, code, byPrf, byCode, sealed } = await setup()
    type Open = (id: string, pkg: any) => Promise<CryptoKey>
    const cases: [Open, { data: string }][] = [
      [(id, pkg) => unlockPrivateKeyWithPrf(prfOutput, id, pkg), byPrf],
      [(id, pkg) => unlockPrivateKeyWithRecoveryCode(code, id, pkg), byCode],
      [(id, pkg) => openHouseholdKey(person.privateKey, id, pkg), sealed],
    ]
    for (const [open, pkg] of cases) {
      await expect(open(OTHER, pkg)).rejects.toEqual(failsWith('decrypt'))
      await expect(open(HOUSEHOLD, { ...pkg, data: tamper(pkg.data) })).rejects.toEqual(failsWith('decrypt'))
      await expect(open(HOUSEHOLD, { ...pkg, v: 2 })).rejects.toEqual(failsWith('version'))
    }
    await expect(unlockPrivateKeyWithPrf(prf(), HOUSEHOLD, byPrf)).rejects.toEqual(failsWith('decrypt'))
    await expect(unlockPrivateKeyWithRecoveryCode(generateRecoveryCode(), HOUSEHOLD, byCode)).rejects.toEqual(
      failsWith('decrypt'),
    )
    await expect(unlockPrivateKeyWithPrf(new Uint8Array(16), HOUSEHOLD, byPrf)).rejects.toEqual(failsWith('input'))
    await expect(
      openHouseholdKey(person.privateKey, HOUSEHOLD, { ...sealed, epk: tamper(sealed.epk, 10) }),
    ).rejects.toEqual(failsWith('format'))
  })

  it('bindet die Art in die zusätzlichen Daten ein', async () => {
    const { prfOutput, byPrf } = await setup()
    const code = generateRecoveryCode()
    // Auch mit passend umbenannter Art muss die Entschlüsselung scheitern.
    const key = await createHouseholdKey()
    const data = await encrypt(key, HOUSEHOLD, text)
    const renamed = { ...byPrf, kind: 'private-key-recovery' as const }
    await expect(unlockPrivateKeyWithRecoveryCode(code, HOUSEHOLD, renamed)).rejects.toEqual(failsWith('decrypt'))
    await expect(
      unlockPrivateKeyWithPrf(prfOutput, HOUSEHOLD, { ...data, kind: 'private-key-prf' }),
    ).rejects.toEqual(failsWith('decrypt'))
  })
})

describe('Recovery-Code', () => {
  const symbols = '0123456789ABCDEFGHJKMNPQRSTVWXYZ*~$=U'

  it('hat 7 Vierergruppen und ist jedes Mal neu', () => {
    const codes = Array.from({ length: 50 }, () => generateRecoveryCode())
    for (const code of codes) {
      expect(code).toMatch(/^([0-9A-HJKMNP-TV-Z]{4}-){6}[0-9A-HJKMNP-TV-Z]{3}[0-9A-HJKMNP-TV-Z*~$=U]$/)
      expect(normalizeRecoveryCode(code)).toBe(code.replaceAll('-', ''))
    }
    expect(new Set(codes).size).toBe(codes.length)
  })

  it('liest O als 0 sowie I und L als 1', () => {
    const canonical = normalizeRecoveryCode(generateRecoveryCode())
    const withZeroAndOne = canonical.replaceAll('0', 'o').replaceAll('1', 'l')
    expect(normalizeRecoveryCode(withZeroAndOne)).toBe(canonical)
    expect(normalizeRecoveryCode('o'.repeat(28))).toBe('0'.repeat(28))
  })

  it('erkennt jedes einzelne falsche Zeichen und vertauschte Nachbarn', () => {
    const accepted: string[] = []
    const check = (typo: string) => {
      try {
        normalizeRecoveryCode(typo)
        accepted.push(typo)
      } catch {
        // erwartet
      }
    }
    for (let run = 0; run < 20; run++) {
      const code = normalizeRecoveryCode(generateRecoveryCode())
      for (let i = 0; i < code.length; i++) {
        for (const symbol of symbols) {
          if (symbol !== code[i]) check(code.slice(0, i) + symbol + code.slice(i + 1))
        }
        const a = code[i]!
        const b = code[i + 1]
        if (b !== undefined && a !== b) check(code.slice(0, i) + b + a + code.slice(i + 2))
      }
    }
    expect(accepted).toEqual([])
  })

  it('meldet den Tippfehler, bevor entsperrt wird', async () => {
    const { code, byCode } = await setup()
    const typo = (code.startsWith('2') ? '3' : '2') + code.slice(1)
    const unwrap = vi.spyOn(crypto.subtle, 'unwrapKey')
    await expect(unlockPrivateKeyWithRecoveryCode(typo, HOUSEHOLD, byCode)).rejects.toEqual(
      failsWith('recovery-code'),
    )
    expect(unwrap).not.toHaveBeenCalled()
    unwrap.mockRestore()
  })

  it('leitet Anmeldewert und Sperrschlüssel verschieden ab', async () => {
    const code = generateRecoveryCode()
    const login = await deriveLoginValue(code)
    const lock = await derive(new TextEncoder().encode(normalizeRecoveryCode(code)), 'recovery-lock')
    expect(login).toHaveLength(32)
    expect(login).not.toEqual(lock)
    expect(await deriveLoginValue(code.toLowerCase())).toEqual(login)
  })
})

describe('HKDF-SHA-256', () => {
  it('trifft Testfall 1 aus RFC 5869', async () => {
    const okm = await hkdf(hex('0b'.repeat(22)), hex('000102030405060708090a0b0c'), hex('f0f1f2f3f4f5f6f7f8f9'), 42)
    expect(okm).toEqual(
      hex('3cb25f25faacd57a90434f64d0362f2a2d2d0a90cf1a5a4c5db02d56ecc4c5bf34007208d5b887185865'),
    )
  })

  it('trifft Testfall 3 aus RFC 5869 (ohne Salt und Info)', async () => {
    const okm = await hkdf(hex('0b'.repeat(22)), new Uint8Array(), new Uint8Array(), 42)
    expect(okm).toEqual(
      hex('8da4e775a563c18f715f802a063c5a31b8a11f5c5ee1879ec3454e5f3c738d2d9d201395faa4b61a96c8'),
    )
  })
})

describe('Logs und Fehlertexte', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('enthalten weder Schlüssel noch Code noch Klartext', async () => {
    const logs = (['log', 'info', 'warn', 'error', 'debug', 'trace'] as const).map((name) =>
      vi.spyOn(console, name),
    )
    const { householdKey, prfOutput, code, byPrf, byCode } = await setup()
    const pkg = await encrypt(householdKey, HOUSEHOLD, text)
    const typo = code.slice(0, -1)
    const errors: unknown[] = await Promise.all(
      [
        decrypt(householdKey, OTHER, pkg),
        unlockPrivateKeyWithRecoveryCode(typo, HOUSEHOLD, byCode),
        unlockPrivateKeyWithRecoveryCode(code, OTHER, byCode),
        unlockPrivateKeyWithPrf(prfOutput, OTHER, byPrf),
      ].map((attempt: Promise<unknown>) => attempt.catch((error: unknown) => error)),
    )
    const secrets = [code, typo, toBase64Url(prfOutput), toBase64Url(await raw(householdKey)), 'Testeintrag', OTHER]
    for (const error of errors) {
      if (!(error instanceof CryptoError)) expect.fail('CryptoError erwartet')
      expect(error.cause).toBeUndefined()
      for (const secret of secrets) expect(`${error.message}\n${error.stack}`).not.toContain(secret)
    }
    for (const log of logs) expect(log).not.toHaveBeenCalled()
  })
})
