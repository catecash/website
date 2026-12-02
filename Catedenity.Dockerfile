FROM node:22-alpine
WORKDIR /app
COPY catedenity/ ./catedenity/
COPY catedenity-demo/ ./catedenity-demo/
WORKDIR /app/catedenity-demo
RUN npm install --omit=dev --ignore-scripts --no-audit --no-fund
RUN mkdir -p /app/data && chown -R node:node /app/data
USER node
EXPOSE 3000
CMD ["node", "server.mjs"]
