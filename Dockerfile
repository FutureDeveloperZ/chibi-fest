FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json index.html vite.config.mjs ./
COPY apps ./apps
COPY assets ./assets
COPY packages ./packages
COPY public ./public
COPY tests ./tests
COPY tools ./tools
ARG BUILD_COMMIT
ARG SOURCE_COMMIT
ARG GITHUB_SHA
ARG RENDER_GIT_COMMIT
ARG RAILWAY_GIT_COMMIT_SHA
RUN npm run build

FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3101 STATIC_DIR=/app/dist
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/apps/server ./apps/server
COPY --from=build /app/assets ./assets
COPY --from=build /app/packages ./packages
USER node
EXPOSE 3101
CMD ["node", "--import", "tsx", "apps/server/index.ts"]
