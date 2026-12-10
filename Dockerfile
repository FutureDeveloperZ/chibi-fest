FROM node:22-bookworm-slim AS build
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY index.html vite.config.js ./
COPY client ./client
COPY gamemodes ./gamemodes
COPY shared ./shared
COPY server ./server
COPY public ./public
RUN pnpm build && pnpm prune --prod

FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3101 MODEL_DIR=/assets/nkas-chibi
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/package.json ./
COPY --from=build /app/dist ./dist
COPY server ./server
COPY --from=build /app/shared ./shared
COPY data ./data
COPY assets/nkas-chibi /assets/nkas-chibi
USER node
EXPOSE 3101
CMD ["node", "server/index.mjs"]
