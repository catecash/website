FROM node:22-alpine
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && install -d -o node -g node /data
COPY chain.mjs server.mjs ./
USER node
CMD ["node", "server.mjs"]
