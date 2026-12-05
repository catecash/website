FROM node:22-alpine
WORKDIR /app
COPY holder-faucet/server.mjs holder-faucet/verification.mjs holder-faucet/claim.mjs ./holder-faucet/
COPY faucet/address.mjs ./faucet/address.mjs
COPY faucet/networks.mjs ./faucet/networks.mjs
COPY faucet/ledger.mjs ./faucet/ledger.mjs
COPY catedenity/src/solana.js ./catedenity/src/solana.js
USER node
EXPOSE 3000
CMD ["node", "holder-faucet/server.mjs"]
