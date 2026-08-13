# Games GT

Games GT is a mobile-first classroom web app for running game theory experiments from student phones. A teacher creates one live class session, students join with a code, and results are kept for later review.

## What is included

- Student accounts with globally unique nicknames, real names visible only to teachers and the super admin, and boy/girl category selection.
- Teacher-created class sessions with join codes, automatic random matching, scoreboards, CSV export, and archived session history.
- Known and blind pair games, class-wide coordination, and focal-point questions with teacher-side merge groups that preserve original submitted answers.
- Preset payoffs capped at 10 points per game, with losses capped at -10 where the game allows negative scores.
- Realtime updates through Socket.IO when students join, submit, finish a match, or when the teacher closes a round.

## Games

- Prisoner's Dilemma: known pair and blind pair
- Battle of the Sexes: random pairs, same-sex pairs, and boy-vs-girl pairs
- Ultimatum: known pair and blind pair
- Centipede
- Chicken
- Matching Pennies
- Stag Hunt
- Coordination Game
- Focal Points: official song title and place in this city

## Local Development

Install dependencies:

```powershell
pnpm install
```

Run the API server and web client in two terminals:

```powershell
$env:APP_ORIGIN = "http://localhost:5173"
pnpm dev
```

```powershell
pnpm web
```

Open `http://localhost:5173` on the teacher machine. Phones on the same network should use the machine's LAN address with the Vite port.

## Production Smoke Run

```powershell
pnpm build
$env:DATA_FILE = ".\data\gamesgt.json"
pnpm start
```

The built app is served from `http://localhost:4174`. Set `SUPER_ADMIN_NICKNAME` and `SUPER_ADMIN_PASSWORD` before first production start. In development only, the default seed account is `superadmin` / `ChangeThisPassword1!`.

For online deployment with PostgreSQL, see [docs/deployment.md](docs/deployment.md).

## Verification

```powershell
pnpm db:validate
pnpm typecheck
pnpm test
pnpm build
pnpm test:e2e
```

`db:migrate` expects a PostgreSQL `DATABASE_URL`. Local development can run self-contained on the JSON data file; production uses PostgreSQL through Prisma.
