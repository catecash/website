import { readFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';

export async function loadSigner(wasmPath) {
  const wasm = readFileSync(wasmPath);
  const { instance } = await WebAssembly.instantiate(wasm, {});
  const { memory, alloc, dealloc, sign_json: signJson } = instance.exports;
  if (!memory || !alloc || !dealloc || !signJson) throw new Error('Invalid Catecash signer module');
  return request => {
    const input = Buffer.from(JSON.stringify({ ...request, entropy_hex: randomBytes(32).toString('hex') }));
    const pointer = alloc(input.length);
    if (!pointer) throw new Error('Signer allocation failed');
    new Uint8Array(memory.buffer, pointer, input.length).set(input);
    let resultPointer;
    try {
      resultPointer = signJson(pointer, input.length);
      if (!resultPointer) throw new Error('Signer rejected request');
      const size = new DataView(memory.buffer).getUint32(resultPointer, true);
      if (size > 500_000) throw new Error('Signer response too large');
      const result = JSON.parse(Buffer.from(new Uint8Array(memory.buffer, resultPointer + 4, size)).toString());
      if (result.error) throw new Error(result.error);
      if (!result.ok?.raw_hex) throw new Error('Signer returned no transaction');
      return result.ok;
    } finally {
      new Uint8Array(memory.buffer, pointer, input.length).fill(0);
      dealloc(pointer, input.length);
      input.fill(0);
      if (resultPointer) {
        const size = new DataView(memory.buffer).getUint32(resultPointer, true);
        if (size <= 500_000) dealloc(resultPointer, size + 4);
      }
    }
  };
}
