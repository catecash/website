---
name: cate-cash-gpu-mining
description: Build and test the official cate cash GPU miner on Apple Silicon or Windows for pool or private-node workflows.
homepage: https://catecash.com/mine/
---

# cate cash GPU mining

Use this skill to prepare an official GPU miner, verify the hardware and connection, and run a bounded first test. Choose the platform before issuing commands.

## Select the mining path

1. Public mainnet mining uses the HTTPS pool, not public node P2P or direct public RPC. Apply the `cate-cash-pool-mining` workflow and check live pool readiness first.
2. Solo mining requires the user's own compatible, synchronized Zebra node and private RPC access. Keep HTTP RPC on loopback; use HTTPS for a remote endpoint.
3. Local development should use `catecash-devnet` and a payout address created for devnet only.

## Apple Silicon macOS

Requirements: Apple Silicon, macOS 13 or later, Xcode Command Line Tools, Python 3.9 or later, and an OpenCL-capable Apple GPU.

```sh
git clone https://github.com/catecash/catecash-gpu-miner.git
cd catecash-gpu-miner
make
make devices
python3 tests/smoke_solo.py --node-payout
mac-app/build.sh
open "dist/Catecash Miner.app"
```

Confirm `make devices` lists the expected Apple GPU. The smoke test uses a mock RPC server and does not prove live-node mining. For solo mode, follow `GETTING_STARTED.md`, run `preflight.py` against the selected network, click Test RPC, and use a bounded `--max-blocks 1` first attempt. For pool mode, click Test Pool and start with a low duty cycle.

## Windows 10 or 11

Use https://github.com/catecash/catecash-pc-gpu-miner. Requirements include a current NVIDIA or AMD driver that supplies OpenCL and about 1 GB of free GPU memory.

In the MSYS2 UCRT64 shell:

```sh
pacman -Syu
pacman -S --needed mingw-w64-ucrt-x86_64-gcc mingw-w64-ucrt-x86_64-python mingw-w64-ucrt-x86_64-opencl-headers mingw-w64-ucrt-x86_64-opencl-icd
./build-windows.sh
```

If MSYS2 asks to restart after updating, restart UCRT64 before installing packages. Install Python 3.12 with the `py` launcher, then in PowerShell run:

```powershell
.\build-app.ps1
```

Keep the entire `dist\CatecashMiner` directory together. Run `CatecashMiner.exe`, Refresh GPUs, select the device and network, provide the RPC cookie file path rather than its contents, click Test RPC, then Start Mining. The repository's CI compiles and packages the app, but does not prove physical NVIDIA or AMD execution; report hardware testing honestly.

## Payout and credentials

- Use a transparent P2PKH address for the selected network. Never use an example address for spendable rewards.
- The miner needs only the public payout address. Keep the private key outside the miner and repository.
- Never place RPC cookie contents in a URL, command transcript, Compose file, or chat. Use a restricted cookie file path.
- Keep build outputs, node state, cookies, and wallet files out of Git.

## Verification record

Record the repository URL and commit, operating system, GPU and driver, build result, detected device, selected network, connection test, bounded test result, and whether the evidence came from a mock, local devnet, private node, or public pool. Do not describe mock or devnet success as paid mainnet mining.
