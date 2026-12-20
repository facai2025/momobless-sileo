# 防检测图片（iOS WebClip）

- rootless（iOS 15+）：[debs/antidetectlab-webclip_1.0.1_iphoneos-arm64.deb](../debs/antidetectlab-webclip_1.0.1_iphoneos-arm64.deb)
- RootHide（arm64e）：[debs/antidetectlab-webclip_1.0.1_iphoneos-arm64e.deb](../debs/antidetectlab-webclip_1.0.1_iphoneos-arm64e.deb)
- rootful（旧系统）：[debs/antidetectlab-webclip_1.0.1_iphoneos-arm.deb](../debs/antidetectlab-webclip_1.0.1_iphoneos-arm.deb)
- 免越狱 / 描述文件：[AntiDetectLab.mobileconfig](AntiDetectLab.mobileconfig)
- 离线单文件：[anti-detect-lab.html](anti-detect-lab.html)
- Web 应用（WebClip 实际打开地址）：[app/index.html](app/index.html)

## 安装

- 在 Sileo / Zebra 中添加源 `https://facai2025.github.io/momobless-sileo/`，搜索“防检测图片”，安装与越狱类型匹配的包；安装后会自动注销（Respring）。
- 或者把 `.deb` 传到手机，用 Filza 点击安装。
- 或者下载 `AntiDetectLab.mobileconfig`，在“设置”中安装描述文件（越狱 / 未越狱均可），主屏幕会出现“防检测图片”。

## 使用

- WebClip v1.0.1 指向本仓库的 `antidetectlab/app/`（HTTPS）。首次打开需要联网一次，由 Service Worker 缓存页面；之后离线可用。
- 界面状态、种子、参数、文字模式内容和已上传的图片会保存在浏览器本地存储中；App 退到后台被系统回收后再返回，会自动恢复上次界面。
- 如果之前装过旧版（1.0.0，离线 data URL 版本），请重新安装本版本：在 Sileo 刷新源并升级到 1.0.1，或者重新安装最新的 `AntiDetectLab.mobileconfig`。
- 默认预设为“AI 对抗级（强化）”；文字模式可用内置风景 / 建筑图或上传自定义伪装图作为背景。
- 保存图片：点“保存图片” → 长按弹出的图片 → 存储到照片。

## 说明

WebClip 不是原生 ipa，无法调用原生推送等 API；不同 iOS 版本对 WebClip / Service Worker 的行为可能有差异。工具不保证绕过任何 AI 检测，请合法使用。
