# Stage 1 - Builder
FROM node:22-alpine as builder
WORKDIR /app

COPY package*.json ./
RUN npm install

COPY . .
RUN npm run build

# Stage 2 - Runtime
FROM node:22-alpine as runtime
WORKDIR /app
ENV NODE_ENV=development

# 👇 THE TWO FIXED LINES PASSED HERE 👇
COPY package*.json ./
RUN npm install --omit=dev


COPY --from=builder /app/dist ./dist

EXPOSE 3004

CMD ["node", "dist/main.js"]
