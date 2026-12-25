# syntax=docker/dockerfile:1.7
# Civic Voices — production image (Next.js standalone output).

FROM node:24-bookworm-slim AS base
ENV NEXT_TELEMETRY_DISABLED=1
WORKDIR /app

# ---- dependencies -----------------------------------------------------------
FROM base AS deps
COPY package.json package-lock.json ./
# Override for restricted networks (e.g. --build-arg NPM_REGISTRY=https://<internal-proxy>/npm/).
ARG NPM_REGISTRY=https://registry.npmjs.org/
RUN npm ci --no-audit --no-fund --registry=$NPM_REGISTRY

# ---- build ------------------------------------------------------------------
FROM base AS build
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Public URLs are inlined into the bundles at build time. The short one is only shown to people who type it.
ARG NEXT_PUBLIC_SITE_URL=http://localhost:3000
ARG NEXT_PUBLIC_SHORT_SITE_URL=
ENV NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL \
    NEXT_PUBLIC_SHORT_SITE_URL=$NEXT_PUBLIC_SHORT_SITE_URL
RUN npm run build && node scripts/build-scripts.mjs

# ---- runtime ----------------------------------------------------------------
FROM base AS runner
ENV NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0
RUN groupadd --system --gid 1001 nodejs && useradd --system --uid 1001 --gid nodejs nextjs

COPY --from=build --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=build --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=build --chown=nextjs:nodejs /app/public ./public
COPY --from=build --chown=nextjs:nodejs /app/drizzle ./drizzle
COPY --from=build --chown=nextjs:nodejs /app/content ./content
COPY --from=build --chown=nextjs:nodejs /app/dist-scripts ./dist-scripts
COPY --from=build --chown=nextjs:nodejs /app/scripts/start.mjs ./dist-scripts/start.mjs

# The commit this image was built from (attached to member feedback so bugs can be traced to a release).
ARG APP_VERSION=dev
ENV APP_VERSION=$APP_VERSION

USER nextjs
EXPOSE 3000
CMD ["node", "dist-scripts/start.mjs"]
