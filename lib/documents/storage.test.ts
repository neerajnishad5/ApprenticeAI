import { afterEach, describe, expect, it } from "vitest";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createDocumentStorage } from "./storage";

let storageDirectory: string | undefined;

afterEach(async () => {
  if (storageDirectory) {
    await rm(storageDirectory, { recursive: true, force: true });
    storageDirectory = undefined;
  }
});

describe("document storage", () => {
  it("persists local documents through put, get, and delete", async () => {
    storageDirectory = await mkdtemp(
      path.join(os.tmpdir(), "apprenticeai-storage-"),
    );
    const storage = createDocumentStorage({
      NODE_ENV: "test",
      LOCAL_STORAGE_PATH: storageDirectory,
    });
    const contents = Buffer.from("private document");

    await storage.put("user/document.txt", contents);
    await expect(storage.get("user/document.txt")).resolves.toEqual(contents);
    await storage.delete("user/document.txt");
    await expect(storage.get("user/document.txt")).rejects.toMatchObject({
      code: "ENOENT",
    });
  });

  it("rejects incomplete object storage configuration", () => {
    expect(() =>
      createDocumentStorage({
        NODE_ENV: "test",
        STORAGE_ENDPOINT: "https://storage.example.com",
      }),
    ).toThrow(/Configure all STORAGE_/);
  });

  it("requires object storage in production", () => {
    expect(() => createDocumentStorage({ NODE_ENV: "production" })).toThrow(
      /Production document storage must be configured/,
    );
  });

  it("rejects a non-HTTPS production object-storage endpoint", () => {
    expect(() =>
      createDocumentStorage({
        NODE_ENV: "production",
        STORAGE_ENDPOINT: "http://storage.example.com",
        STORAGE_REGION: "us-east-1",
        STORAGE_BUCKET: "documents",
        STORAGE_ACCESS_KEY_ID: "access-key",
        STORAGE_SECRET_ACCESS_KEY: "secret-key",
      }),
    ).toThrow(/must use HTTPS/);
  });
});
