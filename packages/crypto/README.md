# @budget/crypto

Verschlüsselung im Browser, nur mit WebCrypto. Die Bibliothek speichert und protokolliert nichts.
Die PRF-Ausgabe des Passkeys (32 Byte) kommt von aussen herein.

## Schlüssel

| Schlüssel | Art | Gespeichert als |
| --- | --- | --- |
| Haushaltsschlüssel | zufällig, AES-256-GCM | Paket `household-key`, eines je Person |
| Schlüsselpaar der Person | ECDH P-256 | öffentlich unverschlüsselt; privat als `private-key-prf` und `private-key-recovery` |
| Recovery-Code | 135 Bit Zufall | nicht gespeichert |

## Pakete, Version 1

JSON-Objekt. Bytes stehen als Base64url ohne `=`.

| Feld | Inhalt |
| --- | --- |
| `v` | Formatversion, `1` |
| `kind` | `data`, `household-key`, `private-key-prf` oder `private-key-recovery` |
| `nonce` | 12 Byte, bei jeder Verschlüsselung neu und zufällig |
| `data` | AES-256-GCM: Geheimtext mit 16 Byte Prüfwert |
| `epk` | nur `household-key`: öffentlicher Schlüssel des einmaligen Absenders (65 Byte) |

Zusätzliche Daten (AAD), UTF-8: `JSON.stringify(["budget", v, kind, Haushaltskennung])`.
Die Haushaltskennung steht nicht im Paket. Wer öffnet, gibt die erwartete Kennung an.

| `kind` | Inhalt | Sperrschlüssel |
| --- | --- | --- |
| `data` | beliebige Bytes | Haushaltsschlüssel |
| `household-key` | Haushaltsschlüssel (32 Byte, roh) | HKDF aus ECDH(Absender, Person) |
| `private-key-prf` | privater Schlüssel (PKCS#8) | HKDF aus PRF-Ausgabe |
| `private-key-recovery` | privater Schlüssel (PKCS#8) | HKDF aus Recovery-Code |

## Ableitungen

HKDF-SHA-256, leeres Salt, 32 Byte. Der Kontext (`info`) trennt die Zwecke:

| Kontext | Eingabe | Zweck |
| --- | --- | --- |
| `budget/v1/prf-lock` | PRF-Ausgabe | sperrt den privaten Schlüssel |
| `budget/v1/recovery-lock` | Recovery-Code | sperrt den privaten Schlüssel |
| `budget/v1/recovery-login` | Recovery-Code | Anmeldewert; der Server speichert nur dessen Hash |
| `budget/v1/household-key-seal` | ECDH-Ergebnis | sperrt den Haushaltsschlüssel |

## Recovery-Code

- 27 zufällige Zeichen in Crockford Base32 und ein Prüfzeichen, in 7 Vierergruppen.
- Prüfzeichen nach Crockford: Zahlenwert der 27 Zeichen modulo 37. Es kann auch `*`, `~`, `$`, `=` oder `U` sein.
  Erkannt werden jedes einzelne falsche Zeichen und jede Vertauschung zweier Nachbarn.
- Eingabe: Gross- und Kleinschreibung, Leerzeichen und Bindestriche sind egal. `O` zählt als `0`, `I` und `L` als `1`.
- In die Ableitung geht die Normalform ein: 28 Zeichen ohne Trennzeichen, als ASCII.

## Grenzen

- `household-key` belegt nicht, wer gesperrt hat. Wer den öffentlichen Schlüssel kennt, kann ein Paket
  erzeugen. Die Einladung braucht deshalb die Bestätigung mit Prüfzahl (ERL-178).
- Das Format erkennt keine alten Stände. Pakete desselben Haushalts und derselben Art sind gegeneinander
  austauschbar.
- Entsperrte Schlüssel sind nicht exportierbar. Zum Neusperren (Einladung, neuer Code) mit
  `{ extractable: true }` öffnen.
