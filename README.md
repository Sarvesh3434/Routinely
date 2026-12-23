# Routinely

**Routinely** is an offline-first personal habit, routine, activity, and long-term resolution tracker for Android and iOS, inspired by GitHub's contribution heatmap.

## Features

- **100% Offline-First Core**: Create activities, record partial or full progress, browse history, compute streaks, and view weekly/monthly/yearly heatmaps without internet using local SQLite (`expo-sqlite`).
- **GitHub-Style Heatmaps**:
  - **Home**: Current-week Monday–Sunday heatmap with day selection, previous-week navigation, current-day highlight, and live streak counter.
  - **Analytics**: 12-month GitHub contribution calendar + monthly calendar heatmap, activity-specific filtering, SVG progress trend charts, category breakdowns, and individual activity stats.
- **Flexible Tracking & Scheduling**: Daily, weekly, monthly, and yearly period targets across Checkbox, Quantity, Duration, Numeric, and Count methods with partial completion and `activity_target_history` preservation.
- **Calendar & Audit Trail**: Daily, Weekly, and Monthly views with historical inspection/editing and immutable `activity_log_revisions`.
- **Resolutions & Goals**: Long-term goals linked to multiple habits with milestone and linked-activity progress tracking.
- **Multi-User Auth & Cloud Sync**: Express + Prisma + PostgreSQL backend with JWT rotation, `expo-secure-store` tokens, local-only onboarding, NetInfo auto-sync, idempotent outbox retries, tombstones, and conflict resolution.
- **Offline Reminders & Export**: Local `expo-notifications` scheduling (daily, custom weekdays, activity-specific), Light/Dark/System themes, and JSON/CSV export.

## Structure

- `apps/mobile` (`@routinely/mobile`): React Native + Expo SDK 58 + Expo Router
- `apps/server` (`@routinely/server`): Node.js + Express + TypeScript REST & Sync API
- `packages/shared` (`@routinely/shared`): Shared domain types, Zod schemas, heatmap/streak/analytics engine
- `prisma/schema.prisma`: PostgreSQL cloud database schema
- `docs/`: [Architecture](docs/ARCHITECTURE.md) and [Deployment](docs/DEPLOYMENT.md)

## Quick Start

```bash
npm install
npm run prisma:generate
npm run typecheck
npm test
npm run mobile:tunnel   # or: npm run mobile
```
