# Chrome Web Store: submission kit (GoGoChay 1.3.0)

Developer Dashboard: https://chrome.google.com/webstore/devconsole. One-time registration fee: 5 USD.

## 1. Package
```bash
npm ci && npm test && npm run verify
npm run package            # → dist/gogochay-chrome.zip  (upload this)
```

## 2. Store listing tab

| Field | Value |
|---|---|
| Name / summary | Come from `manifest.json` (`extName`, `extDescription` in `_locales/en`, `vi`, `fr`) |
| Category | **Privacy & Security** |
| Language | English (default), plus Vietnamese and French via "Localize" |
| Store icon (128x128) | `store/assets/out/icon-128.png` |
| Screenshots (1280x800, up to 5) | `store/assets/out/en/1-tray.png` … `5-privacy.png`. For each locale, upload `out/vi/*` and `out/fr/*` in "Localized screenshots". |
| Small promo tile (440x280) | `store/assets/out/promo-small-440x280.png` |
| Marquee (1400x560, optional) | `store/assets/out/promo-marquee-1400x560.png` |
| Homepage URL | https://github.com/thanhhungpro8x/gogochay |
| Support URL | https://github.com/thanhhungpro8x/gogochay/issues |

### Detailed description: English
```
GoGoChay blocks ads, shows you what it hid, warns you when a web address only pretends to be a site you know, and stops the "paste this command to verify" scam. Everything runs on your device: no data is ever sent anywhere.

🚫 AD BLOCKING
• Blocks ad requests with EasyList, Liste FR (French sites) and ABPVN (Vietnamese sites). The browser does the blocking itself, so GoGoChay never sees your traffic.
• Hides banners, "Sponsored" blocks and empty ad placeholders as the page loads.
• Optional aggressive blocking (off by default) also hides boxes that look like ads on sites no list covers. It can be turned off per site.
• Also optional, off by default: hide cookie banners (EasyList Cookie List), and hide sponsored posts and the right-column ads on Facebook. Switching them on or off doesn't reload the page.

🗂 THE TRAY
• Hidden ads are collected in a tray instead of vanishing, named in plain words ("Ad leading to shop.example", "Ad frame from doubleclick.net", "Empty ad slot"). Bring one back if a page breaks: the page scrolls to it.
• "Hide an element…": click (or tap) anything the lists missed. It stays hidden on that site, and "Undo" removes it.
• Pause GoGoChay on any site with one switch. Open the tray in Chrome's side panel.

🛡 FAKE WEB ADDRESS WARNINGS
GoGoChay checks the address of the page you actually land on, even after a redirect from a social network, an e-mail or a chat.
• Red bar: the name mixes alphabets (e.g. a Cyrillic "а" in "pаypal.com"), uses rare letters that only look like a–z, or imitates a well-known site's name.
• Yellow note: the name contains characters outside a–z, and you are about to type a password or card number.
The bar highlights the suspicious letters and states the name of the site you are really on.
These warnings are automatic and based only on the characters of the address. They can be wrong: a warning does not prove a site is fraudulent, and no warning does not mean a site is safe. Keep your browser's own phishing protection on.

🔗 LINKS CHECKED BEFORE YOU CLICK
• On Facebook, Messenger, YouTube or any page, each link is checked where it really leads: Facebook, YouTube and Google redirect links are unwrapped first.
• A link to a lookalike address gets a red outline and a note on hover, and a warning stops it before it opens ("Don't open" / "Open anyway").
• Links that show one site but go to another (text "vietcombank.com.vn", real target elsewhere) are flagged too.
• Choose how strict: Off, Basic (default), High, or Maximum, which also asks before any short link (bit.ly, t.co…), for less confident users.
• GoGoChay never opens a link to test it: that would contact the scammer's server.

⌨️ FAKE "VERIFY YOU'RE HUMAN" TRAPS (CLICKFIX)
• Some scam pages copy a hidden command to your clipboard, then tell you to press Win+R or open Terminal and paste it "to prove you're human". GoGoChay replaces that command with a harmless warning and explains what happened.
• Ordinary install guides keep working: commands you copy yourself, or that are shown on the page without trap instructions, are not touched.
• On by default; can be turned off in the tray.

💳 ASK BEFORE PASTING A CARD NUMBER OR IBAN
• On a page whose address already looks suspicious, pasting a bank card number or an IBAN asks you to confirm first ("Cancel" / "Paste anyway").
• The check is done on your device and the number is never stored.

🔒 PRIVACY
• No network requests, no analytics, no remote code, no remote updates.
• Only your own settings are stored, locally.
• Open source (MIT): https://github.com/thanhhungpro8x/gogochay

Interface in English, Vietnamese and French, following your browser's language.
Brand names are used only for comparison; GoGoChay is not affiliated with their owners.
```

