# 健身训练记录

轻量、可离线的中文 iPhone PWA，用于健身房打卡和训练容量趋势追踪。部署目标：

https://jamesku2023.github.io/gym-tracker/

## 隐私

本仓库为公开仓库。应用默认不含任何个人训练历史、姓名、体重或医疗数据。首次打开只有通用中文模板（胸 / 背 / 肩 / 腿）。个人历史请通过 JSON 导入，数据只保存在本机 `localStorage`。

## 本地开发

```bash
npm install
npm test
npm run dev
```

开发服务器默认带有 `/gym-tracker/` 基础路径。

## 构建与预览

```bash
npm run build
npm run preview
```

## iPhone 添加到主屏幕

1. 用 Safari 打开已部署的页面
2. 点分享
3. 选择「添加到主屏幕」

Service Worker 会缓存应用资源，健身房无网时仍可打开并记录训练。

训练中会按动作推荐组间休息，并在顶部显示本次用时与休息倒计时。锁屏或切到后台后，计时按时间戳继续，不会停住。

## JSON 导入 / 导出

支持 version 1 格式。可选择 `.json` 文件或粘贴 JSON。按训练 `id` 合并去重，重复导入不会产生重复记录。

## GitHub Pages

推送到 `main` 或手动运行 `Deploy GitHub Pages` workflow 后，会构建 `dist/` 并发布。
