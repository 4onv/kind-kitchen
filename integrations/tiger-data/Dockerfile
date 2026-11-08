# Build from the repository root:
# docker build -f integrations/tiger-data/Dockerfile -t kind-kitchen-tiger .
FROM node:22-bookworm-slim
WORKDIR /app/integrations/tiger-data
COPY integrations/tiger-data/package*.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund
COPY integrations/tiger-data/*.mjs integrations/tiger-data/schema.sql ./
COPY server/*.mjs /app/server/
COPY server/*.json /app/server/
COPY mobile/src/*.mjs /app/mobile/src/
COPY mobile/src/*.json /app/mobile/src/
USER node
EXPOSE 8080
CMD ["node", "start.mjs"]
