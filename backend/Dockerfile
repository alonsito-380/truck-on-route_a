# syntax=docker/dockerfile:1
# Backend image (deployment.md §2). Build from backend/: docker build -t backend .

FROM node:24-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
# Production dependencies only; bcrypt and sharp ship prebuilt binaries for glibc.
RUN npm ci --omit=dev && npm cache clean --force

FROM node:24-slim
ENV NODE_ENV=production
WORKDIR /app
COPY --from=deps --chown=node:node /app/node_modules ./node_modules
COPY --chown=node:node package.json ./
COPY --chown=node:node src ./src
COPY --chown=node:node scripts ./scripts
COPY --chown=node:node db/migrations ./db/migrations
COPY --chown=node:node db/seeds ./db/seeds

# Writable folder for STORAGE_DRIVER=disk (photos); a Railway volume can be mounted here.
RUN mkdir -p /app/uploads && chown node:node /app/uploads

# The official image already has the unprivileged "node" user.
USER node
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/healthz').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

# Every start applies pending migrations, then starts the server in the same process (node stays
# PID 1 and receives SIGTERM). Railway runs this CMD (it did not take railway.json's
# startCommand), so the migrations no longer need `railway ssh`.
CMD ["node", "scripts/start-prod.js"]
