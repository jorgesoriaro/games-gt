import type React from "react";
import { useEffect, useState } from "react";
import {
  Activity,
  Download,
  Eye,
  EyeOff,
  Lock,
  LogOut,
  Play,
  RefreshCw,
  Save,
  Shield,
  Trophy,
  UserPlus,
  Users,
} from "lucide-react";
import type {
  ApiMe,
  ChoiceSubmission,
  ClassSession,
  FocalGroup,
  GameDefinition,
  GameId,
  MatchView,
  PrivateUser,
  RoundView,
  ScoreRow,
  Sex,
} from "../shared/types";
import { api, connectSocket, type ApiState } from "./api";

type SessionPayload = {
  session: ClassSession;
  participants: Array<{ userId: string; nickname: string; realName?: string; sex?: Sex; joinedAt: string }>;
  rounds: RoundView[];
  scoreboard: ScoreRow[];
  games: GameDefinition[];
};

type Toast = { kind: "ok" | "error"; text: string };
type AdminArchiveRound = {
  roundId: string;
  sessionName: string;
  teacherNickname: string;
  gameTitle: string;
  status: string;
  createdAt: string;
  closedAt?: string;
  participantCount: number;
  matchCount: number;
  choiceCount: number;
};

export default function App({ apiState }: { apiState: ApiState }) {
  const [me, setMe] = useState<PrivateUser | null>(null);
  const [games, setGames] = useState<GameDefinition[]>([]);
  const [sessions, setSessions] = useState<ClassSession[]>([]);
  const [activeSession, setActiveSession] = useState<SessionPayload | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const [loading, setLoading] = useState(true);

  async function refresh(sessionId = activeSession?.session.id) {
    const mePayload = await api<ApiMe>("/api/me");
    apiState.setCsrfToken(mePayload.csrfToken);
    setMe(mePayload.user);
    const gamePayload = await api<{ games: GameDefinition[] }>("/api/games");
    setGames(gamePayload.games);
    if (mePayload.user?.role === "teacher" || mePayload.user?.role === "superadmin") {
      const sessionPayload = await api<{ sessions: ClassSession[] }>("/api/sessions");
      setSessions(sessionPayload.sessions);
      const preferred = sessionId ?? sessionPayload.sessions.find((session) => session.active && !session.deletedAt)?.id;
      if (preferred) {
        setActiveSession(await api<SessionPayload>(`/api/sessions/${preferred}`));
      }
    } else if (mePayload.user?.role === "student") {
      const stored = localStorage.getItem("gamesgt:last-session");
      if (stored) {
        setActiveSession(await api<SessionPayload>(`/api/sessions/${stored}`).catch(() => null));
      }
    }
  }

  useEffect(() => {
    refresh()
      .catch((error) => setToast({ kind: "error", text: error.message }))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!activeSession || !me) return;
    const socket = connectSocket();
    socket.emit("session:join", activeSession.session.id);
    socket.on("session:update", (payload: SessionPayload) => setActiveSession(payload));
    socket.on("round:update", () => refresh(activeSession.session.id).catch(() => undefined));
    socket.on("scoreboard:update", () => refresh(activeSession.session.id).catch(() => undefined));
    return () => {
      socket.close();
    };
  }, [activeSession?.session.id, me?.id]);

  function notify(kind: Toast["kind"], text: string) {
    setToast({ kind, text });
    window.setTimeout(() => setToast(null), 3600);
  }

  async function logout() {
    await api("/api/auth/logout", { method: "POST" });
    apiState.setCsrfToken(undefined);
    setMe(null);
    setActiveSession(null);
    setSessions([]);
  }

  if (loading) {
    return <Shell toast={toast}><StatusPanel icon={<RefreshCw />} title="Loading Games GT" text="Connecting to the classroom server." /></Shell>;
  }

  return (
    <Shell toast={toast}>
      <header className="topbar">
        <div>
          <p className="eyebrow">Games GT</p>
          <h1>Classroom game theory</h1>
        </div>
        {me ? (
          <button className="iconButton" type="button" onClick={logout} aria-label="Log out" title="Log out">
            <LogOut size={20} />
          </button>
        ) : null}
      </header>

      {!me ? (
        <AuthPanel onSignedIn={(user, csrfToken, session) => {
          apiState.setCsrfToken(csrfToken);
          setMe(user);
          if (session) localStorage.setItem("gamesgt:last-session", session.id);
          refresh(session?.id).catch((error) => notify("error", error.message));
        }} notify={notify} />
      ) : me.role === "teacher" || me.role === "superadmin" ? (
        <TeacherPanel
          me={me}
          games={games}
          sessions={sessions}
          activeSession={activeSession}
          setActiveSession={setActiveSession}
          refresh={refresh}
          notify={notify}
        />
      ) : (
        <StudentPanel me={me} games={games} activeSession={activeSession} refresh={refresh} notify={notify} />
      )}
    </Shell>
  );
}

