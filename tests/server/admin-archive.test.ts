import request from "supertest";
import { describe, expect, it } from "vitest";
import { createServerBundle } from "../../src/server/app";
import { DataStore } from "../../src/server/store";

describe("superadmin archive", () => {
  it("lists played rounds and exports choices only for superadmin", async () => {
    const bundle = await createServerBundle(DataStore.memory());
    try {
      const superadmin = request.agent(bundle.app);
      const superAuth = await superadmin
        .post("/api/auth/login")
        .send({ nickname: "superadmin", password: "ChangeThisPassword1!" })
        .expect(200);

      const teacher = request.agent(bundle.app);
      const teacherAuth = await teacher
        .post("/api/auth/register-teacher")
        .send({ nickname: "archive-teacher", realName: "Archive Teacher", password: "secret1" })
        .expect(201);
      const sessionResponse = await teacher
        .post("/api/sessions")
        .set("x-csrf-token", teacherAuth.body.csrfToken)
        .send({ name: "Archive Session" })
        .expect(201);
      const session = sessionResponse.body.session;

      const alice = request.agent(bundle.app);
      const aliceAuth = await alice
        .post("/api/auth/join")
        .send({ joinCode: session.joinCode, nickname: "archive-alice", realName: "Alice Archive", sex: "girl", password: "secret1" })
        .expect(201);
      const bob = request.agent(bundle.app);
      const bobAuth = await bob
        .post("/api/auth/join")
        .send({ joinCode: session.joinCode, nickname: "archive-bob", realName: "Bob Archive", sex: "boy", password: "secret1" })
        .expect(201);

      const roundResponse = await teacher
        .post(`/api/sessions/${session.id}/rounds`)
        .set("x-csrf-token", teacherAuth.body.csrfToken)
        .send({ gameId: "pd-known" })
        .expect(201);
      const roundId = roundResponse.body.round.id;
      const aliceView = await alice.get(`/api/sessions/${session.id}`).expect(200);
      const aliceMatch = aliceView.body.rounds[0].matches.find((match: { role?: string }) => match.role);

      await alice
        .post(`/api/rounds/${roundId}/submit`)
        .set("x-csrf-token", aliceAuth.body.csrfToken)
        .send({ matchId: aliceMatch.id, choice: "Cooperate" })
        .expect(200);
      await bob
        .post(`/api/rounds/${roundId}/submit`)
        .set("x-csrf-token", bobAuth.body.csrfToken)
        .send({ matchId: aliceMatch.id, choice: "Defect" })
        .expect(200);
      await teacher.post(`/api/rounds/${roundId}/close`).set("x-csrf-token", teacherAuth.body.csrfToken).send({}).expect(200);

      await teacher.get("/api/admin/archive").expect(403);

      const archive = await superadmin
        .get("/api/admin/archive")
        .set("x-csrf-token", superAuth.body.csrfToken)
        .expect(200);
      expect(archive.body.rounds[0]).toMatchObject({
        sessionName: "Archive Session",
        teacherNickname: "archive-teacher",
        gameId: "pd-known",
        status: "closed",
        choiceCount: 2,
      });

      const choices = await superadmin.get("/api/admin/archive/choices.csv").expect(200);
      expect(choices.text).toContain("\"Archive Session\"");
      expect(choices.text).toContain("\"Alice Archive\"");
      expect(choices.text).toContain("\"Cooperate\"");
      expect(choices.text).toContain("\"Defect\"");

      const rounds = await superadmin.get("/api/admin/archive/rounds.csv").expect(200);
      expect(rounds.text).toContain("\"Archive Session\"");
      expect(rounds.text).toContain("\"Prisoner's Dilemma - Known Pair\"");
    } finally {
      bundle.io.close();
    }
  });
});
