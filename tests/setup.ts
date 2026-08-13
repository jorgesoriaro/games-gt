import { afterEach } from "vitest";

afterEach(() => {
  delete process.env.SUPER_ADMIN_NICKNAME;
  delete process.env.SUPER_ADMIN_PASSWORD;
  delete process.env.APP_ORIGIN;
});
