FROM node:22-alpine
WORKDIR /app
COPY package.json address.mjs networks.mjs ledger.mjs server.mjs ./
COPY public/ ./public/
RUN mkdir -p /app/data && chown -R node:node /app
USER node
ENV HOST=0.0.0.0 PORT=3080 DATA_DIR=/app/data
EXPOSE 3080
CMD ["node", "server.mjs"]
