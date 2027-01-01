FROM node:22.22.0-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY apps ./apps
COPY scripts ./scripts
COPY packages ./packages
RUN npm run build

FROM node:22.22.0-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000 QSHIELD_WEB_ROOT=dist/apps/web
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY --from=build /app/dist ./dist
COPY README.md STATUS.md ./
COPY docs ./docs
COPY contracts/qshield-account/src/lib.rs contracts/qshield-account/src/hybrid.rs ./contracts/qshield-account/src/
COPY deployments/testnet.json ./deployments/testnet.json
COPY reports/latest.json reports/mldsa44-to-87.json reports/mldsa87-to-65.json reports/hybrid-testnet.json reports/benchmark.json ./reports/
COPY reports/archive/2027-01-01-hackathon.json ./reports/archive/
USER node
EXPOSE 3000
CMD ["node","dist/server.mjs"]
