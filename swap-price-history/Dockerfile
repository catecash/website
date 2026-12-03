FROM node:22-alpine
WORKDIR /app
RUN install -d -o node -g node /data
COPY dist/swap/quote.mjs ./dist/swap/quote.mjs
COPY swap-price-history/server.mjs ./swap-price-history/server.mjs
USER node
CMD ["node", "swap-price-history/server.mjs"]
