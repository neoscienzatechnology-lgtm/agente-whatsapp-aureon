FROM node:20-alpine AS base

WORKDIR /app

COPY package*.json ./
COPY prisma ./prisma

RUN npm ci

COPY tsconfig.json ./
COPY scripts ./scripts
COPY src ./src

RUN npx prisma generate && npm run build

EXPOSE 3000

CMD ["sh", "-c", "node scripts/ensure-sqlite-db.mjs && npx prisma migrate deploy && node dist/server.js"]
