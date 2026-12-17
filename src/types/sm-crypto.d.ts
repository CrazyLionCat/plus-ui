declare module 'sm-crypto' {
  export const sm2: {
    doEncrypt(message: string, publicKey: string, cipherMode?: number): string;
  };
  export const sm4: {
    encrypt(message: string, key: string, options?: Record<string, string>): string;
    decrypt(message: string, key: string, options?: Record<string, string>): string;
  };
}
