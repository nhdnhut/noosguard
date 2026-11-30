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
# Server SDK tarball, served at /sdk/noosguard-node-<version>.tgz for `npm i <url>`.
RUN cd sdk/node && npm run build && npm test && mkdir -p /app/sdk-out && npm pack --pack-destination /app/sdk-out
# WooCommerce plugin, served at /sdk/noosguard-woocommerce-<version>.zip (install via Plugins → Add New → Upload).
RUN apt-get update && apt-get install -y --no-install-recommends zip && rm -rf /var/lib/apt/lists/* \
 && cd integrations/woocommerce && zip -qrX /app/sdk-out/noosguard-woocommerce-1.0.0.zip noosguard-woocommerce

FROM node:22-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production NG_SERVE_SPA=true PORT=8787 NG_STATIC_DIR=./dist
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund
COPY --from=build /app/dist ./dist
COPY server ./server
COPY --from=build /app/sdk-out/ ./server/sdk/
COPY src/modules/ai/windowModel.ts ./src/modules/ai/windowModel.ts
# The integration guides are shared with the dashboard assistant (server side).
COPY src/console/guides.ts ./src/console/guides.ts
EXPOSE 8787
HEALTHCHECK --interval=10s --timeout=3s --retries=12 CMD node -e "fetch('http://127.0.0.1:8787/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
# Node is PID 1 directly (no npx wrapper) so docker stop's SIGTERM reaches the
# graceful-shutdown handler in server/index.ts.
STOPSIGNAL SIGTERM
CMD ["node", "--import", "tsx", "server/index.ts"]
