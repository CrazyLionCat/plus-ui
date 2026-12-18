declare module 'sm-crypto' {
  export function sm3(value: string): string;
  export const sm2: {
    verifyPublicKey(key: string): boolean;
    doEncrypt(message: string, publicKey: string, cipherMode?: number): string;
  };
  export const sm4: {
    encrypt(message: number[], key: number[], options: { padding: 'none'; output: 'array' }): number[];
  };
}
