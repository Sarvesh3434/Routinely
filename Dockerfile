FROM node:22-alpine AS base
WORKDIR /app

# Install workspace manifests for deterministic caching
COPY package.json package-lock.json ./
COPY packages/shared/package.json ./packages/shared/
COPY apps/server/package.json ./apps/server/
COPY apps/mobile/package.json ./apps/mobile/
COPY prisma ./prisma

RUN npm ci --workspace=@routinely/shared --workspace=@routinely/server --include-workspace-root

COPY packages/shared ./packages/shared
COPY apps/server ./apps/server

RUN npx prisma generate --schema=prisma/schema.prisma
RUN npm run build --workspace=@routinely/shared
RUN npm run build --workspace=@routinely/server

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

COPY --from=base /app/package.json /app/package-lock.json ./
COPY --from=base /app/node_modules ./node_modules
COPY --from=base /app/packages/shared ./packages/shared
COPY --from=base /app/apps/server/package.json ./apps/server/package.json
COPY --from=base /app/apps/server/dist ./apps/server/dist
COPY --from=base /app/prisma ./prisma

EXPOSE 4000

CMD ["sh", "-c", "npx prisma migrate deploy --schema=prisma/schema.prisma && node apps/server/dist/index.js"]
