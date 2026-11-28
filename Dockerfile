# NoosGuard: console SPA + console API + merchant API (/v1) + browser SDKs.
FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
ARG VITE_APP_ENV=sandbox
ENV VITE_APP_ENV=$VITE_APP_ENV
ARG VITE_HOST_SITE=
ARG VITE_HOST_DASH=
ARG VITE_HOST_ID=
ARG VITE_HOST_ADMIN=
ARG VITE_DEMO_SHOP_URL=
ENV VITE_DEMO_SHOP_URL=$VITE_DEMO_SHOP_URL
ENV VITE_HOST_SITE=$VITE_HOST_SITE VITE_HOST_DASH=$VITE_HOST_DASH VITE_HOST_ID=$VITE_HOST_ID VITE_HOST_ADMIN=$VITE_HOST_ADMIN
RUN npx vite build

FROM node:22-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production NG_SERVE_SPA=true PORT=8787 NG_STATIC_DIR=./dist
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund
COPY --from=build /app/dist ./dist
COPY server ./server
COPY src/modules/ai/windowModel.ts ./src/modules/ai/windowModel.ts
EXPOSE 8787
HEALTHCHECK --interval=10s --timeout=3s --retries=12 CMD node -e "fetch('http://127.0.0.1:8787/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
# Node is PID 1 directly (no npx wrapper) so docker stop's SIGTERM reaches the
# graceful-shutdown handler in server/index.ts.
STOPSIGNAL SIGTERM
CMD ["node", "--import", "tsx", "server/index.ts"]