function Shell({ children, toast }: { children: React.ReactNode; toast: Toast | null }) {
  return (
    <main className="appShell">
      {children}
      {toast ? <div className={`toast ${toast.kind}`} role="status">{toast.text}</div> : null}
    </main>
  );
}

function AuthPanel({
  onSignedIn,
  notify,
}: {
  onSignedIn(user: PrivateUser, csrfToken?: string, session?: ClassSession): void;
  notify(kind: Toast["kind"], text: string): void;
}) {
  const [mode, setMode] = useState<"student" | "teacher" | "login">("student");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const body = Object.fromEntries(form.entries());
    try {
      const path =
        mode === "teacher" ? "/api/auth/register-teacher" : mode === "student" ? "/api/auth/join" : "/api/auth/login";
      const result = await api<{ user: PrivateUser; csrfToken?: string; session?: ClassSession }>(path, {
        method: "POST",
        body: JSON.stringify(body),
      });
      notify("ok", "Signed in.");
      onSignedIn(result.user, result.csrfToken, result.session);
    } catch (error) {
      notify("error", error instanceof Error ? error.message : "Sign in failed.");
    }
  }

  return (
    <section className="panel">
      <div className="segmented" role="tablist" aria-label="Sign in mode">
        <button className={mode === "student" ? "active" : ""} type="button" onClick={() => setMode("student")}>
          <UserPlus size={16} /> Student
        </button>
        <button className={mode === "teacher" ? "active" : ""} type="button" onClick={() => setMode("teacher")}>
          <Shield size={16} /> Teacher
        </button>
        <button className={mode === "login" ? "active" : ""} type="button" onClick={() => setMode("login")}>
          <Lock size={16} /> Login
        </button>
      </div>

      <form className="formGrid" onSubmit={submit}>
        {mode === "student" ? <Input name="joinCode" label="Join code" autoCapitalize="characters" required /> : null}
        <Input name="nickname" label="Nickname" required />
        {mode !== "login" ? <Input name="realName" label="Real name" required /> : null}
        {mode === "student" ? (
          <label className="field">
            <span>Sex category</span>
            <select name="sex" required>
              <option value="boy">Boy</option>
              <option value="girl">Girl</option>
            </select>
          </label>
        ) : null}
        <Input name="password" label="Password" type="password" required />
        <button className="primary" type="submit">
          <UserPlus size={18} /> Continue
        </button>
      </form>
    </section>
  );
}

