// Reads the pairing text the Mac's Threadbear settings draws as a QR code.
// The text is `TBPAIR1_` followed by base64url of
// `url=<deployment>&code=<one-use code>&key=<runnerId>:<key>`.
// Mirrors ios/ThreadbearKit/Sources/ThreadbearKit/Pairing.swift in ~/threadbear.

export const PAIRING_PREFIX = 'TBPAIR1_';

export type Pairing = {
  // The Convex deployment the phone talks to, e.g. https://happy-otter-123.convex.cloud
  deploymentURL: string;
  // One-use code, `tbp_` plus hex. Trade it for a phone token with tokens:claim.
  code: string;
};

// base64url to base64, padded, then decoded to text. Returns null on bad input.
function decodeBase64Url(body: string): string | null {
  const base64 = body.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
  try {
    // atob is available in Hermes (React Native 0.74 and later).
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  } catch {
    return null;
  }
}

// A one-use code: `tbp_` and hex, as convex/tokens.ts makes them.
export function isPairingCode(code: string): boolean {
  return code.startsWith('tbp_') && code.length > 4 && code.length <= 200 && /^[0-9a-fA-F]+$/.test(code.slice(4));
}

// The deployment must be https and nothing else in the URL (no path, login or query),
// so the phone only ever talks to the server's origin.
export function isSafeDeploymentURL(raw: string): boolean {
  try {
    const url = new URL(raw);
    return url.protocol === 'https:' && url.pathname === '/' && !url.search && !url.hash && !url.username && !url.password;
  } catch {
    return false;
  }
}

// Parses the Mac's pairing text. Returns null for anything else, so a random
// QR code or a stray paste never reaches the network.
export function parsePairingText(text: string): Pairing | null {
  const trimmed = text.trim();
  if (!trimmed.startsWith(PAIRING_PREFIX)) return null;
  const body = trimmed.slice(PAIRING_PREFIX.length);
  if (!body || body.length > 4096 || !/^[A-Za-z0-9_-]+$/.test(body)) return null;

  const query = decodeBase64Url(body);
  if (query === null) return null;

  // Split the query by hand. URLSearchParams would also work, but this keeps
  // the rules identical to the Swift parser.
  const params = new Map<string, string>();
  for (const pair of query.split('&')) {
    const eq = pair.indexOf('=');
    const name = eq === -1 ? pair : pair.slice(0, eq);
    const value = eq === -1 ? '' : pair.slice(eq + 1);
    try {
      params.set(decodeURIComponent(name), decodeURIComponent(value.replace(/\+/g, '%2B')));
    } catch {
      return null;
    }
  }

  // A token in the text means it isn't the Mac's pairing text.
  if (params.has('token')) return null;

  const code = params.get('code');
  const deploymentURL = params.get('url');
  if (!code || !deploymentURL || !isPairingCode(code) || !isSafeDeploymentURL(deploymentURL)) return null;

  return { deploymentURL: new URL(deploymentURL).origin, code };
}
