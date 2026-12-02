# Browser wallet 0.1.1 deployment

Chrome, Brave, Firefox, and Safari 0.1.1 enable transparent Mainnet sends through the hosted Catecash wallet gateway. The extension checks the chain and genesis and keeps transaction review and signing local.

The wallet repositories passed 48 tests in total, including Mainnet signing with fictional inputs and a mocked broadcast request. Live gateway checks covered Mainnet status, UTXO lookup, and browser broadcast preflight. The checks used no live transaction.

The local preview and isolated Caddy container served all four packages. Browser checks exercised the Wallet page at desktop and phone widths. The public release uses the same tested Caddy image. Only the Wallet page and the four versioned downloads were promoted. The release used the live Wallet page as its baseline, and the GitHub page kept its existing Catedenity section.

| Public file | SHA-256 |
| --- | --- |
| Wallet page | `af5d48a103aaeba793a39665d81789e421563c104d8c807df51a3c577b1fb45a` |
| Chrome ZIP | `3a35b3fe2abf75196290c9ec4969cf25d9e8259f8257e748b7793531ecb35948` |
| Brave ZIP | `c13765ae94faa767c65ca824c672342bbb87810bd87484937e53c43d8974ad56` |
| Firefox ZIP | `13cd0e226c5d25eb9f15c38945230fbd2311f613d46429fb76070b060e812e0e` |
| Safari ZIP | `a89f5d6a4e3c89cbc78180792dbd1833c6164542c80f641be168c895c54c9272` |

The prior Wallet page is backed up at `/opt/catecash/backups/browser-wallet-OQvL5Z3s/prior/index.html`. The prior image is tagged `catecash-browser-wallet-rollback:oqvl5z3s`.
