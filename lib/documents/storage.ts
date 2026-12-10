import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";

export interface DocumentStorage {
  put(key: string, data: Uint8Array): Promise<string>;
  get(key: string): Promise<Buffer>;
  delete(key: string): Promise<void>;
}

export function createStorageKey(userId: string, fileName: string) {
  const extension = path.extname(fileName).toLowerCase();
  return `${userId}/${crypto.randomUUID()}${extension}`;
}

class LocalDocumentStorage implements DocumentStorage {
  constructor(private readonly root: string) {}

  private resolve(key: string) {
    return path.resolve(this.root, key);
  }

  async put(key: string, data: Uint8Array) {
    const filePath = this.resolve(key);
    await mkdir(path.dirname(filePath), { recursive: true, mode: 0o700 });
    await writeFile(filePath, data, { mode: 0o600 });
    return key;
  }

  async get(key: string) {
    return readFile(this.resolve(key));
  }

  async delete(key: string) {
    await unlink(this.resolve(key)).catch((error: NodeJS.ErrnoException) => {
      if (error.code !== "ENOENT") throw error;
    });
  }
}

export const documentStorage = new LocalDocumentStorage(
  process.env.LOCAL_STORAGE_PATH ?? ".storage/documents",
);