### Detailed description: Tiếng Việt
```
GoGoChay chặn quảng cáo, cho bạn xem nó đã ẩn những gì, và cảnh báo khi một địa chỉ trang chỉ đang giả làm một trang bạn quen. Mọi thứ chạy ngay trên máy bạn, không gửi dữ liệu đi đâu cả.

🚫 CHẶN QUẢNG CÁO
• Chặn request quảng cáo bằng EasyList, Liste FR (trang Pháp) và ABPVN (trang Việt). Việc chặn do chính trình duyệt làm, nên GoGoChay không bao giờ thấy dữ liệu duyệt web của bạn.
• Ẩn banner, khối "Sponsored" và ô giữ chỗ quảng cáo rỗng ngay khi trang tải.
• Chặn mạnh (tùy chọn, mặc định tắt): ẩn thêm các khung trông giống quảng cáo trên những trang chưa có danh sách nào nhắm tới. Tắt riêng được cho từng trang.
• Cũng là tùy chọn, mặc định tắt: ẩn bảng hỏi cookie (EasyList Cookie List), ẩn bài được tài trợ và quảng cáo cột phải trên Facebook. Bật hay tắt đều không phải tải lại trang.

🗂 KHAY QUẢNG CÁO
• Quảng cáo bị ẩn được gom vào một khay chứ không biến mất, ghi bằng tên dễ hiểu ("Quảng cáo dẫn tới shop.example", "Khung quảng cáo từ doubleclick.net", "Ô quảng cáo trống"). Bấm "Xem lại" nếu trang bị vỡ, trang sẽ cuộn tới đúng chỗ.
• "Ẩn thêm phần tử…": bấm (hoặc chạm) vào phần còn sót, nó sẽ được ẩn trên trang đó; bấm "Hoàn tác" để bỏ.
• Tạm tắt GoGoChay trên một trang chỉ với một công tắc. Mở khay ở Side Panel của Chrome.

🛡 CẢNH BÁO ĐỊA CHỈ GIẢ MẠO
GoGoChay kiểm tra địa chỉ của trang bạn thực sự vào, kể cả sau khi bị chuyển hướng từ mạng xã hội, email hay tin nhắn.
• Thanh đỏ: tên trộn nhiều bảng chữ cái (ví dụ chữ "а" Kirin trong "pаypal.com"), dùng chữ hiếm chỉ để trông giống a–z, hoặc nhái tên một trang quen.
• Nhắc vàng: tên có ký tự ngoài a–z và bạn sắp nhập mật khẩu hoặc số thẻ.
Thanh cảnh báo tô các chữ đáng ngờ và ghi rõ tên trang bạn đang truy cập.
Cảnh báo được đưa ra tự động, chỉ dựa trên ký tự trong địa chỉ. Cảnh báo có thể sai: có cảnh báo không chứng minh trang đó lừa đảo, và không có cảnh báo cũng không có nghĩa là trang an toàn. Hãy giữ bật tính năng chống lừa đảo của trình duyệt.

🔗 SOI LINK TRƯỚC KHI BẤM
• Trên Facebook, Messenger, YouTube hay bất kỳ trang nào, mỗi link được soi theo đích thật của nó: link bọc của Facebook, YouTube, Google được bóc ra trước.
• Link tới địa chỉ giả có viền đỏ, hiện ghi chú khi rê chuột, và bị chặn lại hỏi trước khi mở ("Không mở" / "Vẫn mở link").
• Bắt cả link "nói một đằng, đi một nẻo" (chữ ghi "vietcombank.com.vn" nhưng dẫn sang trang khác).
• Chọn mức: Tắt, Cơ bản (mặc định), Cao, hoặc Rất cao (hỏi lại cả trước mọi link rút gọn như bit.ly, t.co…), hợp cho bố mẹ, ông bà.
• GoGoChay không bao giờ tự mở thử link, vì như vậy là báo cho kẻ gian biết.

⌨️ BẪY "XÁC MINH BẠN LÀ NGƯỜI" (CLICKFIX)
• Một số trang lừa đảo lén copy sẵn một lệnh vào bộ nhớ tạm, rồi bảo bạn bấm Win+R hoặc mở Terminal và dán vào "để xác minh". GoGoChay thay lệnh đó bằng một câu cảnh báo vô hại và giải thích cho bạn.
• Hướng dẫn cài phần mềm bình thường vẫn dùng được: lệnh bạn tự copy, hoặc lệnh hiện rõ trên trang mà không kèm lời dụ, đều không bị đụng tới.
• Bật sẵn; có thể tắt trong khay.

💳 HỎI LẠI TRƯỚC KHI DÁN SỐ THẺ HAY IBAN
• Trên trang có địa chỉ đáng ngờ, khi dán số thẻ ngân hàng hoặc IBAN, GoGoChay hỏi bạn xác nhận trước ("Không dán" / "Vẫn dán").
• Việc kiểm tra làm ngay trên máy, số thẻ không bao giờ được lưu.

🔒 QUYỀN RIÊNG TƯ
• Không request mạng, không thống kê, không chạy code từ xa, không cập nhật từ xa.
• Chỉ lưu các cài đặt của bạn, ngay trên máy.
• Mã nguồn mở (MIT): https://github.com/thanhhungpro8x/gogochay

Giao diện tiếng Việt, tiếng Anh và tiếng Pháp, tự theo ngôn ngữ trình duyệt.
Tên các thương hiệu chỉ được dùng để so sánh; GoGoChay không liên kết với các thương hiệu đó.
```