function TeacherPanel({
  me,
  games,
  sessions,
  activeSession,
  setActiveSession,
  refresh,
  notify,
}: {
  me: PrivateUser;
  games: GameDefinition[];
  sessions: ClassSession[];
  activeSession: SessionPayload | null;
  setActiveSession(payload: SessionPayload | null): void;
  refresh(sessionId?: string): Promise<void>;
  notify(kind: Toast["kind"], text: string): void;
}) {
  const latestRound = activeSession?.rounds.find((view) => view.round.status === "open") ?? activeSession?.rounds.at(-1);

  async function createSession(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = String(new FormData(event.currentTarget).get("name") ?? "");
    const { session } = await api<{ session: ClassSession }>("/api/sessions", { method: "POST", body: JSON.stringify({ name }) });
    await refresh(session.id);
    notify("ok", "Session created.");
  }

  async function startRound(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activeSession) return;
    const form = new FormData(event.currentTarget);
    const options = String(form.get("options") || "A,B,C").split(",").map((item) => item.trim()).filter(Boolean);
    const result = await api<RoundView>(`/api/sessions/${activeSession.session.id}/rounds`, {
      method: "POST",
      body: JSON.stringify({ gameId: form.get("gameId"), options }),
    });
    await refresh(result.round.sessionId);
    notify("ok", "Round started.");
  }

  async function mutate(path: string, body: object, message: string) {
    await api(path, { method: "POST", body: JSON.stringify(body) });
    await refresh(activeSession?.session.id);
    notify("ok", message);
  }

  return (
    <div className="stack">
      <section className="panel identityRow">
        <div>
          <p className="eyebrow">Teacher</p>
          <h2>{me.realName}</h2>
        </div>
        <span className="badge">{me.nickname}</span>
      </section>

      <section className="panel">
        <h2>Sessions</h2>
        <form className="inlineForm" onSubmit={createSession}>
          <Input name="name" label="Session name" placeholder={`Class session ${new Date().toISOString().slice(0, 10)}`} />
          <button className="primary" type="submit"><Users size={18} /> Create</button>
        </form>
        <div className="chipList">
          {sessions.map((session) => (
            <button key={session.id} className={activeSession?.session.id === session.id ? "chip active" : "chip"} type="button" onClick={() => refresh(session.id)}>
              {session.name}
            </button>
          ))}
        </div>
      </section>

      {activeSession ? (
        <>
          <section className="panel sessionHeader">
            <div>
              <p className="eyebrow">Join code</p>
              <div className="joinCode">{activeSession.session.joinCode}</div>
            </div>
            <div className="toolbar">
              <button title="Rotate code" type="button" onClick={() => mutate(`/api/sessions/${activeSession.session.id}/rotate-code`, {}, "Join code rotated.")}>
                <RefreshCw size={18} />
              </button>
              <button title="Reveal blind opponents" type="button" onClick={() => mutate(`/api/sessions/${activeSession.session.id}/blind-reveal`, { blindReveal: !activeSession.session.blindReveal }, "Blind reveal changed.")}>
                {activeSession.session.blindReveal ? <Eye size={18} /> : <EyeOff size={18} />}
              </button>
              <a className="iconLink" title="Export CSV" href={`/api/sessions/${activeSession.session.id}/export.csv`}>
                <Download size={18} />
              </a>
            </div>
          </section>

          <section className="panel">
            <h2>Run a round</h2>
            <form className="formGrid" onSubmit={startRound}>
              <label className="field">
                <span>Game</span>
                <select name="gameId">
                  {games.map((game) => <option key={game.id} value={game.id}>{game.title}</option>)}
                </select>
              </label>
              <Input name="options" label="Coordination options" defaultValue="A,B,C" />
              <button className="primary" type="submit"><Play size={18} /> Start round</button>
            </form>
          </section>

          <RoundControl latestRound={latestRound} refresh={refresh} notify={notify} />
          <FocalReview latestRound={latestRound} notify={notify} refresh={refresh} />
          <Scoreboard title="Session scoreboard" rows={activeSession.scoreboard} />
          <Participants participants={activeSession.participants} />
        </>
      ) : (
        <StatusPanel icon={<Users />} title="No active session" text="Create a session to get a join code for students." />
      )}
      {me.role === "superadmin" ? <AdminPanel sessions={sessions} refresh={refresh} notify={notify} /> : null}
    </div>
  );
}

