# MomoBless Sileo 源

- Sileo 源地址：<https://facai2025.github.io/momobless-sileo/>
- GitHub 仓库：<https://github.com/facai2025/momobless-sileo>

## 在 Sileo 中添加

打开 Sileo → 来源 → 右上角 `+`，粘贴：

```
https://facai2025.github.io/momobless-sileo/
```

刷新后安装与越狱类型匹配的包。

## 当前版本

- `MomoBless (Rootless)` 0.4.9 — arm64 / 无根越狱
- `MomoBless (RootHide)` 0.4.9 — arm64e / RootHide

## 说明

- 支持一键向已聊好友发送文字 / 图片祝福。
- 文字模式有“跳过 handler 群发（测试）”开关；图片模式有“图片最终包同步（测试）”开关。
- “跳过 handler”直发路径下，本地消息可能显示失败标记，这是绕开 handler 网络回执的测试路径。
- 图片最终包同步会先等待所有图片上传到齐，再集中释放最终消息包。

## 更新源

本仓库根目录就是 Sileo flat repo。更新时保留目录结构，用依赖包重新生成 `Packages*` 和 `Release`，再把最新文件上传到本仓库即可。
