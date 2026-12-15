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

class BoxStorageAdapter implements StorageAdapter {
  async uploadFile(params: { householdId: string; fileName: string; buffer: Buffer }): Promise<StoredFileResult> {
    const clientId = process.env.BOX_CLIENT_ID;
    const clientSecret = process.env.BOX_CLIENT_SECRET;
    const enterpriseId = process.env.BOX_ENTERPRISE_ID;
    const parentFolderId = process.env.BOX_PARENT_FOLDER_ID;

    if (!clientId || !clientSecret || !enterpriseId || !parentFolderId) {
      throw new Error("Box credentials and BOX_PARENT_FOLDER_ID are required when DEMO_MODE=false.");
    }

    // Server-side Box Node SDK (Client Credentials Grant)
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const BoxSDK = require("box-node-sdk");
    const sdk = new BoxSDK({ clientID: clientId, clientSecret });
    const client = sdk.getCCGClientForEnterprise(enterpriseId);

    // Ensure one subfolder per household named with householdId (never client name)
    const items = await client.folders.getItems(parentFolderId, { fields: "id,name,type" });
    let folderId: string | undefined = items.entries.find(
      (e: { type: string; name: string; id: string }) => e.type === "folder" && e.name === params.householdId
    )?.id;

    if (!folderId) {
      const created = await client.folders.create(parentFolderId, params.householdId);
      folderId = created.id;
    }

    const uploaded = await client.files.uploadFile(folderId, params.fileName, params.buffer);
    const fileId = uploaded.entries[0]?.id;
    return {
      storageRef: `box://${fileId}`,
      provider: "box"
    };
  }
}

export function getStorageAdapter(): StorageAdapter {
  if (isDemoMode()) {
    return new LocalMockStorageAdapter();
  }
  return new BoxStorageAdapter();
}