function RoundControl({
  latestRound,
  refresh,
  notify,
}: {
  latestRound?: RoundView;
  refresh(sessionId?: string): Promise<void>;
  notify(kind: Toast["kind"], text: string): void;
}) {
  if (!latestRound) return null;
  const pending = latestRound.matches.filter((match) => match.status === "pending");
  return (
    <section className="panel">
      <div className="sectionHeader">
        <div>
          <p className="eyebrow">Current round</p>
          <h2>{latestRound.round.gameId}</h2>
        </div>
        <span className={`badge ${latestRound.round.status}`}>{latestRound.round.status}</span>
      </div>
      <div className="matchList">
        {latestRound.matches.map((match) => (
          <div className="matchRow" key={match.id}>
            <span>{match.id.slice(0, 8)}</span>
            <strong>{match.status}</strong>
            {match.status === "pending" ? (
              <button type="button" onClick={async () => {
                await api(`/api/matches/${match.id}/close`, { method: "POST", body: JSON.stringify({}) });
                await refresh(latestRound.round.sessionId);
                notify("ok", "Match closed for missing submissions.");
              }}>Close missing</button>
            ) : null}
          </div>
        ))}
      </div>
      <button
        className="primary"
        type="button"
        onClick={async () => {
          if (pending.length && !confirm(`Close round with ${pending.length} pending match(es)? Affected scores default to 0.`)) return;
          await api(`/api/rounds/${latestRound.round.id}/close`, { method: "POST", body: JSON.stringify({}) });
          await refresh(latestRound.round.sessionId);
          notify("ok", "Round closed and scoreboard updated.");
        }}
      >
        <Save size={18} /> Close whole round
      </button>
    </section>
  );
}

function FocalReview({ latestRound, notify, refresh }: { latestRound?: RoundView; notify(kind: Toast["kind"], text: string): void; refresh(sessionId?: string): Promise<void> }) {
  const [selected, setSelected] = useState<string[]>([]);
  if (!latestRound?.focal) return null;
  const focalRound = latestRound;
  const focal = latestRound.focal;
  async function merge(prompt: "song" | "place") {
    const label = prompt === "song" ? window.prompt("Merged official song title") : window.prompt("Merged place name");
    if (!label || selected.length < 2) return;
    await api(`/api/rounds/${focalRound.round.id}/focal/merge`, {
      method: "POST",
      body: JSON.stringify({ prompt, sourceKeys: selected, label }),
    });
    setSelected([]);
    await refresh(focalRound.round.sessionId);
    notify("ok", "Groups merged without changing originals.");
  }
  return (
    <section className="panel">
      <h2>Focal review</h2>
      {(["song", "place"] as const).map((prompt) => (
        <div className="focalColumn" key={prompt}>
          <div className="sectionHeader">
            <h3>{prompt === "song" ? "Song title" : "Place in this city"}</h3>
            <button type="button" onClick={() => merge(prompt)}>Merge selected</button>
          </div>
          {focal.groups[prompt].map((group) => (
            <label className="focalGroup" key={group.key}>
              <input type="checkbox" checked={selected.includes(group.key)} onChange={(event) => {
                setSelected((items) => event.target.checked ? [...items, group.key] : items.filter((item) => item !== group.key));
              }} />
              <span><strong>{group.label}</strong> ({group.count})</span>
              <small>{group.originals.map((item) => `${item.nickname}: ${item.text}`).join("; ")}</small>
            </label>
          ))}
        </div>
      ))}
    </section>
  );
}

function StudentPanel({ me, games, activeSession, refresh, notify }: { me: PrivateUser; games: GameDefinition[]; activeSession: SessionPayload | null; refresh(sessionId?: string): Promise<void>; notify(kind: Toast["kind"], text: string): void }) {
  const [profile, setProfile] = useState<{ history: Array<{ session: ClassSession; total: number }>; leaderboard: ScoreRow[] } | null>(null);
  const openRound = activeSession?.rounds.find((view) => view.round.status === "open");
  const game = games.find((item) => item.id === openRound?.round.gameId);

  useEffect(() => {
    api<{ history: Array<{ session: ClassSession; total: number }>; leaderboard: ScoreRow[] }>("/api/profile")
      .then(setProfile)
      .catch(() => undefined);
  }, [activeSession?.session.id]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!openRound) return;
    const form = new FormData(event.currentTarget);
    const body: Record<string, unknown> = Object.fromEntries(form.entries());
    const offer = form.get("offer");
    if (offer !== null) body.offer = Number(offer);
    await api(`/api/rounds/${openRound.round.id}/submit`, { method: "POST", body: JSON.stringify(body) });
    await refresh(openRound.round.sessionId);
    notify("ok", "Choice submitted.");
  }

  return (
    <div className="stack">
      <section className="panel identityRow">
        <div>
          <p className="eyebrow">Student</p>
          <h2>{me.nickname}</h2>
        </div>
        <span className="badge">all time {profile?.leaderboard.find((row) => row.userId === me.id)?.allTimeTotal ?? 0}</span>
      </section>

      {!activeSession ? (
        <StatusPanel icon={<Users />} title="No session open" text="Use the class join code from your teacher to sign in again." />
      ) : (
        <>
          <section className="panel">
            <p className="eyebrow">{activeSession.session.name}</p>
            <h2>{openRound ? game?.title : "Lobby"}</h2>
            <p className="muted">{openRound ? game?.explanation : "Waiting for the teacher to start the next round."}</p>
          </section>
          {openRound && game ? <PlayForm game={game} round={openRound} me={me} onSubmit={submit} /> : null}
          <Scoreboard title="Class scoreboard" rows={activeSession.scoreboard} />
          {profile ? <Scoreboard title="Global ranking" rows={profile.leaderboard} /> : null}
        </>
      )}
    </div>
  );
}

