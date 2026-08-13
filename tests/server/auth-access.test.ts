import request from "supertest";
import { describe, expect, it } from "vitest";
import { createServerBundle } from "../../src/server/app";
import { DataStore } from "../../src/server/store";

describe("auth and access", () => {
  it("requires CSRF after login and keeps student private fields teacher-only", async () => {
    const bundle = await createServerBundle(DataStore.memory());
    try {
      const teacher = request.agent(bundle.app);
      const registered = await teacher
        .post("/api/auth/register-teacher")
        .send({ nickname: "teacher1", realName: "Teacher One", password: "secret1" })
        .expect(201);
      const csrf = registered.body.csrfToken as string;

      await teacher.post("/api/sessions").send({ name: "Microeconomics" }).expect(403);
      const sessionResponse = await teacher
        .post("/api/sessions")
        .set("x-csrf-token", csrf)
        .send({ name: "Microeconomics" })
        .expect(201);
      const session = sessionResponse.body.session;

      const alice = request.agent(bundle.app);
      await alice
        .post("/api/auth/join")
        .send({ joinCode: session.joinCode, nickname: "alice", realName: "Alice Real", sex: "girl", password: "secret1" })
        .expect(201);

      const studentView = await alice.get(`/api/sessions/${session.id}`).expect(200);
      expect(studentView.body.participants[0]).toMatchObject({ nickname: "alice" });
      expect(studentView.body.participants[0]).not.toHaveProperty("realName");
      expect(studentView.body.participants[0]).not.toHaveProperty("sex");

      const teacherView = await teacher.get(`/api/sessions/${session.id}`).expect(200);
      expect(teacherView.body.participants[0]).toMatchObject({
        nickname: "alice",
        realName: "Alice Real",
        sex: "girl",
      });
    } finally {
      bundle.io.close();
    }
  });
});
