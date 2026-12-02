# Cate Cash website reconciliation

Reconciled the public production files and GitHub main. The live compact navigation, mining instructions and installer, Canvas 2D marketing viewer, paper-wallet fixes, and all four wallet 0.1.1 packages were carried forward. The homepage reflects Mainnet sends in the published browser wallets. The Catedenity information page and wallet links were restored, and the sign-in control reports when its backend is unavailable.

The copy uses Cate Cash in page content, metadata, accessibility labels, generated wallet labels, public guides, and both faucet routes on catecash.com. Domain names, protocol identifiers, repository and download paths, and existing packages were preserved.

The local preview, isolated Caddy container, and live site passed the 16-route browser check. The checks covered desktop and mobile layout, navigation, mining and wallet links, and paper-wallet generation and PDF download. The isolated faucet containers used no live credentials. Public checks verified both faucet routes, all four wallet package hashes, and the pool installer. The faucet configuration responses matched before and after promotion. The Privacy Policy's public response matched after decoding Cloudflare's email obfuscation.

The web rollback image and replaced files were saved under the deployment host's backup directory. The exact file hashes tested and promoted follow.

~~~text
c0cbf4ca9959a1a8a0c9cdbb6cd4f0b3323d8b4978bb8667c3dee0d69ae2afe2  agents/index.html
c002bfaf7ad983294bfb12c271cc6d74143d4735c20e62922ff581bdfc6fb827  assets/catedenity-card.webp
a934d1d1f2d93b3f3b79e2953bb24887f7cde19e82eb457e18d2b9157a3625f5  catedenity/app.js
71c5dce7e016a2588aeab83ed96bddc0c5e5f0609f198bc73b73ae43018555e7  catedenity/index.html
748016d5a184fd62e284d2980ddad8ba4b8de55a84b9f6ca6eeaaf6d0ddc867a  catedenity/library.js
ef54fdf244a2f98aa3aa4dfff973bd2fdda1b0c9d20e616c1b5153e269debe96  index.html
bb109252fc2741224d365b4d552231eacb176a6596049a22d3c545cb5f876694  llms.txt
b8f870930a4145a02e65b6d14c9ad1cb2eb7492962969acfabc21f998f41e352  marketing/downloads/README.txt
e14f74daf2269be4904c030192169f49b0da8602a93153335733d55eef425c72  marketing/index.html
07e3f6660b0feab66c1a8c607c8cb217da5b84df5e14d6260db49b8266591914  merch/index.html
db5aef911d17a086243874a0140abc9abd5a0ada1ea4fe84a084e23a8136278d  merch/merch.js
b152c66c919c2cd0c3081d9c0f518c2cee9b9ee9d6b02af24bd4f7725b183aec  mine/catecash-mining-prompts.txt
5143d84d42ec5cdf03ab1667ceb1c0f4e31673db74855c3184da58e76ac4dbac  mine/index.html
27517e231d7f511662b8436bb2d30a3a8e156534538a00eb676f5d35540a1884  paper-wallet/banknote-pdf.mjs
ac916896c981a814a52ccd4f174a8a68d3aeabf2ff1d8b944447c1561bcbf1b4  paper-wallet/index.html
8eb00b649348902aaf4a492fa64acda4bd2dd37f1337dcfb8b37e362b75e8adc  paper-wallet/wallet.js
c0db444e9aa5a195c45587d3abf29b7a32cefc0cba4d9b1dc0ef1c3d1e35ba20  pool/index.html
099ef86d6ebed486495b96943298931aa1323060cb15bd7ae62529b13ac42a03  privacy/index.html
3888e84c759d635ef401cccc631343caef245a71c02a39fc94e2c4d3f0c96215  repositories/index.html
1afd54547e9470643477ff61b857f1ad129821834af94b24e423bb559d17ffba  repositories/index.json
bfbd516efda5650dbf094b7a70543e628faf013deba361ae22da4d4f4ea2cbf6  sitemap.xml
0307e7472d530a364c758cb05e0ed5cff7ee0d748d88fcef5361cc85b01226c6  support/index.html
be2cb6587b6c53b2c33d86cc2f60efce2c9bac4bb27774fa520c164fa7d9f147  swap/index.html
6794ae674fb5d5bfb3cad103f805d11df96d56ac664970296a584e42a8545cbe  terms/index.html
7bb4547166ee6c6d785e76e7ece2d3b9c491e6370d0bed061acb339df9f73b75  validator/index.html
7679b0d1b04a379fd85d51a7c7f0c75428891af300940a0ac12a50398074787c  verify/index.html
e52bceefff1335935461d05fca43b284d88d6a8b7ef9f4c765897ffa6f549d56  wallet/index.html
063669c51995dfc12be0d184fa7d36f681e4ac618427cffb4aa0aa8f845e5b69  faucet/public/app.js
9a3d316dc51d000394e695674b7bb552922f7df8303c3c6c7e33dfeae4ad46d1  faucet/public/index.html
~~~
