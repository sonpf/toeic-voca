#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const passphrase = process.env.VOCA_PASSPHRASE;
if (!passphrase || passphrase.length < 4) {
  console.error('VOCA_PASSPHRASE 환경변수가 필요해요 (4자 이상).');
  process.exit(1);
}

const inPath = path.resolve('data/voca-merged.json');
const outDir = path.resolve('public/data');
fs.mkdirSync(outDir, { recursive: true });
const outPath = path.join(outDir, 'voca.enc.json');

const plaintext = fs.readFileSync(inPath);
const iter = 150000;
const salt = crypto.randomBytes(16);
const iv = crypto.randomBytes(12);
const key = crypto.pbkdf2Sync(passphrase, salt, iter, 32, 'sha256');

const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
const enc = Buffer.concat([cipher.update(plaintext), cipher.final()]);
const tag = cipher.getAuthTag();
const ctWithTag = Buffer.concat([enc, tag]);

const envelope = {
  v: 1,
  alg: 'AES-256-GCM',
  kdf: 'PBKDF2-SHA256',
  iter,
  salt: salt.toString('base64'),
  iv: iv.toString('base64'),
  ct: ctWithTag.toString('base64'),
};

fs.writeFileSync(outPath, JSON.stringify(envelope), 'utf8');

// Verify decryption using Web Crypto API (identical to browser)
const subtle = globalThis.crypto.subtle;
const keyMaterial = await subtle.importKey('raw', new TextEncoder().encode(passphrase), 'PBKDF2', false, ['deriveKey']);
const aesKey = await subtle.deriveKey(
  { name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256' },
  keyMaterial,
  { name: 'AES-GCM', length: 256 },
  false,
  ['decrypt']
);
const decryptedBuf = await subtle.decrypt({ name: 'AES-GCM', iv }, aesKey, ctWithTag);
const parsed = JSON.parse(new TextDecoder().decode(decryptedBuf));
console.log(`Encrypted & WebCrypto-verified -> ${outPath} (${fs.statSync(outPath).size} bytes, ${parsed.totalWords} words)`);
