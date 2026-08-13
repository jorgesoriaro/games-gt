import { describe, expect, it } from "vitest";
import { resolveRuntimeConfig } from "../../src/server/runtime-store";

function withEnv<T>(env: Record<string, string | undefined>, fn: () => T): T {
  const previous = Object.fromEntries(Object.keys(env).map((key) => [key, process.env[key]]));
  for (const [key, value] of Object.entries(env)) {
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }
  try {
    return fn();
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
  }
}

describe("runtime store config", () => {
  it("uses JSON storage by default for local development", () => {
    const config = withEnv(
      {
        NODE_ENV: "development",
        STORAGE_DRIVER: undefined,
        DATABASE_URL: undefined,
        APP_ORIGIN: undefined,
        SUPER_ADMIN_PASSWORD: undefined,
      },
      () => resolveRuntimeConfig(),
    );

    expect(config.storageDriver).toBe("json");
  });

  it("requires PostgreSQL and hardened env values in production", () => {
    expect(() =>
      withEnv(
        {
          NODE_ENV: "production",
          STORAGE_DRIVER: "json",
          DATABASE_URL: undefined,
          APP_ORIGIN: "https://games.example.edu",
          SUPER_ADMIN_PASSWORD: "StrongPassword1!",
        },
        () => resolveRuntimeConfig(),
      ),
    ).toThrow(/PostgreSQL/i);

    expect(() =>
      withEnv(
        {
          NODE_ENV: "production",
          STORAGE_DRIVER: "postgres",
          DATABASE_URL: "postgresql://gamesgt:gamesgt@localhost:5432/gamesgt",
          APP_ORIGIN: undefined,
          SUPER_ADMIN_PASSWORD: "StrongPassword1!",
        },
        () => resolveRuntimeConfig(),
      ),
    ).toThrow(/APP_ORIGIN/);
  });

  it("accepts explicit PostgreSQL production config", () => {
    const config = withEnv(
      {
        NODE_ENV: "production",
        STORAGE_DRIVER: "postgres",
        DATABASE_URL: "postgresql://gamesgt:gamesgt@localhost:5432/gamesgt",
        APP_ORIGIN: "https://games.example.edu",
        SUPER_ADMIN_PASSWORD: "StrongPassword1!",
      },
      () => resolveRuntimeConfig(),
    );

    expect(config.storageDriver).toBe("postgres");
  });
});
