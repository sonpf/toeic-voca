import type { VocaDataset } from '../types';

export interface EncryptedEnvelope {
  v: number;
  alg: string;
  kdf: string;
  iter: number;
  salt: string;
  iv: string;
  ct: string;
}

const CACHE_SALT_KEY = 'toeic_voca_30_cache_salt_v1';
const CACHE_DATA_KEY = 'toeic_voca_30_cache_data_v1';
const PASS_KEY = 'toeic_voca_30_pass_v1';

function b64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export async function decryptEnvelope(
  envelope: EncryptedEnvelope,
  passphrase: string
): Promise<VocaDataset> {
  if (!window.crypto?.subtle) {
    throw new Error('이 브라우저는 Web Crypto 복호화를 지원하지 않아요. HTTPS 주소에서 열어 주세요.');
  }
  const salt = b64ToBytes(envelope.salt);
  const iv = b64ToBytes(envelope.iv);
  const ct = b64ToBytes(envelope.ct);

  const keyMaterial = await window.crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey']
  );

  const aesKey = await window.crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations: envelope.iter,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt']
  );

  try {
    const plainBuf = await window.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: iv as BufferSource },
      aesKey,
      ct as BufferSource
    );
    return JSON.parse(new TextDecoder().decode(plainBuf)) as VocaDataset;
  } catch {
    throw new Error('비밀번호가 일치하지 않아요. 다시 확인해 주세요.');
  }
}

export function loadCachedDataset(expectedSalt: string): VocaDataset | null {
  try {
    const cachedSalt = localStorage.getItem(CACHE_SALT_KEY);
    if (cachedSalt !== expectedSalt) return null;
    const raw = localStorage.getItem(CACHE_DATA_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as VocaDataset;
  } catch {
    return null;
  }
}

export function saveCachedDataset(salt: string, dataset: VocaDataset, passphrase: string): void {
  try {
    localStorage.setItem(CACHE_SALT_KEY, salt);
    localStorage.setItem(CACHE_DATA_KEY, JSON.stringify(dataset));
    localStorage.setItem(PASS_KEY, passphrase);
  } catch {
    // ignore storage quota
  }
}

export function getSavedPassphrase(): string | null {
  try {
    return localStorage.getItem(PASS_KEY);
  } catch {
    return null;
  }
}

export function clearUnlockedCache(): void {
  try {
    localStorage.removeItem(CACHE_SALT_KEY);
    localStorage.removeItem(CACHE_DATA_KEY);
    localStorage.removeItem(PASS_KEY);
  } catch {
    // ignore
  }
}
