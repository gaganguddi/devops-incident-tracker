# Production image for the Express API.
FROM node:22-alpine

WORKDIR /app
ENV NODE_ENV=production

# Install only production dependencies first, so this layer is cached
# until package*.json changes.
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY src ./src
COPY scripts ./scripts

# Do not run as root inside the container.
USER node

EXPOSE 5000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://localhost:5000/api/health || exit 1

CMD ["node", "src/server.js"]
