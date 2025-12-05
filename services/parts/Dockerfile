# Use Node.js 18 LTS as base image
FROM node:18-alpine AS base

# Install system dependencies
RUN apk add --no-cache \
    python3 \
    make \
    g++ \
    cairo-dev \
    jpeg-dev \
    pango-dev \
    musl-dev \
    giflib-dev \
    pixman-dev \
    pangomm-dev \
    libjpeg-turbo-dev \
    freetype-dev \
    vips-dev

# Set working directory
WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm ci --only=production && npm cache clean --force

# Development stage
FROM base AS development

# Install all dependencies including dev dependencies
RUN npm ci

# Copy source code
COPY . .

# Build TypeScript
RUN npm run build

# Expose port
EXPOSE 3004

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD node dist/healthcheck.js || exit 1

# Start the application
CMD ["npm", "run", "dev"]

# Production stage
FROM base AS production

# Create non-root user
RUN addgroup -g 1001 -S nodejs && \
    adduser -S parts -u 1001

# Copy source code
COPY --chown=parts:nodejs . .

# Build TypeScript
RUN npm run build

# Create uploads directory
RUN mkdir -p uploads/images uploads/thumbnails && \
    chown -R parts:nodejs uploads

# Switch to non-root user
USER parts

# Expose port
EXPOSE 3004

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD curl -f http://localhost:3004/health || exit 1

# Start the application
CMD ["node", "dist/index.js"]

# Testing stage
FROM development AS testing

# Run tests
RUN npm test

# Build stage for creating artifacts
FROM production AS build

# Create healthcheck script
RUN echo 'const http = require("http"); \
const options = { hostname: "localhost", port: 3004, path: "/health", timeout: 2000 }; \
const req = http.request(options, (res) => { \
  if (res.statusCode === 200) process.exit(0); else process.exit(1); \
}); \
req.on("error", () => process.exit(1)); \
req.on("timeout", () => { req.destroy(); process.exit(1); }); \
req.end();' > healthcheck.js

# Create artifact
RUN tar -czf parts-service.tar.gz \
  --exclude=node_modules \
  --exclude=src \
  --exclude=.git \
  --exclude=tests \
  --exclude=Dockerfile \
  --exclude=docker-compose.yml \
  .