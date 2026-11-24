FROM node:22-alpine
WORKDIR /app
COPY merch-server.mjs .
RUN mkdir -p /app/data/orders /app/data/applications && chown -R node:node /app/data
USER node
CMD ["node", "merch-server.mjs"]
