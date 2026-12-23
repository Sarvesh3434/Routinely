# Routinely

**Routinely** is an offline-first personal habit, routine, activity, and long-term resolution tracker for Android and iOS, inspired by GitHub's contribution heatmap.

## Architecture

- `apps/mobile` (`@routinely/mobile`): React Native + Expo + Expo Router + `expo-sqlite` + `expo-secure-store` + Reanimated + Lucide icons.
- `packages/shared` (`@routinely/shared`): Shared TypeScript domain types, Zod schemas, heatmap level & streak calculation utilities.
- `apps/server` (`@routinely/server`, Phase 5): Node.js + Express + TypeScript + Prisma + PostgreSQL REST & sync API.

## Development Phases

- **Phase 1 (Foundation)**: Monorepo setup, Expo + Expo Router 5-tab navigation, light/dark/system theme tokens, local SQLite schema & migration runner, shared domain foundation.
- **Phase 2**: Offline activity management (CRUD, categories, tracking types, schedules).
- **Phase 3**: Home dashboard & weekly Monday-start contribution heatmap.
- **Phase 4**: Monthly & yearly heatmaps, charts, and streak analytics.
- **Phase 5**: Backend API, PostgreSQL/Prisma, and multi-user auth.
- **Phase 6**: Offline-to-online sync engine, outbox queue, conflict resolution.
- **Phase 7**: Resolutions, milestones, and calendar views with revision audit trail.
- **Phase 8**: Local notifications, settings, and export.
- **Phase 9**: End-to-end testing and production builds.

## Getting Started (Phase 1)

```bash
npm install
npm run typecheck
npm test
npm run mobile
```
