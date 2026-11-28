# e2e-runner: Playwright with its browsers, the journeys, and the runner loop.
FROM mcr.microsoft.com/playwright:v1.65.1-noble
WORKDIR /e2e
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY playwright.config.ts runner.mjs cleanup.mjs ./
COPY specs ./specs
CMD ["node", "runner.mjs"]
