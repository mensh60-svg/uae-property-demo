# Manzil (working name): UAE property platform, module 1

Next.js 16, React 19, TypeScript and PostgreSQL 16. English and Arabic. All listings, prices, agencies and permits are invented demo data.

## Run it

With Docker:

    DEMO_PASSWORD=pick-a-long-one docker compose up --build

Without Docker (Node 22.18+ and PostgreSQL 16):

    npm ci
    cp .env.example .env        # then edit it
    set -a; . ./.env; set +a
    npm run db:migrate && npm run db:seed
    npm run build && npm start

Open http://localhost:3000. Demo accounts: `buyer@example.com`, `broker@example.com`, `admin@example.com`, all with your `DEMO_PASSWORD`.

## Property listings

Dashboard, Manage listings: add, edit, hide, mark as sold or show again, with several photos and a chosen main one. An administrator's listing goes live on saving. A broker's new listing, or a change to its permit or ownership details, is reviewed first. The WhatsApp button uses the number under Company.

    python3 tests/listings.py http://localhost:3300    # after tests/pilot.py, on the same server

## Real pilot

One marketer brings clients, one licensed brokerage closes. With `DEMO_MODE=false` on an empty database there are no demo listings or accounts.

1. On Render: New, Blueprint, choose this repository. `render.yaml` creates the site and a paid database, and asks for the administrator's email, name and password (12+ characters).
2. Sign in, open Company, and enter the brokerage's licence, WhatsApp number and current advertising permit. The registration page stays shut until these are filled in and shuts again when the permit expires.
3. Open an account for the broker.
4. Use `/ar/start?ref=NAME` as the advert link, with a new NAME for each advert.

`TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` are optional and send the broker an alert with no client details. Photos are kept on a small paid disk.

    python3 tests/pilot.py http://localhost:3300    # server on an empty database, with ADMIN_* set

## Test it

    npm test                    # maths and publication rules
    python3 tests/e2e.py        # full browser run; needs a seeded server and Playwright

## Where things are

| Path | What it holds |
|---|---|
| `lib/finance.ts` | Investment maths and Central Bank lending caps |
| `lib/rules.ts` | What blocks a listing from going live, per emirate |
| `lib/actions.ts` | Every write, with its permission check |
| `lib/listings.ts` | Search and filters |
| `lib/i18n.ts` | All text in both languages |
| `db/001_init.sql` | Schema, including the constraint that stops unproven "official" checks |
| `/api/v1/listings` | Read API using the same filters as the site |

Add `?ref=CODE` to any property link to credit an inquiry to a partner or campaign.

## Before real use

- Have a UAE lawyer confirm the rows in the `emirates` table, then set `legal_reviewed_on`.
- Start from an empty database, never the demo one, and set `DEMO_MODE=false`.
- Use HTTPS, private object storage with virus scanning for uploads, and automated database backups.
- Behind a proxy, make sure it overwrites `X-Forwarded-For`; rate limits rely on it.
- Map tiles come from OpenStreetMap's public server, which is for light use only. Move to a paid provider.

## Not built yet

Market data, tenancy and rent tracking, commissions, off-plan project pages, multi-agent teams, AI features, subscriptions, email or SMS, password reset and multi-factor sign-in.

## Two ways to try it from GitHub

- **Preview (GitHub Pages):** browsing, search, compare and the calculator. No accounts or inquiries, because Pages cannot run a server. It is the `gh-pages` branch, made by `scripts/export-static.mjs`.
- **Full version (Codespaces):** Code, Codespaces, Create codespace. It installs itself and opens on port 3000. The generated password is in `DEMO_LOGIN.txt`.
