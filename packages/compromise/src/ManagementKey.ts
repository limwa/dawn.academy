const KEY_BYTES = 32;

const toBase64Url = (bytes: Uint8Array): string =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '');

const toHex = (bytes: Uint8Array): string =>
  Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');

/** A new management secret: 256 random bits from the platform's secure generator, as URL-safe text. */
export const generateManagementKey = async (): Promise<string> =>
  toBase64Url(crypto.getRandomValues(new Uint8Array(KEY_BYTES)));

/** What the poll stores in place of the secret: its SHA-256 digest as hex. */
export const hashManagementKey = async (key: string): Promise<string> =>
  toHex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key))));
