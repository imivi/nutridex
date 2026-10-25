# ==========================================
# Stage 1: Build static assets with Node.js
# ==========================================
FROM node:22-alpine AS builder

WORKDIR /app

# Enable pnpm via corepack
RUN corepack enable && corepack prepare pnpm@latest --activate

# Copy package manifests first for optimal caching
COPY package.json pnpm-lock.yaml ./

# Install dependencies deterministically
RUN pnpm install --frozen-lockfile

# Copy source code and build config
COPY . .

# Optional build-time argument to customize API base URL
ARG VITE_API_URL=""
ENV VITE_API_URL=$VITE_API_URL

# Build client production bundle into /app/dist
RUN pnpm run build

# ==========================================
# Stage 2: Serve with lightweight Nginx
# ==========================================
FROM nginx:alpine AS runner

# Remove default Nginx website configuration
RUN rm -rf /etc/nginx/conf.d/default.conf

# Copy custom Nginx configuration (reverse-proxy + SPA fallback)
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Copy compiled static assets from builder stage
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
