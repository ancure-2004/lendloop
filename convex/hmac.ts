const encoder = new TextEncoder();

export const SIGNATURE_HEADER = "X-LendLoop-Signature";
export const TIMESTAMP_HEADER = "X-LendLoop-Timestamp";
export const REPLAY_WINDOW_SECONDS = 300;

export type HmacHeaderName = typeof SIGNATURE_HEADER | typeof TIMESTAMP_HEADER;
export type HmacHeaders = Record<HmacHeaderName, string>;
export type HeaderMap = Readonly<Record<string, string | undefined>>;

export type SignableRequest = {
  method: string;
  path: string;
  rawBody: string;
};

type SignArgs = SignableRequest & { secret: string; timestamp?: number };
type VerifyArgs = SignableRequest & {
  secret: string;
  headers: HeaderMap;
  now?: number;
};

function currentTimestampSeconds(): number {
  return Math.floor(Date.now() / 1000);
}

function canonicalString(timestamp: string, request: SignableRequest): string {
  return `${timestamp}.${request.method}.${request.path}.${request.rawBody}`;
}

async function signMessage(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const digest = await crypto.subtle.sign("HMAC", key, encoder.encode(message));
  return bytesToHex(new Uint8Array(digest));
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function hexToBytes(hex: string): Uint8Array | null {
  if (!/^[0-9a-f]{64}$/i.test(hex)) {
    return null;
  }
  const bytes = new Uint8Array(hex.length / 2);
  for (let index = 0; index < bytes.length; index += 1) {
    bytes[index] = Number.parseInt(hex.slice(index * 2, index * 2 + 2), 16);
  }
  return bytes;
}

function timingSafeEqual(left: Uint8Array, right: Uint8Array): boolean {
  let difference = left.length ^ right.length;
  const length = Math.max(left.length, right.length);
  for (let index = 0; index < length; index += 1) {
    difference |= (left[index] ?? 0) ^ (right[index] ?? 0);
  }
  return difference === 0;
}

function readHeader(headers: HeaderMap, name: string): string | null {
  const target = name.toLowerCase();
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() === target && value !== undefined) {
      return value;
    }
  }
  return null;
}

function parseTimestampSeconds(value: string): number | null {
  if (!/^\d+$/.test(value)) {
    return null;
  }
  const seconds = Number(value);
  return Number.isSafeInteger(seconds) ? seconds : null;
}

export async function signRequest(args: SignArgs): Promise<HmacHeaders> {
  const timestamp = String(args.timestamp ?? currentTimestampSeconds());
  return {
    [SIGNATURE_HEADER]: await signMessage(
      args.secret,
      canonicalString(timestamp, args),
    ),
    [TIMESTAMP_HEADER]: timestamp,
  };
}

export async function verifyRequest(args: VerifyArgs): Promise<boolean> {
  const signature = readHeader(args.headers, SIGNATURE_HEADER);
  const timestamp = readHeader(args.headers, TIMESTAMP_HEADER);
  if (signature === null || timestamp === null) {
    return false;
  }

  const timestampSeconds = parseTimestampSeconds(timestamp);
  if (timestampSeconds === null) {
    return false;
  }

  const nowSeconds = args.now ?? currentTimestampSeconds();
  if (Math.abs(nowSeconds - timestampSeconds) > REPLAY_WINDOW_SECONDS) {
    return false;
  }

  const received = hexToBytes(signature);
  if (received === null) {
    return false;
  }

  const expected = hexToBytes(
    await signMessage(args.secret, canonicalString(timestamp, args)),
  );
  if (expected === null) {
    return false;
  }

  return timingSafeEqual(received, expected);
}
