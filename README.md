# MessMate

**MessMate is a mobile-first, Bangla- and English-friendly platform for managing shared mess life—from meals and bazaar expenses to member balances and monthly settlements.**

MessMate helps members and managers keep the day-to-day operations and finances of a shared household organized in one place. Members can track meals, plan meals in advance, record purchases and payments, and review their balances. Managers can administer members, review requests, and prepare clear period-based accounts.

## What it does

- **Mess and members:** Create and manage a mess, invite members, and use role-based manager and member workflows. Each mess has a single active manager at a time.
- **Meals:** Record daily meals, include guest meals, make advance meal declarations, and submit or review meal-off requests.
- **Bazaar and operations:** Record bazaar expenses, manage the shopping list and bazaar roster, and track inventory.
- **Accounts and settlements:** Keep track of shared bills, member payments, balances, and period-based settlements; export reports and close or reopen accounting periods.
- **Communication:** Publish notices, submit complaints, and deliver notifications such as member-specific payment reminders.
- **Accessible interface:** Use a responsive, mobile-first interface with Bangla and English labels.

## Technology

- [Next.js](https://nextjs.org/) 16 with the App Router and React 19
- [PostgreSQL](https://www.postgresql.org/) with the `pg` connection pool
- [Better Auth](https://www.better-auth.com/) for email-and-password authentication
- [Tailwind CSS](https://tailwindcss.com/) 4 for styling
- [Zod](https://zod.dev/) for schema validation

The application UI and versioned API routes live under `src/app`; shared UI components, database utilities, and server-side services are organized under `src/`. Database schema changes are managed through SQL migrations in `db/migrations`.

## Run locally

### Prerequisites

- Node.js 20.9 or newer
- npm
- A running PostgreSQL server and a database for MessMate

### Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create `.env.local` in the project root with your local settings. For example:

   ```dotenv
   DATABASE_URL=postgresql://postgres:password@localhost:5432/mess_manager
   BETTER_AUTH_SECRET=replace-with-a-long-random-secret
   BETTER_AUTH_URL=http://localhost:3000
   NEXT_PUBLIC_APP_URL=http://localhost:3000
   ```

   Create the `mess_manager` database first if you use the sample connection string. Replace the sample auth secret with a long, randomly generated value. For non-local deployments, set the auth URLs to the application's public base URL.

3. Apply database migrations:

   ```bash
   npm run db:migrate
   ```

4. Start the development server:

   ```bash
   npm run dev
   ```

Open [http://localhost:3000](http://localhost:3000).

### Environment variables

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string. Defaults to a local `mess_manager` database; configure it for your PostgreSQL instance. |
| `DATABASE_POOL_MAX` | Maximum PostgreSQL pool size; defaults to `5`. |
| `BETTER_AUTH_SECRET` | Secret used by Better Auth. Set a unique random value outside local development. |
| `BETTER_AUTH_URL` | Server-side Better Auth base URL; defaults to `http://localhost:3000`. |
| `NEXT_PUBLIC_APP_URL` | Browser auth client's base URL; defaults to `http://localhost:3000`. |

