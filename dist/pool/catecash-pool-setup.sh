#!/usr/bin/env bash
# Build and run the Catecash mainnet pool CLI on Apple Silicon or Windows UCRT64.
set -euo pipefail

fail() {
  printf '%s\n' "$*" >&2
  exit 1
}

usage() {
  printf '%s\n' 'Usage: bash catecash-pool-setup.sh PUBLIC_PAYOUT_ADDRESS [WORKER]'
  printf '%s\n' 'Apple Silicon: Xcode Command Line Tools and Python 3.9+.'
  printf '%s\n' 'Windows: MSYS2 UCRT64, an OpenCL GPU driver, and access to the Windows solver repository.'
}

if [[ "${1:-}" == --help ]]; then
  usage
  exit 0
fi
if [[ $# -lt 1 || $# -gt 2 ]]; then
  usage >&2
  exit 2
fi

address=$1
worker=${2:-$(uname -n | LC_ALL=C tr -cd 'A-Za-z0-9_-' | cut -c1-32)}
worker=${worker:-catecash}
[[ "$worker" =~ ^[A-Za-z0-9_-]{1,32}$ ]] || fail 'Use 1–32 letters, numbers, underscores, or hyphens in the worker name.'
[[ "$address" =~ ^[1-9A-HJ-NP-Za-km-z]{26,36}$ ]] || fail 'Enter your public Catecash mainnet transparent payout address.'

case "$(uname -s)" in
  Darwin)
    [[ "$(uname -m)" == arm64 ]] || fail 'Use a native Apple Silicon terminal.'
    if ! xcode-select -p >/dev/null 2>&1; then
      xcode-select --install
      fail 'Finish installing Xcode Command Line Tools, then rerun this command.'
    fi
    ;;
  MINGW*|MSYS*)
    [[ "${MSYSTEM:-}" == UCRT64 ]] || fail 'Open the MSYS2 UCRT64 shell and run this command there.'
    pacman -S --needed --noconfirm git mingw-w64-ucrt-x86_64-gcc \
      mingw-w64-ucrt-x86_64-python mingw-w64-ucrt-x86_64-opencl-headers \
      mingw-w64-ucrt-x86_64-opencl-icd
    ;;
  *) fail 'This installer supports Apple Silicon macOS and 64-bit Windows with MSYS2 UCRT64.' ;;
esac

command -v git >/dev/null || fail 'Git is required.'
command -v python3 >/dev/null || fail 'Install Python 3.9 or later and rerun this command.'
python3 -c 'import sys; raise SystemExit(sys.version_info < (3, 9))' || fail 'Python 3.9 or later is required.'

work=$(mktemp -d "${TMPDIR:-/tmp}/catecash-pool.XXXXXXXX")
trap 'rm -rf -- "$work"' EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

fetch_source() {
  local url=$1 revision=$2 checkout=$3
  git init -q "$checkout" || return
  git -C "$checkout" fetch -q --depth 1 "$url" "$revision" || return
  git -C "$checkout" -c advice.detachedHead=false checkout -q --detach FETCH_HEAD || return
  [[ "$(git -C "$checkout" rev-parse HEAD)" == "$revision" ]]
}

miner="$work/miner"
fetch_source https://github.com/catecash/catecash-gpu-miner.git \
  dcb575efa05ff54d3c4710f9c0be8ed98e4da81d "$miner"

if [[ "${MSYSTEM:-}" == UCRT64 ]]; then
  pc="$work/windows-solver"
  if ! fetch_source "${CATECASH_WINDOWS_SOURCE:-https://github.com/catecash/catecash-pc-gpu-miner.git}" \
    77285c8f352568af61ad209cea0073279de1bf12 "$pc"; then
    fail 'The Windows solver source is restricted. Sign in with an authorized GitHub account, or set CATECASH_WINDOWS_SOURCE to an authorized checkout, then retry.'
  fi
  bash "$pc/build-windows.sh"
  "$pc/sa-solver.exe" --list
  cp "$pc/sa-solver.exe" "$miner/"
  # The pinned client uses POSIX pipe selection. Use a reader thread for Windows.
  git -C "$miner" apply - <<'WINDOWS_POOL_CLIENT'
--- a/pool_client.py
+++ b/pool_client.py
@@ -1,13 +1,14 @@
 #!/usr/bin/env python3
-"""Prototype Catecash pool worker using the bundled Apple GPU solver."""
+"""Catecash pool worker using the platform's OpenCL GPU solver."""
 
 import argparse
 import json
 from pathlib import Path
+import queue
 import re
-import selectors
 import subprocess
 import sys
+import threading
 import time
 from urllib.error import HTTPError, URLError
 from urllib.parse import urlencode, urlparse
@@ -78,7 +79,8 @@
     job = check(args)
     if args.check:
         return 0
-    binary = Path(__file__).resolve().parent / "sa-solver"
+    solver_name = "sa-solver.exe" if sys.platform == "win32" else "sa-solver"
+    binary = Path(__file__).resolve().parent / solver_name
     if not binary.is_file():
         raise FileNotFoundError("sa-solver is missing; run make first")
     proc = subprocess.Popen([str(binary), "--mining", "--use", str(args.device),
@@ -86,11 +88,19 @@
                             stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                             stderr=subprocess.STDOUT, bufsize=0)
     try:
-        banner = proc.stdout.readline().decode("ascii", errors="replace").strip()
+        lines = queue.Queue()
+
+        def read_solver():
+            for raw in proc.stdout:
+                lines.put(raw.decode("ascii", errors="replace").strip())
+
+        threading.Thread(target=read_solver, daemon=True).start()
+        try:
+            banner = lines.get(timeout=30)
+        except queue.Empty as error:
+            raise RuntimeError("GPU solver did not become ready") from error
         if banner != "SILENTARMY mining mode ready":
             raise RuntimeError(f"GPU solver did not start: {banner}")
-        selector = selectors.DefaultSelector()
-        selector.register(proc.stdout, selectors.EVENT_READ)
         current_id = None
         next_poll = 0.0
         accepted = 0
@@ -111,10 +121,10 @@
                     current_id = job["job_id"]
                     print(f"Working on height {job['height']} (job {current_id})", flush=True)
                 next_poll = time.monotonic() + args.poll_seconds
-            ready = selector.select(timeout=min(0.1, max(0.0, next_poll - time.monotonic())))
-            if not ready:
-                continue
-            line = proc.stdout.readline().decode("ascii", errors="replace").strip()
+            try:
+                line = lines.get(timeout=min(0.1, max(0.0, next_poll - time.monotonic())))
+            except queue.Empty:
+                continue
             match = SOLUTION.fullmatch(line)
             if not match:
                 if args.verbose and line and not line.startswith("status:"):
WINDOWS_POOL_CLIENT
else
  make -C "$miner"
  make -C "$miner" devices
fi

cd "$miner"
python3 pool_client.py --pool-url https://pool.catecash.com \
  --network catecash-mainnet --payout-address "$address" \
  --worker "$worker" --plan proportional --intensity 20
