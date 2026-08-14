import { afterEach } from "vitest";

afterEach(() => {
  delete process.env.SUPER_ADMIN_NICKNAME;
  delete process.env.SUPER_ADMIN_PASSWORD;
  delete process.env.APP_ORIGIN;
  delete process.env.STORAGE_DRIVER;
  delete process.env.DATABASE_URL;
  delete process.env.TRUST_PROXY;
  delete process.env.COOKIE_SECURE;
  delete process.env.DB_TX_MAX_WAIT_MS;
  delete process.env.DB_TX_TIMEOUT_MS;
});
