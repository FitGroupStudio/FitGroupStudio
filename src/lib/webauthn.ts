// Verificação WebAuthn mínima (sem dependências): registo com atestação "none" e autenticação ES256/RS256.
// Usa apenas WebCrypto nativo do Cloudflare Workers.

export const b64u = {
  enc(buf: ArrayBuffer | Uint8Array) {
    const a = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
    let s = "";
    for (let i = 0; i < a.length; i++) s += String.fromCharCode(a[i]);
    return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  },
  dec(str: string) {
    let s = String(str || "").replace(/-/g, "+").replace(/_/g, "/");
    while (s.length % 4) s += "=";
    const bin = atob(s);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  },
};

// ---- CBOR (subconjunto necessário para WebAuthn) ----
function cborDecode(data: Uint8Array): { value: any; end: number } {
  let pos = 0;
  const readLen = (info: number) => {
    if (info < 24) return info;
    if (info === 24) return data[pos++];
    if (info === 25) { const v = (data[pos] << 8) | data[pos + 1]; pos += 2; return v; }
    if (info === 26) { const v = ((data[pos] << 24) >>> 0) + (data[pos + 1] << 16) + (data[pos + 2] << 8) + data[pos + 3]; pos += 4; return v; }
    throw new Error("CBOR: comprimento não suportado");
  };
  const item = (): any => {
    if (pos >= data.length) throw new Error("CBOR: fim inesperado");
    const b = data[pos++];
    const major = b >> 5, info = b & 31;
    switch (major) {
      case 0: return readLen(info);
      case 1: return -1 - readLen(info);
      case 2: { const n = readLen(info); const v = data.slice(pos, pos + n); pos += n; return v; }
      case 3: { const n = readLen(info); const v = new TextDecoder().decode(data.slice(pos, pos + n)); pos += n; return v; }
      case 4: { const n = readLen(info); const arr = []; for (let i = 0; i < n; i++) arr.push(item()); return arr; }
      case 5: { const n = readLen(info); const m = new Map<any, any>(); for (let i = 0; i < n; i++) { const k = item(); m.set(k, item()); } return m; }
      case 7: if (info === 20) return false; if (info === 21) return true; if (info === 22) return null; break;
    }
    throw new Error("CBOR: tipo não suportado");
  };
  const value = item();
  return { value, end: pos };
}

async function sha256(d: Uint8Array | string) {
  const bytes = typeof d === "string" ? new TextEncoder().encode(d) : d;
  return new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
}
const eq = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.every((v, i) => v === b[i]);

interface AuthData { rpIdHash: Uint8Array; flags: number; counter: number; credId?: Uint8Array; coseKey?: Uint8Array; }
function parseAuthData(a: Uint8Array): AuthData {
  if (a.length < 37) throw new Error("authData curto");
  const flags = a[32];
  const counter = ((a[33] << 24) >>> 0) + (a[34] << 16) + (a[35] << 8) + a[36];
  const out: AuthData = { rpIdHash: a.slice(0, 32), flags, counter };
  if (flags & 0x40) {
    const len = (a[53] << 8) | a[54];
    out.credId = a.slice(55, 55 + len);
    const rest = a.slice(55 + len);
    const { end } = cborDecode(rest);
    out.coseKey = rest.slice(0, end);
  }
  return out;
}

function checkClientData(clientDataB64: string, type: string, challenge: string, origin: string) {
  const raw = b64u.dec(clientDataB64);
  const cd = JSON.parse(new TextDecoder().decode(raw));
  if (cd.type !== type) throw new Error("Tipo inválido");
  if (cd.challenge !== challenge) throw new Error("Desafio inválido");
  if (cd.origin !== origin) throw new Error("Origem inválida");
  return raw;
}

export function randomChallenge() { return b64u.enc(crypto.getRandomValues(new Uint8Array(32))); }

export async function verifyRegistration(resp: any, challenge: string, origin: string, rpID: string) {
  if (!resp || resp.type !== "public-key" || !resp.response) throw new Error("Resposta inválida");
  checkClientData(resp.response.clientDataJSON, "webauthn.create", challenge, origin);
  const att = cborDecode(b64u.dec(resp.response.attestationObject)).value as Map<string, any>;
  const auth = parseAuthData(att.get("authData"));
  if (!eq(auth.rpIdHash, await sha256(rpID))) throw new Error("RP inválido");
  if (!(auth.flags & 0x01)) throw new Error("Presença do utilizador não confirmada");
  if (!auth.credId || !auth.coseKey) throw new Error("Sem credencial");
  const alg = (cborDecode(auth.coseKey).value as Map<number, any>).get(3);
  if (alg !== -7 && alg !== -257) throw new Error("Algoritmo não suportado");
  return { id: b64u.enc(auth.credId), publicKey: auth.coseKey, counter: auth.counter };
}

function derToRaw(der: Uint8Array) {
  // ECDSA DER (SEQUENCE { r INTEGER, s INTEGER }) -> r||s de 32 bytes cada
  let p = 2;
  if (der[1] & 0x80) p = 2 + (der[1] & 0x7f);
  const readInt = () => { if (der[p++] !== 0x02) throw new Error("DER inválido"); const len = der[p++]; let v = der.slice(p, p + len); p += len; while (v.length > 32 && v[0] === 0) v = v.slice(1); const out = new Uint8Array(32); out.set(v, 32 - v.length); return out; };
  const r = readInt(), s = readInt();
  const raw = new Uint8Array(64); raw.set(r); raw.set(s, 32);
  return raw;
}

async function verifySig(coseKey: Uint8Array, sig: Uint8Array, data: Uint8Array) {
  const k = cborDecode(coseKey).value as Map<number, any>;
  const alg = k.get(3);
  if (alg === -7) {
    const key = await crypto.subtle.importKey("jwk", { kty: "EC", crv: "P-256", x: b64u.enc(k.get(-2)), y: b64u.enc(k.get(-3)), ext: true }, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
    return crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, derToRaw(sig), data);
  }
  if (alg === -257) {
    const key = await crypto.subtle.importKey("jwk", { kty: "RSA", n: b64u.enc(k.get(-1)), e: b64u.enc(k.get(-2)), alg: "RS256", ext: true }, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
    return crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, sig, data);
  }
  throw new Error("Algoritmo não suportado");
}

export async function verifyAuthentication(resp: any, challenge: string, origin: string, rpID: string, coseKey: Uint8Array, storedCounter: number) {
  if (!resp || resp.type !== "public-key" || !resp.response) throw new Error("Resposta inválida");
  const clientData = checkClientData(resp.response.clientDataJSON, "webauthn.get", challenge, origin);
  const authRaw = b64u.dec(resp.response.authenticatorData);
  const auth = parseAuthData(authRaw);
  if (!eq(auth.rpIdHash, await sha256(rpID))) throw new Error("RP inválido");
  if (!(auth.flags & 0x01)) throw new Error("Presença do utilizador não confirmada");
  const signed = new Uint8Array(authRaw.length + 32);
  signed.set(authRaw); signed.set(await sha256(clientData), authRaw.length);
  if (!(await verifySig(coseKey, b64u.dec(resp.response.signature), signed))) throw new Error("Assinatura inválida");
  if (auth.counter !== 0 && auth.counter <= storedCounter) throw new Error("Contador inválido (possível chave clonada)");
  return { newCounter: auth.counter };
}
