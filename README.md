# Civic Voices

The web platform for **Civic Voices**, a student club (grades 6–11) at BASIS Independent Bellevue that helps
students build confidence in **writing, public speaking, and community engagement**.

- **Public site** — club story, schedule (Tuesdays 4:20–5:20 PM, Jan 5 – May 25, 2027), courses, events, news, blog, how to
  join, and a **[user guide](https://civicvoices.azurewebsites.net/guide)** that shows every role how to use the site, step by step.
- **Members hub** (invite-only) — classes with live sessions, assignments and grades; courses with certificates; practice
  and live quizzes; Speech Studio; Writing Lab; announcements; meetings and events with sign-up and check-in; forum, Q&A
  and a resource library; volunteering; search and calendar. A yearbook and games (farm, kitchen, arcade) are planned.
- **Console** for student leaders and the advisor — teaching, publishing, moderation, members, insights.
- **Safe by design** — no student emails or photos, no direct messages, moderated community, parent consent for
  under-13 members, private progress.

## Documentation

To use the site, open the [user guide](https://civicvoices.azurewebsites.net/guide) (no sign-in needed).

To work on it, start with **[docs/PROJECT_PLAN.md](docs/PROJECT_PLAN.md)** (status, milestones, runbook). Also:
[how the platform works](docs/USER_GUIDE.md) · [every action of every role](docs/ROLE_GUIDE.md) ·
[product design](docs/PRODUCT_DESIGN.md) · [architecture](docs/ARCHITECTURE.md) ·
[design system](docs/DESIGN.md) · [agent briefs](docs/AGENT_PROMPTS.md) · [content formats](content/README.md) ·
[rules for AI agents](AGENTS.md).

## Quick start

Prerequisites: Node.js 24+, Docker Desktop.

```bash
docker run -d --name civic-voices-pg -e POSTGRES_USER=civic -e POSTGRES_PASSWORD=<choose> \
  -e POSTGRES_DB=civic_dev -p 54329:5432 postgres:17-alpine
cp .env.example .env.local   # then fill in values
npm ci
npm run db:sync              # create tables in the dev database
npm run db:seed              # admin, demo users (dev), content
npm run dev                  # http://localhost:3000
```

Quality gates: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run e2e`. `npm run guide` carries out
every task of the user guide in a browser ([how](src/modules/guide/README.md)).

## Tech

Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS v4 · shadcn/ui · Drizzle ORM · PostgreSQL ·
Better Auth · Vitest · Playwright · Azure Container Apps + Azure Database for PostgreSQL · GitHub Actions (OIDC).

## Credits

Emoji artwork: [Microsoft Fluent Emoji](https://github.com/microsoft/fluentui-emoji) (MIT License).
