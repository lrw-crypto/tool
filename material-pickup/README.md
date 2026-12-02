# 配管科材料管理系統

借用人從共用 QR Code 進入後可直接填寫姓名，選取材料及數量、核對送出並出示核可憑證。負責人可核對取件單並查看待交件、已交件及剩餘可借數量。

[GitHub Pages 借用入口](https://lrw-crypto.github.io/tool/?entry=borrow)

## 本機啟動

使用 Node.js 24 或更新版本，在此目錄安裝相依套件並啟動本機預覽。

```sh
npm ci
npm run dev
```

預覽網址為 `http://127.0.0.1:4173/`。本機使用測試登入身分、獨立的 SQLite 資料庫及 `drizzle/` 內的資料庫結構。首次使用時可在「負責人管理」啟用管理端，再新增測試材料。

訪客可在原借用瀏覽器查閱自己的憑證。負責人從管理頁登入後可管理庫存及交件。

## 部署架構

GitHub Pages 由儲存庫根目錄的 `index.html` 提供入口。應用程式使用 Cloudflare Workers 執行後端，並將庫存、借用及交件紀錄存入 D1。

`npm run build` 會在 `dist/server/index.js` 產生 Worker。託管專案的部署設定需填入該專案的 `project_id`，並使用 `DB` 作為 D1 綁定名稱。

首次建立資料庫時，在正式站的執行環境設定 `MANAGER_EMAIL` 為指定負責人帳號的電子郵件，登入後即可啟用管理端。已啟用的站點會依資料庫內的負責人帳號授權。
