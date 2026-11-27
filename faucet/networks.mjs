export const NETWORKS = Object.freeze({
  devnet: { chain: 'catecash-devnet', genesis: '6b9c4d783359202111571c123309b2c0511d1bf9036f74dee4921f04e1f0a9cf', prefix: [0x1f, 0xc0], label: 'Devnet' },
  testnet: { chain: 'catecash-testnet', genesis: '15999c77e978a180c2f3fe2ec8478f8123e5c923f20bedaaf1b156fc38c4dda2', prefix: [0x07, 0x84], label: 'Testnet' },
  mainnet: { chain: 'catecash-mainnet', genesis: '050bf7476db81684aeb38337fc931bd8bc4480fde43fb0a14fef172f85c5c323', prefix: [0x06, 0x84], label: 'Mainnet' }
});

export function networkConfig(name) {
  if (!Object.hasOwn(NETWORKS, name)) throw new Error('Unsupported Catecash network');
  return NETWORKS[name];
}
