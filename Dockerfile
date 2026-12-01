FROM node:24.21.0-alpine AS build
RUN npm install --global npm@11.19.0
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY nest-cli.json tsconfig*.json ./
COPY src ./src
RUN npm run build

FROM node:24.21.0-alpine AS runtime
RUN npm install --global npm@11.19.0
ENV NODE_ENV=production
ENV PORT=3003
ENV DATABASE_ENABLED=false
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=build /app/dist ./dist
USER node
EXPOSE 3003
CMD ["node", "dist/main.js"]
