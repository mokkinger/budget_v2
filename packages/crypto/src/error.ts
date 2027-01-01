export type CryptoErrorCode = 'input' | 'format' | 'version' | 'kind' | 'decrypt' | 'recovery-code'

/** Die Meldungen sind fest. Sie enthalten nie Eingaben, Schlüssel, Codes oder Klartext. */
export class CryptoError extends Error {
  override name = 'CryptoError'
  readonly code: CryptoErrorCode

  constructor(code: CryptoErrorCode, message: string) {
    super(message)
    this.code = code
  }
}
