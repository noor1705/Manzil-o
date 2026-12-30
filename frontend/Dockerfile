# Manzilo frontend — Next.js (App Router, standalone output)
# Build:  docker build -t <user>/manzilo-frontend:v1.0.0 \
#           --build-arg NEXT_PUBLIC_API_URL="" ./frontend

FROM node:20-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:20-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Empty default = same-origin /api/v1, which the Kubernetes ingress routes to
# the backend service. Set this build arg only when the backend is reached at a
# separate origin (e.g. NodePort access without an ingress).
ARG NEXT_PUBLIC_API_URL=""
ENV NEXT_PUBLIC_API_URL=${NEXT_PUBLIC_API_URL}
RUN npm run build
# Never ship env files inside the image.
RUN rm -f .next/standalone/.env .next/standalone/.env.production \
       .next/standalone/.env.local

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0
RUN addgroup -S nodejs && adduser -S nextjs -G nodejs
COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
USER nextjs
EXPOSE 3000
CMD ["node", "server.js"]
