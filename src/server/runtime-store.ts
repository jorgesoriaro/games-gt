import { DataStore, type AppStore } from "./store";
import { PrismaStore } from "./prisma-store";

export type StorageDriver = "json" | "postgres";

export type RuntimeConfig = {
  storageDriver: StorageDriver;
  dataFile: string;
  databaseUrl?: string;
  appOrigin?: string;
  trustProxy: boolean;
};

const DEFAULT_SUPER_ADMIN_PASSWORD = "ChangeThisPassword1!";

export function resolveRuntimeConfig(env = process.env): RuntimeConfig {
  const nodeEnv = env.NODE_ENV ?? "development";
  const storageDriver = resolveStorageDriver(env);
  const appOrigin = env.APP_ORIGIN?.trim() || undefined;
  const databaseUrl = env.DATABASE_URL?.trim() || undefined;

  if (nodeEnv === "production") {
    if (storageDriver !== "postgres") {
      throw new Error("Production must use PostgreSQL storage. Set STORAGE_DRIVER=postgres and DATABASE_URL.");
    }
    if (!appOrigin) {
      throw new Error("APP_ORIGIN is required in production.");
    }
    if (!env.SUPER_ADMIN_PASSWORD || env.SUPER_ADMIN_PASSWORD === DEFAULT_SUPER_ADMIN_PASSWORD) {
      throw new Error("SUPER_ADMIN_PASSWORD must be set to a non-default value in production.");
    }
  }

  if (storageDriver === "postgres" && !databaseUrl) {
    throw new Error("DATABASE_URL is required when STORAGE_DRIVER=postgres.");
  }

  return {
    storageDriver,
    databaseUrl,
    appOrigin,
    dataFile: env.DATA_FILE || "./data/gamesgt.json",
    trustProxy: nodeEnv === "production" || env.TRUST_PROXY === "1",
  };
}

export async function loadRuntimeStore(config = resolveRuntimeConfig()): Promise<AppStore> {
  if (config.storageDriver === "postgres") {
    return PrismaStore.load(config.databaseUrl);
  }
  return DataStore.load(config.dataFile);
}

function resolveStorageDriver(env: NodeJS.ProcessEnv): StorageDriver {
  const configured = env.STORAGE_DRIVER?.trim().toLocaleLowerCase("en");
  if (!configured) {
    return env.NODE_ENV === "production" ? "postgres" : "json";
  }
  if (configured === "postgres" || configured === "json") {
    return configured;
  }
  throw new Error("STORAGE_DRIVER must be either json or postgres.");
}
