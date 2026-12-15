import fs from "fs/promises";
import path from "path";
import { isDemoMode } from "../constants";

export interface StoredFileResult {
  storageRef: string;
  provider: "local_mock" | "box";
}

export interface StorageAdapter {
  uploadFile(params: {
    householdId: string;
    fileName: string;
    buffer: Buffer;
  }): Promise<StoredFileResult>;
}

class LocalMockStorageAdapter implements StorageAdapter {
  async uploadFile(params: { householdId: string; fileName: string; buffer: Buffer }): Promise<StoredFileResult> {
    const safeName = params.fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
    const root = process.env.VERCEL === "1" ? "/tmp/mock-storage" : path.join(process.cwd(), "mock-storage");
    const folder = path.join(root, params.householdId);
    await fs.mkdir(folder, { recursive: true });
    const stamped = `${Date.now()}_${safeName}`;
    const fullPath = path.join(folder, stamped);
    await fs.writeFile(fullPath, params.buffer);
    return {
      storageRef: `mock://${params.householdId}/${stamped}`,
      provider: "local_mock"
    };
  }
}

/**
 * Real Box upload is intentionally NOT bundled in this demo build: the box-node-sdk
 * dependency was removed (f6647f4). Demo mode always uses LocalMockStorageAdapter,
 * so no request ever leaves the app. Wiring a real Box adapter (server-side, sandbox
 * folder only, CCO-approved) is a separate, reviewed change.
 */
class BoxStorageNotConfiguredAdapter implements StorageAdapter {
  async uploadFile(): Promise<StoredFileResult> {
    throw new Error(
      "Real Box storage is not included in this build. Set DEMO_MODE=true to use the local mock storage."
    );
  }
}

export function getStorageAdapter(): StorageAdapter {
  if (isDemoMode()) {
    return new LocalMockStorageAdapter();
  }
  return new BoxStorageNotConfiguredAdapter();
}
