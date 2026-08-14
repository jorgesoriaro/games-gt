import request from "supertest";
import { describe, expect, it } from "vitest";
import { normalizeAnswer } from "../../src/domain/focal";
import { createServerBundle } from "../../src/server/app";
import { DataStore } from "../../src/server/store";

describe("focal lifecycle and export", () => {
  it("scores teacher-merged focal answers and exports formula-safe original text", async () => {
    const bundle = await createServerBundle(DataStore.memory());
    try {
      const teacher = request.agent(bundle.app);
      const teacherAuth = await teacher
        .post("/api/auth/register-teacher")
        .send({ nickname: "teacher3", realName: "Teacher Three", password: "secret1" })
        .expect(201);
      const sessionResponse = await teacher
        .post("/api/sessions")
        .set("x-csrf-token", teacherAuth.body.csrfToken)
        .send({ name: "Focal Session" })
        .expect(201);
      const session = sessionResponse.body.session;

      const alice = request.agent(bundle.app);
      const aliceAuth = await alice
        .post("/api/auth/join")
        .send({ joinCode: session.joinCode, nickname: "alice3", realName: "=Alice", sex: "girl", password: "secret1" })
        .expect(201);
      const bob = request.agent(bundle.app);
      const bobAuth = await bob
        .post("/api/auth/join")
        .send({ joinCode: session.joinCode, nickname: "bob3", realName: "Bob Three", sex: "boy", password: "secret1" })
        .expect(201);
      const cara = request.agent(bundle.app);
      const caraAuth = await cara
        .post("/api/auth/join")
        .send({ joinCode: session.joinCode, nickname: "cara3", realName: "Cara Three", sex: "girl", password: "secret1" })
        .expect(201);

      const roundResponse = await teacher
        .post(`/api/sessions/${session.id}/rounds`)
        .set("x-csrf-token", teacherAuth.body.csrfToken)
        .send({ gameId: "focal-points" })
        .expect(201);
      const roundId = roundResponse.body.round.id;

      await alice.post(`/api/rounds/${roundId}/submit`).set("x-csrf-token", aliceAuth.body.csrfToken).send({ song: "Imagine", place: "Main Square" }).expect(200);
      await bob.post(`/api/rounds/${roundId}/submit`).set("x-csrf-token", bobAuth.body.csrfToken).send({ song: "imagine!", place: "main square" }).expect(200);
      await cara.post(`/api/rounds/${roundId}/submit`).set("x-csrf-token", caraAuth.body.csrfToken).send({ song: "Hey Jude", place: "Plaza Mayor" }).expect(200);

      await teacher
        .post(`/api/rounds/${roundId}/focal/merge`)
        .set("x-csrf-token", teacherAuth.body.csrfToken)
        .send({
          prompt: "place",
          sourceKeys: [`place:${normalizeAnswer("Main Square")}`, `place:${normalizeAnswer("Plaza Mayor")}`],
          label: "Main Square",
        })
        .expect(200);
      await teacher.post(`/api/rounds/${roundId}/close`).set("x-csrf-token", teacherAuth.body.csrfToken).send({}).expect(200);

      const scoreboard = await teacher.get(`/api/sessions/${session.id}/scoreboard`).expect(200);
      expect(scoreboard.body.scoreboard.find((row: { userId: string }) => row.userId === aliceAuth.body.user.id).sessionTotal).toBe(3);
      expect(scoreboard.body.scoreboard.find((row: { userId: string }) => row.userId === caraAuth.body.user.id).sessionTotal).toBe(2);

      const exportResponse = await teacher.get(`/api/sessions/${session.id}/export.csv`).expect(200);
      expect(exportResponse.text).toContain("\"'=Alice\"");
      expect(exportResponse.text).toContain("\"Imagine / Main Square\"");
      expect(exportResponse.text).toContain("\"Hey Jude / Plaza Mayor\"");

      const superadmin = request.agent(bundle.app);
      await superadmin
        .post("/api/auth/login")
        .send({ nickname: "superadmin", password: "ChangeThisPassword1!" })
        .expect(200);
      const archiveChoices = await superadmin.get("/api/admin/archive/choices.csv").expect(200);
      expect(archiveChoices.text).toContain("\"song_group\",\"place_group\"");
      expect(archiveChoices.text).toContain("\"Hey Jude\",\"Plaza Mayor\",\"Hey Jude\",\"Main Square\"");
    } finally {
      bundle.io.close();
    }
  });
});
