# Routinely

**Routinely** is an offline-first personal habit, routine, activity, and long-term resolution tracker for **Android and Web**, inspired by GitHub's contribution heatmap.

## Features

- **100% Offline-First Core**: Create activities, record partial or full progress, browse history, compute streaks, and view weekly/monthly/yearly heatmaps without internet using local SQLite (`expo-sqlite`).
- **GitHub-Style Heatmaps**:
  - **Home**: Current-week Monday–Sunday heatmap with day selection, previous-week navigation, current-day highlight, `X/Y tasks completed` summary, collapsible `Completed (N)` section, quick natural-language log bar, and focus/Pomodoro timer.
  - **Analytics**: 12-month GitHub contribution calendar + monthly calendar heatmap, activity-specific filtering, SVG progress trend charts, category breakdowns, Weekly Habit Coach, Milestones & Badges, and Roadmap Milestones Cleared stats.
- **Cascading Goal Tree / Roadmaps (Editable Everywhere)**:
  - Break long-term **Resolutions** (e.g., *Learn Java*) into collapsible **Monthly Phases** (*Foundations*) and **Weekly Targets** (*Variables — 5 hrs*).
  - **Target-weighted live rollup (Option A)**: Logging 1 hour on a linked daily habit automatically fills the active week (with optional manual reassignment in the log modal), rolling up live into Month and Long-Term Goal bars.
  - **Full editing everywhere**: Rename, reorder up/down, move weeks across months, switch `numeric` vs `checkbox` mode, attach dates/notes/resource URLs, carry leftover hours to next week, apply starter templates, or bulk-paste multi-line roadmaps.
  - **Pace tracking & Calendar deadlines**: Shows `Ahead of pace`, `On track`, `Slightly behind`, or `Overdue` badges and surfaces due roadmap steps inside Calendar.
  - **Home Focus Pill**: Linked daily habit cards show the currently active roadmap step (`Focus: Objects (2/5 hrs)`).
- **Advance Rest Days & Cheat Days**: Schedule rest days (`R` blue badge) or cheat days (`C` amber badge) in advance across heatmaps and Calendar while protecting streaks.
- **10 Curated Color Palettes + Custom Hex Picker**: Full Light/Dark/System mode support plus custom `#RRGGBB` accent theming synced to PostgreSQL.
- **Multi-User Auth & Full Cloud Sync**: Express + Prisma + PostgreSQL backend with email/password & Google OAuth, JWT rotation, `expo-secure-store` tokens, 12:00 AM auto-rollover snapshot, idempotent outbox sync covering activities, logs, revisions, categories, settings (including custom accent hex), resolutions, **roadmap phases & steps**, **scheduled rest/cheat days**, and reminders, plus conflict resolution.
- **Offline Reminders & Export**: Local `expo-notifications` scheduling and JSON/CSV export.

## Structure

- `apps/mobile` (`@routinely/mobile`): React Native + Expo SDK 58 + Expo Router (Android & Web)
- `apps/server` (`@routinely/server`): Node.js + Express + TypeScript REST & Sync API
- `packages/shared` (`@routinely/shared`): Shared domain types, Zod schemas, heatmap/streak/analytics/roadmap rollup engine
- `prisma/schema.prisma`: PostgreSQL cloud database schema (with migrations `0001`–`0003`)
- `Dockerfile` & `docker-compose.yml`: One-command PostgreSQL + API server stack
- `docs/`: [Architecture](docs/ARCHITECTURE.md) and [Deployment](docs/DEPLOYMENT.md)

## Quick Start

### Local Development
```bash
npm install
npm run prisma:generate
npm run prisma:migrate
npm run typecheck
npm test

# Terminal 1: API server
npm run server

# Terminal 2: Mobile / Web
npm run mobile:tunnel   # or: npm run mobile
```

### Docker (PostgreSQL + API)
```bash
docker compose up --build
```
The API starts on `http://localhost:4000/api/v1/health` and automatically applies Prisma migrations.
