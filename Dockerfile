# FinishOps production image (P0-4)
# Node 22 (README prerequisite) · next build + next start (config untouched)
FROM node:22-alpine AS deps
RUN apk add --no-cache libc6-compat
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:22-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
ENV NODE_ENV=production
# Routes are loaded during build for "page data"; session.ts module
# validates SESSION_SECRET fail-closed at import. .env is deliberately
# not included in the image (.dockerignore) → a build-time placeholder is supplied.
# This VALUE is not a secret; the real runtime secret comes from compose env_file
# and overrides the image ENV.
ENV SESSION_SECRET=build-time-only-placeholder-000000000000
RUN npm run build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
# node_modules is kept including dev deps (for the drizzle-kit push deploy job)
COPY --from=builder /app ./
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/health >/dev/null 2>&1 || exit 1
CMD ["npx", "next", "start"]
