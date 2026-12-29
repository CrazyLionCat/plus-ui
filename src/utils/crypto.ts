import { GCM } from '@stablelib/gcm';
import { sm2, sm3, sm4 } from 'sm-crypto';

const encoder = new TextEncoder();
const random = (size: number) => crypto.getRandomValues(new Uint8Array(size));
const hex = (bytes: Uint8Array) => Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
function encode(bytes: Uint8Array) {
  let value = '';
  for (let i = 0; i < bytes.length; i += 8192) value += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(value);
}

function decode(value: string) {
  return Uint8Array.from(atob(value), c => c.charCodeAt(0));
}

export function checkPublicKey(key: string) {
  if (!/^04[0-9a-f]{128}$/i.test(key) || !sm2.verifyPublicKey(key)) throw new Error('SM2 公钥配置无效');
}

const salt = hex(random(16));
export function submitDigest(url: string, data: unknown) {
  return sm3(JSON.stringify([salt, url, data]));
}

// GCM uses only the forward block permutation, including for decryption.
class Sm4Block {
  readonly blockSize = 16;
  private key: number[] = [];
  constructor(password: Uint8Array) {
    this.setKey(password);
  }
  setKey(password: Uint8Array): this {
    if (password.length !== 16) throw new Error('Invalid SM4 key length');
    this.clean();
    this.key = Array.from(password);
    return this;
  }
  encryptBlock(src: Uint8Array, dst: Uint8Array): this {
    dst.set(sm4.encrypt(Array.from(src.subarray(0, 16)), this.key, { padding: 'none', output: 'array' }));
    return this;
  }
  decryptBlock(): never {
    throw new Error('Unsupported block operation');
  }
  clean(): this {
    this.key.fill(0);
    return this;
  }
}

export function seal(method: string, target: string, data: string, publicKey: string, encrypted = true) {
  const password = random(16);
  const reply = random(16);
  const timestamp = Date.now();
  const nonce = hex(random(16));
  const context = [timestamp, nonce, method.toUpperCase(), target].join('\n');
  const iv = random(12);
  const request = new GCM(new Sm4Block(password));
  const clearBody = method.toUpperCase() === 'GET' || !encrypted;
  const raw = method.toUpperCase() === 'GET' ? '' : data;
  const aad = clearBody ? 'plain\n' + context + '\n' + encode(encoder.encode(raw)) : 'request\n' + context;
  const sealed = request.seal(iv, encoder.encode(clearBody ? '' : raw), encoder.encode(aad));
  const body = clearBody ? raw : encode(sealed.subarray(0, -16));
  const envelope = [timestamp, nonce, hex(password), hex(reply), hex(iv), hex(sealed.subarray(-16))].join('.');
  const wrapped = '04' + sm2.doEncrypt(envelope, publicKey, 1);
  const header = encode(Uint8Array.from(wrapped.match(/../g)!, b => parseInt(b, 16)));

  function open(value: string) {
    const [prefix, vector, cipher, extra] = value.split('.');
    if (prefix !== 'gm2' || extra !== undefined || vector?.length !== 16 || !cipher || cipher.length < 24) {
      throw new Error('Invalid response');
    }
    const response = new GCM(new Sm4Block(reply));
    const plain = response.open(decode(vector), decode(cipher), encoder.encode('response\n' + context));
    if (!plain) throw new Error('Invalid response authentication');
    return plain.length === 0 ? null : JSON.parse(new TextDecoder().decode(plain));
  }
  return { body, header, open };
}

export function unpack(response: { config?: object; data?: unknown; status?: number }) {
  const config = response.config as { openPacket?: (value: string) => unknown } | undefined;
  const open = config?.openPacket;
  delete config?.openPacket;
  if (!open) return;
  if (response.status === 204 || response.status === 205) {
    response.data = null;
    return;
  }
  if (!('data' in response) || (Number(response.status) >= 400 && typeof response.data === 'object')) return;
  if (typeof response.data !== 'string' || !response.data) throw new Error('响应必须加密');
  response.data = open(response.data);
}