function PlayForm({ game, round, me, onSubmit }: { game: GameDefinition; round: RoundView; me: PrivateUser; onSubmit(event: React.FormEvent<HTMLFormElement>): void }) {
  const match = round.matches.find((item) => item.role);
  const ownChoice = match?.choices[me.id];
  const canSubmit = !match || match.status === "pending";
  const nextCentipede = match ? nextCentipedeLabel(match) : "";

  return (
    <section className="panel">
      <div className="sectionHeader">
        <h2>Play</h2>
        {match?.opponentNickname ? <span className="badge">vs {match.opponentNickname}</span> : game.blind ? <span className="badge">blind opponent</span> : null}
      </div>
      {game.matrix ? <PayoffMatrix game={game} /> : game.tree ? <GameTree game={game} /> : null}
      <form className="formGrid" onSubmit={onSubmit}>
        {match ? <input type="hidden" name="matchId" value={match.id} /> : null}
        {game.decisionKind === "focal" ? (
          <>
            <Input name="song" label="Official song title" required />
            <Input name="place" label="Place in this city" required />
          </>
        ) : game.decisionKind === "ultimatum" && match?.role === "proposer" ? (
          <label className="field"><span>Offer to responder</span><input name="offer" type="number" min="0" max="10" defaultValue={ownChoice?.offer ?? 5} /></label>
        ) : game.decisionKind === "ultimatum" ? (
          <label className="field"><span>Response</span><select name="response"><option value="accept">Accept</option><option value="reject">Reject</option></select></label>
        ) : game.decisionKind === "centipede" ? (
          <label className="field"><span>{nextCentipede || "Waiting"}</span><select name="action"><option value="pass">Pass</option><option value="take">Take</option></select></label>
        ) : (
          <label className="field"><span>Choice</span><select name="choice">{playerChoices(game, round).map((choice) => <option key={choice} value={choice}>{choice}</option>)}</select></label>
        )}
        <button className="primary" type="submit" disabled={!canSubmit}><Save size={18} /> Submit</button>
      </form>
      {match && match.status !== "pending" ? <Result match={match} me={me} /> : <p className="muted">You can change your choice until the match locks.</p>}
    </section>
  );
}

function PayoffMatrix({ game }: { game: GameDefinition }) {
  const choices = game.choices ?? [];
  const payoffByCell = new Map(game.matrix?.map((cell) => [`${cell.row}::${cell.col}`, cell.payoffs]) ?? []);
  const gridStyle = { "--matrix-cols": choices.length } as React.CSSProperties;
  return (
    <div className="matrix" role="table" aria-label={`${game.title} payoff matrix`}>
      <div className="matrixRow matrixHeader" role="row" style={gridStyle}>
        <span>Choice</span>
        {choices.map((choice) => <span key={choice}>{choice}</span>)}
      </div>
      {choices.map((row) => (
        <div className="matrixRow" role="row" key={row} style={gridStyle}>
          <strong>{row}</strong>
          {choices.map((col) => {
            const payoffs = payoffByCell.get(`${row}::${col}`);
            return <span key={col}>{payoffs ? `${payoffs[0]} / ${payoffs[1]}` : "-"}</span>;
          })}
        </div>
      ))}
    </div>
  );
}

