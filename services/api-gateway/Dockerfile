# Stage 1 - build
FROM node:22-alpine AS builder

WORKDIR /app

# Copy package files first to leverage Docker layer caching
COPY package*.json ./
RUN npm install

# Copy source code and build the NestJS application
COPY . .
RUN npm run build

# Stage 2 - runtime
FROM node:22-alpine

WORKDIR /app
ENV NODE_ENV=development

# 1. Copy package configurations to install runtime dependencies
COPY package*.json ./

# 2. FIX: Install ONLY production dependencies (bypasses devDependencies)
RUN npm install --omit=dev


# 3. Copy compiled NestJS code from the builder stage
COPY --from=builder /app/dist ./dist

EXPOSE 3000
CMD ["node", "dist/src/main.js"]
