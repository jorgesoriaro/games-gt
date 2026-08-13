import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import type { AppData } from "../shared/types";

export type AppStore = {
  read<T>(fn: (data: AppData) => T): Promise<T>;
  write<T>(fn: (data: AppData) => T | Promise<T>): Promise<T>;
};

export function emptyData(): AppData {
  return {
    users: [],
    authSessions: [],
    classSessions: [],
    participants: [],
    rounds: [],
    matches: [],
    scoreEntries: [],
    focalResponses: [],
    focalMerges: [],
    resetCodes: [],
  };
}

export class DataStore implements AppStore {
  private queue = Promise.resolve();

  constructor(
    public data: AppData,
    private readonly filePath?: string,
  ) {}

  static async load(filePath = process.env.DATA_FILE ?? "./data/gamesgt.json"): Promise<DataStore> {
    const resolved = resolve(filePath);
    if (!existsSync(resolved)) {
      return new DataStore(emptyData(), resolved);
    }
    const raw = await readFile(resolved, "utf8");
    return new DataStore({ ...emptyData(), ...JSON.parse(raw) } as AppData, resolved);
  }

  static memory(data: AppData = emptyData()): DataStore {
    return new DataStore(data);
  }

  async read<T>(fn: (data: AppData) => T): Promise<T> {
    await this.queue;
    return fn(this.data);
  }

  async write<T>(fn: (data: AppData) => T | Promise<T>): Promise<T> {
    const next = this.queue.then(async () => {
      const result = await fn(this.data);
      await this.persist();
      return result;
    });
    this.queue = next.then(
      () => undefined,
      () => undefined,
    );
    return next;
  }

  async persist(): Promise<void> {
    if (!this.filePath) {
      return;
    }
    await mkdir(dirname(this.filePath), { recursive: true });
    await writeFile(this.filePath, `${JSON.stringify(this.data, null, 2)}\n`, "utf8");
  }
}

export function nowIso(): string {
  return new Date().toISOString();
}
