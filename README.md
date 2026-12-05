# Civic Voices

The web platform for **Civic Voices**, a student club (grades 6–11) at BASIS Independent Bellevue that helps
students build confidence in **writing, public speaking, and community engagement**.

- **Public site** — club story, schedule (Tuesdays 4:20–5:20 PM, Jan 5 – May 25, 2027), how to join, blog.
- **Members hub** (invite-only) — courses, practice quizzes, live quiz, speech studio, writing lab, forum, Q&A,
  meetings with RSVP & check-in, volunteering, yearbook, and games (farm, kitchen, arcade).
- **Safe by design** — no student emails or photos, no direct messages, moderated community, parent consent for
  under-13 members, private progress.

## Documentation

Start with **[docs/PROJECT_PLAN.md](docs/PROJECT_PLAN.md)** (status, milestones, runbook). Also:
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

Quality gates: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run e2e`.

## Tech

Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS v4 · shadcn/ui · Drizzle ORM · PostgreSQL ·
Better Auth · Vitest · Playwright · Azure Container Apps + Azure Database for PostgreSQL · GitHub Actions (OIDC).

## Credits

Emoji artwork: [Microsoft Fluent Emoji](https://github.com/microsoft/fluentui-emoji) (MIT License).
