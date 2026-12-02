# Marketing viewer and pool download release

The local preview loaded all 30 STL files in desktop Chrome and verified rotation, zoom, and reset with desktop and emulated mobile input. An isolated Caddy container built with the production Dockerfile, Caddyfile, and running site's files passed desktop and mobile checks for the viewer, STL download, and pool script download. The setup script was served and downloaded without executing it.

Production received the same tested image. Only the web service was recreated. The running container and public responses matched the tested files. Desktop and emulated mobile checks passed against the public site.

| File | SHA-256 |
| --- | --- |
| `dist/marketing/index.html` | `502520b42ca9aa03aea0dc031369e336112873de0f64b68d7206af84b84c73c9` |
| `dist/marketing/viewer.css` | `7e5de2686245f62ca951f231103b4d59cd09eecfafce374ca108948837221d42` |
| `dist/marketing/viewer.js` | `903294c96bd7d32fc242011b1832438bc7b513d63db3468cfb269f92d3bca2db` |
| `dist/pool/index.html` | `5a769434e30e7ae17eb7aeaf1a57aa8f4da094f57cfcb01e82f8dbdde39806a7` |
| `dist/pool/catecash-pool-setup.sh` | `cda551c30ffb54aa801f82491bdeb1953507ac18fffaba31ad89e2f879b6ac2a` |

The previous HTML is backed up at `/opt/catecash/backups/viewer-20261201-9Q7keJwL/prior/`. The previous image is tagged `catecash-viewer-rollback:9q7kejwl`.

## Browser compatibility follow-up

Reproduced the original failure in Chrome with WebGL disabled. The viewer now draws with Canvas 2D. Local Chrome loaded all 30 models with WebGL disabled. The isolated Caddy release passed desktop and emulated mobile checks. Public checks passed in Chrome with WebGL disabled and in an emulated phone viewport using WebKit.

| File | SHA-256 |
| --- | --- |
| `dist/marketing/index.html` | `a5f035bdb0812c9a8a1c57779eb428d04f0ebf3f7e396b836c77a89e406b8e50` |
| `dist/marketing/viewer.js` | `d4c08726f60a85c98aee0d9ef2f063165a35e07ceda04a2cb0fe1a98c6998758` |

Both files matched on the host, in the running container, and over public HTTPS. The prior files are in `/opt/catecash/backups/viewer-compat-waNTBMS0/prior/marketing/`. The rollback image is tagged `catecash-viewer-rollback:wantbms0`.
