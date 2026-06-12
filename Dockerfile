# ── Build Stage ──
FROM node:18-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

# ── Production Stage ──
FROM nginx:alpine
# Copy built assets to Nginx default public directory
COPY --from=build /app/dist /usr/share/nginx/html
# Copy the Nginx template config for dynamic environment variable substitution
COPY default.conf.template /etc/nginx/templates/default.conf.template

# Default backend URL (can be overridden by Docker Compose env vars)
ENV BACKEND_URL=http://host.docker.internal:8095

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
