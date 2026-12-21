# 數位楓水實驗室

靜態網站，透過 GitHub Pages 發佈：**推送到 `main` 分支就會自動部署到正式環境**（GitHub 內建的 pages build and deployment）。`.github/workflows/static.yml` 監聽的 `mainshaogy961026` 分支在遠端並不存在，目前不會觸發。

## 開發規則

- 部署規範見 `.claude/rules/deployment.md`（每次啟動自動載入）：**未經使用者明確同意，不得 `git push` 或觸發任何 CI/CD。**
- `.claude/settings.json` 已將 `git push` 與 GitHub Actions 觸發指令設為「需詢問」，執行前 Claude Code 一定會跳出確認。
- 頁面文案（標題、副標題、說明、按鈕）只寫給網站使用者看：使用者跟 Claude 溝通時說的話（例如改版動機「不用每次強化都回來記錄」、跟舊版的比較）不要寫進頁面。判斷方式：沒看過這段對話的玩家讀了會不會看不懂、或覺得莫名其妙？會的話就不要加。

## Skills

設計相關技能放在 `.claude/skills/`（banner-design、brand、design、design-system、slides、ui-styling、ui-ux-pro-max），需要時自動載入，或以 `/技能名稱` 呼叫。

## 舊設定

`.cursor/`（Cursor）與 `.kiro/`（Kiro）是舊工具的設定，已停用、僅保留在本機備查（已列入 `.gitignore`，不會推上 GitHub）。Claude Code 只讀 `CLAUDE.md` 與 `.claude/`，請勿修改舊資料夾並期望生效。