### Detailed description: Français
```
GoGoChay bloque les publicités, vous montre ce qu'il a masqué et vous avertit quand une adresse web ne fait que se faire passer pour un site que vous connaissez. Tout fonctionne sur votre appareil : aucune donnée n'est envoyée nulle part.

🚫 BLOCAGE DES PUBS
• Bloque les requêtes publicitaires avec EasyList, Liste FR (sites français) et ABPVN (sites vietnamiens). C'est le navigateur qui bloque : GoGoChay ne voit jamais votre trafic.
• Masque bannières, blocs « Sponsorisé » et emplacements publicitaires vides dès le chargement.
• Blocage renforcé en option (désactivé par défaut) : masque aussi les blocs qui ressemblent à des pubs sur les sites qu'aucune liste ne couvre. Désactivable par site.
• Également en option, désactivé par défaut : masquer les bandeaux cookies (EasyList Cookie List), les publications sponsorisées et les pubs de la colonne de droite sur Facebook. Les activer ou les désactiver ne recharge pas la page.

🗂 LE PLATEAU
• Les pubs masquées sont rangées dans un plateau au lieu de disparaître, avec des noms clairs (« Pub menant vers shop.example », « Cadre publicitaire de doubleclick.net », « Emplacement pub vide »). « Réafficher » si une page casse : la page défile jusqu'à l'élément.
• « Masquer un élément… » : cliquez (ou touchez) ce que les listes ont manqué. Il reste masqué sur ce site ; « Annuler » le rétablit.
• Mettez GoGoChay en pause sur un site d'un seul geste. Ouvrez le plateau dans le panneau latéral de Chrome.

🛡 ALERTE FAUSSES ADRESSES
GoGoChay vérifie l'adresse de la page où vous arrivez réellement, même après une redirection depuis un réseau social, un e-mail ou une messagerie.
• Barre rouge : le nom mélange des alphabets (par exemple un « а » cyrillique dans « pаypal.com »), utilise des lettres rares qui imitent a–z, ou copie le nom d'un site connu.
• Rappel jaune : le nom contient des caractères hors a–z et vous allez saisir un mot de passe ou un numéro de carte.
La barre surligne les lettres suspectes et indique le site réellement consulté.
Ces alertes sont automatiques et ne se fondent que sur les caractères de l'adresse. Elles peuvent se tromper : une alerte ne prouve pas qu'un site est frauduleux, et l'absence d'alerte ne garantit pas qu'un site est sûr. Gardez la protection anti-hameçonnage de votre navigateur activée.

🔗 LIENS VÉRIFIÉS AVANT LE CLIC
• Sur Facebook, Messenger, YouTube ou ailleurs, chaque lien est vérifié selon sa vraie destination : les liens de redirection Facebook, YouTube et Google sont d'abord déballés.
• Un lien vers une fausse adresse est entouré de rouge, expliqué au survol et bloqué par un avertissement avant ouverture (« Ne pas ouvrir » / « Ouvrir quand même »).
• Les liens qui affichent un site mais mènent ailleurs (texte « ameli.fr », destination différente) sont aussi signalés.
• Choisissez le niveau : Désactivé, Standard (par défaut), Élevé, ou Maximum, qui demande aussi avant tout lien raccourci (bit.ly, t.co…), pour les moins à l'aise.
• GoGoChay n'ouvre jamais un lien pour le tester : ce serait prévenir l'escroc.

⌨️ PIÈGES « PROUVEZ QUE VOUS ÊTES HUMAIN » (CLICKFIX)
• Certaines pages piégées copient en douce une commande dans le presse-papiers, puis vous demandent d'appuyer sur Win+R ou d'ouvrir le Terminal et de la coller « pour vérifier ». GoGoChay remplace cette commande par un avertissement inoffensif et vous explique ce qui s'est passé.
• Les guides d'installation classiques fonctionnent toujours : les commandes que vous copiez vous-même, ou affichées sur la page sans consigne piège, ne sont pas touchées.
• Activé par défaut ; désactivable dans le plateau.

💳 CONFIRMATION AVANT DE COLLER UN NUMÉRO DE CARTE OU UN IBAN
• Sur une page dont l'adresse semble déjà suspecte, coller un numéro de carte bancaire ou un IBAN demande d'abord confirmation (« Annuler » / « Coller quand même »).
• La vérification se fait sur votre appareil et le numéro n'est jamais enregistré.

🔒 CONFIDENTIALITÉ
• Aucune requête réseau, aucune statistique, aucun code distant, aucune mise à jour à distance.
• Seuls vos réglages sont enregistrés, localement.
• Open source (MIT) : https://github.com/thanhhungpro8x/gogochay

Interface en français, anglais et vietnamien, selon la langue de votre navigateur.
Les noms de marques ne servent qu'à la comparaison ; GoGoChay n'est affilié à aucune d'elles.
```

