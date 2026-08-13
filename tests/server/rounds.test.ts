import request from "supertest";
import { describe, expect, it } from "vitest";
import { createServerBundle } from "../../src/server/app";
import { DataStore } from "../../src/server/store";

async function makeClass() {
  const bundle = await createServerBundle(DataStore.memory());
  const teacher = request.agent(bundle.app);
  const teacherAuth = await teacher
    .post("/api/auth/register-teacher")
    .send({ nickname: "teacher2", realName: "Teacher Two", password: "secret1" })
    .expect(201);
  const sessionResponse = await teacher
    .post("/api/sessions")
    .set("x-csrf-token", teacherAuth.body.csrfToken)
    .send({ name: "Game Theory" })
    .expect(201);

  const alice = request.agent(bundle.app);
  const aliceAuth = await alice
    .post("/api/auth/join")
    .send({ joinCode: sessionResponse.body.session.joinCode, nickname: "alice2", realName: "Alice Two", sex: "girl", password: "secret1" })
    .expect(201);
  const bob = request.agent(bundle.app);
  const bobAuth = await bob
    .post("/api/auth/join")
    .send({ joinCode: sessionResponse.body.session.joinCode, nickname: "bob2", realName: "Bob Two", sex: "boy", password: "secret1" })
    .expect(201);

  return {
    bundle,
    session: sessionResponse.body.session,
    teacher,
    teacherCsrf: teacherAuth.body.csrfToken as string,
    alice,
    aliceUserId: aliceAuth.body.user.id as string,
    aliceCsrf: aliceAuth.body.csrfToken as string,
    bob,
    bobCsrf: bobAuth.body.csrfToken as string,
  };
}

describe("round lifecycle", () => {
  it("allows changes until both pair players choose, then locks and scores immediately", async () => {
    const ctx = await makeClass();
    try {
      const roundResponse = await ctx.teacher
        .post(`/api/sessions/${ctx.session.id}/rounds`)
        .set("x-csrf-token", ctx.teacherCsrf)
        .send({ gameId: "pd-known" })
        .expect(201);
      const roundId = roundResponse.body.round.id;
      const matchId = roundResponse.body.matches[0].id;

      await ctx.alice
        .post(`/api/rounds/${roundId}/submit`)
        .set("x-csrf-token", ctx.aliceCsrf)
        .send({ matchId, choice: "Cooperate" })
        .expect(200);
      const changed = await ctx.alice
        .post(`/api/rounds/${roundId}/submit`)
        .set("x-csrf-token", ctx.aliceCsrf)
        .send({ matchId, choice: "Defect" })
        .expect(200);
      expect(changed.body.matches[0].choices[ctx.aliceUserId].choice).toBe("Defect");

      await ctx.bob
        .post(`/api/rounds/${roundId}/submit`)
        .set("x-csrf-token", ctx.bobCsrf)
        .send({ matchId, choice: "Cooperate" })
        .expect(200);

      const locked = await ctx.alice.get(`/api/rounds/${roundId}`).expect(200);
      expect(locked.body.matches[0]).toMatchObject({ status: "locked" });
      expect(locked.body.matches[0].scores[ctx.aliceUserId]).toBe(10);

      await ctx.alice
        .post(`/api/rounds/${roundId}/submit`)
        .set("x-csrf-token", ctx.aliceCsrf)
        .send({ matchId, choice: "Cooperate" })
        .expect(409);

      await ctx.teacher
        .post(`/api/rounds/${roundId}/close`)
        .set("x-csrf-token", ctx.teacherCsrf)
        .send({})
        .expect(200);
      const scoreboard = await ctx.alice.get(`/api/sessions/${ctx.session.id}/scoreboard`).expect(200);
      expect(scoreboard.body.scoreboard.find((row: { userId: string }) => row.userId === ctx.aliceUserId).sessionTotal).toBe(10);
    } finally {
      ctx.bundle.io.close();
    }
  });

  it("reveals opponents for previous blind rounds when the session toggle is enabled", async () => {
    const ctx = await makeClass();
    try {
      const roundResponse = await ctx.teacher
        .post(`/api/sessions/${ctx.session.id}/rounds`)
        .set("x-csrf-token", ctx.teacherCsrf)
        .send({ gameId: "pd-blind" })
        .expect(201);
      const roundId = roundResponse.body.round.id;

      const hidden = await ctx.alice.get(`/api/rounds/${roundId}`).expect(200);
      expect(hidden.body.matches[0].opponentNickname).toBeUndefined();

      await ctx.teacher
        .post(`/api/sessions/${ctx.session.id}/blind-reveal`)
        .set("x-csrf-token", ctx.teacherCsrf)
        .send({ blindReveal: true })
        .expect(200);
      const revealed = await ctx.alice.get(`/api/rounds/${roundId}`).expect(200);
      expect(revealed.body.matches[0].opponentNickname).toBe("bob2");
    } finally {
      ctx.bundle.io.close();
    }
  });
});
