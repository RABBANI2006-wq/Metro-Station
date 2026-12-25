FROM node:22-alpine AS web
WORKDIR /app
COPY package.json ./
COPY shared shared
COPY client client
RUN npm ci --prefix client && npm run build --prefix client

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package.json ./
COPY shared shared
COPY server server
RUN npm ci --omit=dev --prefix server
COPY --from=web /app/client/dist client/dist
USER node
EXPOSE 5000
CMD ["node", "server/src/index.js"]