## 3. Privacy practices tab

**Single purpose**
```
GoGoChay makes web pages safer and cleaner to read: it blocks and hides ads, lists what it hid in a tray, warns when the page's web address, or a link on it, imitates another site, and stops scam pages from slipping a command into the clipboard.
```

**Permission justifications**

| Permission | Justification to paste |
|---|---|
| `declarativeNetRequest` | Blocks ad requests with static rule lists bundled in the extension (EasyList, Liste FR, ABPVN). The browser applies the rules; the extension does not read requests. Also used to pause blocking on sites the user chooses. |
| `storage` | Stores the user's own settings locally: paused sites, elements the user chose to hide, interface language, aggressive mode, address-warning and link-check level, cookie-banner and Facebook options, clipboard-command guard on/off, trusted sites. |
| `activeTab` | Shows how many requests were blocked on the tab where the user opened the tray. |
| `sidePanel` | Lets the user open the tray in Chrome's side panel. |
| Host permission (content script on all http/https pages) | Needed to hide ad elements on every page, list them in the tray, let the user hide leftover elements, and check the page's address and its links for lookalike characters, and catch a page that copies a command into the clipboard (a tiny script in the page context only intercepts clipboard writes and calls no extension API). Nothing is sent anywhere; the script only talks to the extension's own tray. |

**Remote code:** "No, I am not using remote code."

**Data usage:** tick **none** of the data types. Then tick all three certifications (no selling, no unrelated use, no creditworthiness use).

**Privacy policy URL**
```
https://github.com/thanhhungpro8x/gogochay/blob/main/PRIVACY.md
```

## 4. Distribution
Free · Public · All regions.

## 5. Notes
* Review usually takes a few days. Broad host access (content script on all sites) can mean a longer review; the justifications above address it.
* Don't use rankings or claims ("best", "#1") in the listing: the store forbids claims that misrepresent the item's status.