function playerChoices(game: GameDefinition, round: RoundView): string[] {
  if (game.choices) return game.choices;
  return round.round.options ?? game.options ?? [];
}

function GameTree({ game }: { game: GameDefinition }) {
  return <ol className="tree" aria-label={`${game.title} game tree`}>{game.tree?.map((step) => <li key={step}>{step}</li>)}</ol>;
}

function Result({ match, me }: { match: MatchView; me: PrivateUser }) {
  return (
    <div className="result" role="status" aria-live="polite">
      <strong>Result locked</strong>
      <span>Your score: {match.scores?.[me.id] ?? 0}</span>
      <small>{match.resultNote}</small>
    </div>
  );
}

function nextCentipedeLabel(match: MatchView): string {
  const actions = Object.values(match.choices).filter((choice) => choice.node).length;
  return `Node ${actions + 1}`;
}

function Participants({ participants }: { participants: SessionPayload["participants"] }) {
  return (
    <section className="panel">
      <h2>Students</h2>
      <div className="table">
        {participants.map((item) => (
          <div className="tableRow" key={item.userId}>
            <strong>{item.nickname}</strong>
            <span>{item.realName}</span>
            <span>{item.sex}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

function AdminPanel({ sessions, refresh, notify }: { sessions: ClassSession[]; refresh(sessionId?: string): Promise<void>; notify(kind: Toast["kind"], text: string): void }) {
  const [archive, setArchive] = useState<AdminArchiveRound[]>([]);

  useEffect(() => {
    api<{ rounds: AdminArchiveRound[] }>("/api/admin/archive")
      .then((payload) => setArchive(payload.rounds))
      .catch(() => undefined);
  }, [sessions.length]);

  return (
    <>
      <section className="panel">
        <div className="sectionHeader">
          <h2>Played games archive</h2>
          <div className="toolbar">
            <a className="iconLink" title="Download rounds CSV" href="/api/admin/archive/rounds.csv"><Download size={18} /> Rounds</a>
            <a className="iconLink" title="Download choices CSV" href="/api/admin/archive/choices.csv"><Download size={18} /> Choices</a>
          </div>
        </div>
        <div className="table archiveTable">
          {archive.slice(0, 12).map((round) => (
            <div className="tableRow archiveRow" key={round.roundId}>
              <strong>{round.gameTitle}</strong>
              <span>{round.sessionName}</span>
              <span>{round.teacherNickname}</span>
              <span>{round.status}</span>
              <span>{round.choiceCount} choices</span>
              <small>{new Date(round.closedAt ?? round.createdAt).toLocaleString()}</small>
            </div>
          ))}
          {archive.length === 0 ? <p className="muted">No played games yet.</p> : null}
        </div>
      </section>

      <section className="panel">
        <h2>Deleted sessions</h2>
        {sessions.filter((session) => session.deletedAt).map((session) => (
          <div className="matchRow" key={session.id}>
            <span>{session.name}</span>
            <button type="button" onClick={async () => {
              await api(`/api/admin/sessions/${session.id}/exclude`, { method: "POST", body: JSON.stringify({ excluded: !session.excludedFromRankings }) });
              await refresh(session.id);
              notify("ok", "Ranking exclusion updated.");
            }}>{session.excludedFromRankings ? "Include scores" : "Exclude scores"}</button>
          </div>
        ))}
      </section>
    </>
  );
}

function Scoreboard({ title, rows }: { title: string; rows: ScoreRow[] }) {
  return (
    <section className="panel">
      <div className="sectionHeader"><h2>{title}</h2><Trophy size={20} /></div>
      <div className="table">
        {rows.map((row, index) => (
          <div className="tableRow" key={row.userId}>
            <strong>{index + 1}. {row.nickname}</strong>
            <span>{row.realName}</span>
            <span>{row.sessionTotal}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

function StatusPanel({ icon, title, text }: { icon: React.ReactNode; title: string; text: string }) {
  return <section className="panel statusPanel">{icon}<h2>{title}</h2><p>{text}</p></section>;
}

function Input(props: React.InputHTMLAttributes<HTMLInputElement> & { label: string; name: string }) {
  const { label, ...inputProps } = props;
  return <label className="field"><span>{label}</span><input {...inputProps} /></label>;
}
