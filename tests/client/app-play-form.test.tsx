/**
 * @vitest-environment jsdom
 */
import { render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "../../src/client/App";
import { GAME_CATALOG } from "../../src/domain/games";
import type { ApiState } from "../../src/client/api";

const apiMock = vi.fn();

vi.mock("../../src/client/api", () => ({
  api: (path: string, init?: RequestInit) => Promise.resolve(apiMock(path, init)),
  connectSocket: () => ({
    emit: vi.fn(),
    on: vi.fn(),
    close: vi.fn(),
  }),
}));

afterEach(() => {
  apiMock.mockReset();
  localStorage.clear();
});

describe("student play form", () => {
  it("uses game choice labels instead of teacher coordination options", async () => {
    localStorage.setItem("gamesgt:last-session", "session-1");
    apiMock.mockImplementation((path: string) => {
      if (path === "/api/me") {
        return Promise.resolve({
          user: {
            id: "student-1",
            role: "student",
            nickname: "alice",
            realName: "Alice Real",
            sex: "girl",
            disabled: false,
            mustChangePassword: false,
          },
          csrfToken: "csrf",
        });
      }
      if (path === "/api/games") {
        return Promise.resolve({ games: GAME_CATALOG });
      }
      if (path === "/api/sessions/session-1") {
        return Promise.resolve({
          session: {
            id: "session-1",
            teacherId: "teacher-1",
            name: "Class",
            joinCode: "ABC12345",
            joinCodeVersion: 1,
            active: true,
            blindReveal: false,
            createdAt: "2026-08-14T00:00:00.000Z",
            updatedAt: "2026-08-14T00:00:00.000Z",
          },
          participants: [],
          scoreboard: [],
          games: GAME_CATALOG,
          rounds: [
            {
              round: {
                id: "round-1",
                sessionId: "session-1",
                gameId: "pd-known",
                status: "open",
                options: ["A", "B", "C"],
                createdAt: "2026-08-14T00:00:00.000Z",
              },
              matches: [
                {
                  id: "match-1",
                  roundId: "round-1",
                  status: "pending",
                  opponentNickname: "bob",
                  role: "player1",
                  choices: {},
                },
              ],
            },
          ],
        });
      }
      if (path === "/api/profile") {
        return Promise.resolve({ history: [], leaderboard: [] });
      }
      throw new Error(`Unexpected API path: ${path}`);
    });

    render(<App apiState={stubApiState()} />);

    const choice = await screen.findByLabelText("Choice");
    const options = within(choice).getAllByRole("option").map((option) => option.textContent);

    expect(options).toEqual(["Cooperate", "Defect"]);
    expect(screen.getByRole("table", { name: "Prisoner's Dilemma - Known Pair payoff matrix" }).textContent).toContain("6 / 6");
    expect(screen.queryByRole("option", { name: "A" })).toBeNull();
  });
});

function stubApiState(): ApiState {
  return {
    setCsrfToken: vi.fn(),
  };
}
