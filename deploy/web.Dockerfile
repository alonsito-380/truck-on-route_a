# syntax=docker/dockerfile:1
# Caddy with the built admin panel and the privacy page (deployment.md §2 and §8).
# Build from the repository root: docker build -f deploy/web.Dockerfile -t web .

FROM node:24-slim AS build
WORKDIR /app
COPY admin-web/package.json admin-web/package-lock.json ./
RUN npm ci
COPY admin-web ./
# Same origin as the API in production (deployment.md §9); these values are public.
ENV VITE_API_URL=/api/v1 \
    VITE_SOCKET_URL=/
RUN npm run build

FROM caddy:2-alpine
COPY deploy/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/dist /srv/admin-web
COPY deploy/privacidad /srv/privacidad
