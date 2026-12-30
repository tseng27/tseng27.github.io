# 你的人生，就是你的藝術品｜我的美好人生構圖

國立屏北高中　高一美術　曾國正老師課程設計。《高中美術（上）》第六課、第七課的整合性自主學習網站。

網址：https://tseng27.github.io/my-beautiful-life/

## 老師常用的修改

| 想改什麼 | 改哪裡 |
| --- | --- |
| 影片網址、頁碼、任務、評量規準、Classroom 說明、AI 工具連結 | `data/course-config.js` |
| 各關說明文字、題目 | `js/content.js` |
| 顏色與版面 | `css/style.css` |
| A4 學習歷程的版面 | `css/portfolio.css` |

最簡單的方法：打開網站最下方的「教師設定」，改好後按「下載設定檔」，再到 GitHub 的 `data` 資料夾按 Add file → Upload files，上傳 `course-config.js` 取代舊檔。約一分鐘後全班都會看到新設定。

「教師設定」頁沒有登入保護。在頁面上按「儲存在這台裝置」，只會影響那一個瀏覽器。

學生開始使用後，請不要修改 `js/content.js` 裡的題目代號（例如 `j_why`）、`js/store.js` 的資料庫名稱，否則舊回答會對不上。

## 課本頁碼

網站上一律標示課本的**印刷頁碼**。PDF 檔案頁碼的換算：第六課＝印刷頁碼 − 145；第七課＝印刷頁碼 − 185。

## GitHub Pages 發布

Settings → Pages → Source 選 **Deploy from a branch** → Branch 選 **main**、資料夾選 **/(root)** → Save。

不需要安裝或建置。所有路徑都是相對路徑，放在專案子路徑可以直接使用。

## 學生資料

- 回答、草圖、圖片和影片只存在學生當下使用的瀏覽器（IndexedDB），不會上傳，老師也看不到。
- 清除瀏覽器資料、無痕模式或換裝置，紀錄就會不見。請學生下課前匯出備份。
- PIN 碼只是門鎖，不會加密本機資料。有設密碼的備份檔使用 AES-GCM 加密。
- 請不要把學生資料、照片、密碼或 API 金鑰放進這個公開的儲存庫。

## 素材與授權

- `assets/img/` 的四張插圖由 AI（Magnific）生成，供課堂示意。其他圖示為本網站自繪。課本作品圖片沒有放進網站。
- 課綱條文：國家教育研究院《十二年國民基本教育課程綱要 藝術領域》。
- PERMA：賓州大學正向心理學中心。八面向：Swarbrick 的八面向版本（羅格斯大學介紹頁）。
- [Pannellum](https://pannellum.org/)（MIT）、[qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator)（MIT）。
