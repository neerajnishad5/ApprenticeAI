import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";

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

class S3DocumentStorage implements DocumentStorage {
  constructor(
    private readonly client: S3Client,
    private readonly bucket: string,
  ) {}

  async put(key: string, data: Uint8Array) {
    await this.client.send(
      new PutObjectCommand({ Bucket: this.bucket, Key: key, Body: data }),
    );
    return key;
  }

  async get(key: string) {
    const response = await this.client.send(
      new GetObjectCommand({ Bucket: this.bucket, Key: key }),
    );
    if (!response.Body) throw new Error(`Stored document "${key}" has no body.`);
    return Buffer.from(await response.Body.transformToByteArray());
  }

  async delete(key: string) {
    await this.client.send(
      new DeleteObjectCommand({ Bucket: this.bucket, Key: key }),
    );
  }
}

export function createDocumentStorage(environment = process.env): DocumentStorage {
  const config = {
    endpoint: environment.STORAGE_ENDPOINT?.trim(),
    region: environment.STORAGE_REGION?.trim(),
    bucket: environment.STORAGE_BUCKET?.trim(),
    accessKeyId: environment.STORAGE_ACCESS_KEY_ID?.trim(),
    secretAccessKey: environment.STORAGE_SECRET_ACCESS_KEY?.trim(),
  };
  const configuredValues = Object.values(config).filter(Boolean).length;

  if (configuredValues > 0 && configuredValues < Object.keys(config).length) {
    throw new Error(
      "Configure all STORAGE_ENDPOINT, STORAGE_REGION, STORAGE_BUCKET, STORAGE_ACCESS_KEY_ID, and STORAGE_SECRET_ACCESS_KEY values.",
    );
  }

  if (
    config.endpoint &&
    config.region &&
    config.bucket &&
    config.accessKeyId &&
    config.secretAccessKey
  ) {
    const endpoint = new URL(config.endpoint);
    if (endpoint.protocol !== "https:" && endpoint.protocol !== "http:") {
      throw new Error("Object storage endpoints must use HTTP or HTTPS.");
    }
    if (
      environment.NODE_ENV === "production" &&
      endpoint.protocol !== "https:"
    ) {
      throw new Error("Production object storage endpoints must use HTTPS.");
    }
    return new S3DocumentStorage(
      new S3Client({
        endpoint: config.endpoint,
        region: config.region,
        forcePathStyle: true,
        credentials: {
          accessKeyId: config.accessKeyId,
          secretAccessKey: config.secretAccessKey,
        },
      }),
      config.bucket,
    );
  }

  if (environment.NODE_ENV === "production") {
    throw new Error(
      "Production document storage must be configured with the STORAGE_* environment variables.",
    );
  }

  return new LocalDocumentStorage(
    environment.LOCAL_STORAGE_PATH ?? ".storage/documents",
  );
}

let storage: DocumentStorage | undefined;

export const documentStorage: DocumentStorage = {
  put: (key, data) => (storage ??= createDocumentStorage()).put(key, data),
  get: (key) => (storage ??= createDocumentStorage()).get(key),
  delete: (key) => (storage ??= createDocumentStorage()).delete(key),
};
