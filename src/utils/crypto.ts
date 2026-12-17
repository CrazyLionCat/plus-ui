import { sm2, sm4 } from 'sm-crypto';

const encoder = new TextEncoder();
const bytesToHex = (bytes: Uint8Array) => Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
const hexToBytes = (hex: string) => Uint8Array.from(hex.match(/.{2}/g) ?? [], byte => Number.parseInt(byte, 16));
const bytesToBase64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const base64ToBytes = (value: string) => Uint8Array.from(atob(value), char => char.charCodeAt(0));

/** 使用 SM2 C1C3C2 公钥加密，并以 Base64 输出给后端 Hutool。 */
export function encryptSm2(message: string, publicKey: string) {
  const cipherHex = sm2.doEncrypt(message, publicKey, 1);
  return bytesToBase64(hexToBytes(`04${cipherHex}`));
}

/** 生成随机 SM4 密钥，并保持 Hutool 字符串密钥格式。 */
export function generateSm4Key() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, byte => String.fromCharCode(33 + (byte % 90))).join('');
}

/** 使用 SM4 ECB 与 PKCS7 填充加密，密文采用 Base64 编码。 */
export function encryptWithSm4(message: string, key: string) {
  const keyHex = bytesToHex(encoder.encode(key));
  const cipherHex = sm4.encrypt(message, keyHex, { mode: 'ecb', output: 'string' });
  return bytesToBase64(hexToBytes(cipherHex));
}

/** 解密 SM4 ECB 与 PKCS7 填充的 Base64 密文。 */
export function decryptWithSm4(message: string, key: string) {
  const keyHex = bytesToHex(encoder.encode(key));
  return sm4.decrypt(bytesToHex(base64ToBytes(message)), keyHex, { mode: 'ecb' });
}
