FROM node:24-alpine
WORKDIR /app
COPY address.mjs networks.mjs ./
COPY payout/*.mjs payout/catecash_signer.wasm ./payout/
CMD ["node", "payout/service.mjs"]
