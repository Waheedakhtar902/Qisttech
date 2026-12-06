# Setting up QistTech on a new computer

These steps work for a person or a coding agent. Run every command from the repository root unless a step says otherwise.

> **For agents:** never print connection strings, passwords, JWT secrets or `.env` / `.env.local` contents in chat or logs. Check that a value is *set* (e.g. `grep -c "^DATABASE_URL=." .env.local`), never what it is.

## 1. Install the tools (once per computer)

| Tool | Version | Check |
|---|---|---|
| Node.js | 24 LTS (https://nodejs.org) | `node -v` → `v24.x` |
| Git | any recent | `git --version` |
| pnpm | 12 | `pnpm -v` → `12.x` |
| Neon CLI | latest | `neon --version` |

```bash
npm install -g pnpm@12
npm install -g neon@latest
```

Do **not** use `corepack enable pnpm`: the Corepack bundled with Node 24 cannot run pnpm 12. If `pnpm` isn't found after installing, open a new terminal.

## 2. Get the code and install packages

```bash
git clone https://github.com/Waheedakhtar902/Qisttech.git
cd Qisttech
pnpm install
```

`pnpm install` also runs `prisma generate` (the database client in `backend/src/generated/`, which is git-ignored).

## 3. Backend settings: `backend/.env`

Create it from the example with freshly generated JWT secrets. This writes the secrets into the file without printing them:

```bash
node -e "
const fs=require('fs'),c=require('crypto');
if (fs.existsSync('backend/.env')) { console.log('backend/.env already exists, left unchanged'); process.exit(0); }
let s=fs.readFileSync('backend/.env.example','utf8');
s=s.replace(/^JWT_SECRET=$/m,'JWT_SECRET='+c.randomBytes(48).toString('base64url'))
   .replace(/^JWT_REFRESH_SECRET=$/m,'JWT_REFRESH_SECRET='+c.randomBytes(48).toString('base64url'));
fs.writeFileSync('backend/.env',s); console.log('created backend/.env');"
```

Everything else in `backend/.env` can stay empty for development (see "Development stand-ins" in `CLAUDE.md`): OTP codes and emails print to the API terminal, sessions live in memory, uploads are saved in `backend/.uploads/`.

Each computer gets its own JWT secrets. That's fine: you just sign in again.

## 4. Connect the database with the Neon CLI

The data (accounts, products, orders) lives in Neon project **`crimson-math-83249549`** (org **`org-dark-star-24736492`**, branch `production`, region `aws-ap-southeast-1`).

### 4a. Sign in to Neon

```bash
neon login
```

This prints an **Auth URL** and waits up to 10 minutes. Open the URL in a browser on the same computer and approve. An agent should run it in the background and give the URL to the user.

Check:

```bash
neon me
```

### 4b. Link the project and pull the connection strings

```bash
neon init -y --agent claude-code --org-id org-dark-star-24736492 --project-id crimson-math-83249549
```

This:
- links the repo to the project (writes `.neon`, git-ignored),
- keeps the existing `neon.ts` config,
- writes **`.env.local`** in the repository root with `DATABASE_URL` (pooled: used by the API) and `DATABASE_URL_UNPOOLED` (direct: used by Prisma migrations),
- installs the Neon plugin for Claude Code (restart the agent afterwards to load it).

`neon init` calls `pnpm` itself, so `pnpm` must be on the PATH (step 1).

To refresh the variables later (for example after rotating the database password):

```bash
neon env pull
```

### 4c. Check the connection (without printing secrets)

```bash
grep -c "^DATABASE_URL=." .env.local            # → 1
grep -c "^DATABASE_URL_UNPOOLED=." .env.local   # → 1
pnpm --filter backend prisma migrate status     # → "Database schema is up to date!"
```

The Neon database already has every migration applied. Run `pnpm --filter backend prisma migrate deploy` only if `migrate status` lists pending migrations (for example after pulling new code that adds one).

**Never** run `prisma migrate reset` or `prisma migrate dev` against this database: `production` is the live branch.

## 5. Start everything

```bash
pnpm dev
```

| App | URL |
|---|---|
| Website (customers) | http://localhost:3000 |
| Portal (admin + partner) | http://localhost:3001 |
| API | http://localhost:4000/v1/health → `{"ok":true,...}` |

The backend reads `backend/.env` and then the repo-root `.env.local`; the root file wins for the database variables.

## 6. Sign in

Use the sample accounts in **`docs/test-accounts.xlsx`** (admin, demo partner, sample student). They live in Neon, so they work on every computer.

OTP codes for new sign-ups aren't really sent in development. They appear in the `pnpm dev` terminal, in lines like `[sms → +92…] Your QistTech verification code is 123456`.

## 7. Demo product photos

Product photos are files, not database rows. Without Cloudinary keys they're stored in `backend/.uploads/` on the computer that uploaded them (git-ignored), so on a new computer the 9 demo products show **broken images**. Fix with one of:

1. **Copy the folder**: copy `backend/.uploads/` from the old computer to the same path on the new one.
2. **Use Cloudinary** (shared across computers): set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` in `backend/.env`. New uploads are stored online; re-upload the demo photos from the partner portal.
3. **Re-list**: delete the demo products in the partner portal and add them again.

## 8. Verify the setup

```bash
pnpm test        # Vitest: shared + backend (backend tests use an in-memory Postgres, never Neon)
pnpm typecheck
pnpm lint
```

All should pass with no errors.

## Optional: work without touching the live database

```bash
pnpm --filter backend db:local     # throwaway Postgres on 127.0.0.1:55432 with all migrations; leave running
```

In a second terminal, start the API against it (the process environment beats `.env` files):

```bash
# bash / Git Bash
DATABASE_URL="postgresql://postgres@127.0.0.1:55432/postgres?sslmode=disable" pnpm --filter backend dev
```

```powershell
# PowerShell
$env:DATABASE_URL="postgresql://postgres@127.0.0.1:55432/postgres?sslmode=disable"; pnpm --filter backend dev
```

Create accounts there with `pnpm --filter backend user:create -- --role admin --name "…" --email … --phone 03…`. Data is wiped when `db:local` stops (add `-- --dir .local-db` to keep it).

## Troubleshooting

| Problem | Fix |
|---|---|
| `pnpm: command not found` | Open a new terminal after `npm install -g pnpm@12`, or use `npx -y pnpm@12.26.0 <command>`. |
| `neon init` fails with "'pnpm' is not recognized" | `pnpm` isn't on the PATH. Fix that, then run `neon init` again. |
| `Invalid environment variables: JWT_SECRET is required` | Step 3 was skipped. |
| API can't reach the database / `DATABASE_URL is not set` | `.env.local` must be in the **repository root**, not `backend/`. Run `neon env pull`. |
| Port 3000 / 3001 / 4000 already in use | Stop the other process, or close the old `pnpm dev`. |
| Product images broken | See step 7. |
| Console warning about `bis_skin_checked` | A browser extension; harmless. Use a private window to avoid it. |

More project context (architecture, rules, routes, conventions) is in `CLAUDE.md` at the repository root.
