# Routinely Deployment & Verification Guide

## 1. Prerequisites

- Node.js 20+ (verified on v24.19.0)
- PostgreSQL 15+ (for cloud backend)
- Expo Go or EAS CLI (`npx eas-cli`) for mobile device testing & store builds

## 2. Environment Setup

Copy `.env.example` to `.env` at the repository root and configure:

- `DATABASE_URL`: PostgreSQL connection string
- `JWT_ACCESS_SECRET` & `JWT_REFRESH_SECRET`: Strong random secrets (required in `NODE_ENV=production`)
- `EXPO_PUBLIC_API_URL`: Public HTTPS URL of your deployed Express API

## 3. Backend Build & Database Migration

```bash
npm install
npm run prisma:generate
npx prisma migrate deploy --schema=prisma/schema.prisma
npm run server:build
npm run start --workspace=@routinely/server
```

## 4. Verification Suite

```bash
npm run typecheck
npm test
```

## 5. Mobile Production Builds (Android & iOS)

Configured in `apps/mobile/eas.json` (`development`, `preview`, `production`):

```bash
cd apps/mobile
npx eas-cli build --platform android --profile production
npx eas-cli build --platform ios --profile production
```

For local Expo Go testing when Windows firewall/LAN blocks direct connections:

```bash
npm run mobile:tunnel
```
