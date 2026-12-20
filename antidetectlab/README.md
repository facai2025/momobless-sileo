# 防检测图片（iOS WebClip）

- rootless（iOS 15+）：[debs/antidetectlab-webclip_1.0.0_iphoneos-arm64.deb](../debs/antidetectlab-webclip_1.0.0_iphoneos-arm64.deb)
- RootHide（arm64e）：[debs/antidetectlab-webclip_1.0.0_iphoneos-arm64e.deb](../debs/antidetectlab-webclip_1.0.0_iphoneos-arm64e.deb)
- rootful（旧系统）：[debs/antidetectlab-webclip_1.0.0_iphoneos-arm.deb](../debs/antidetectlab-webclip_1.0.0_iphoneos-arm.deb)
- 免越狱 / 描述文件：[AntiDetectLab.mobileconfig](AntiDetectLab.mobileconfig)
- 离线单文件：[anti-detect-lab.html](anti-detect-lab.html)

## 安装

- 在 Sileo / Zebra 中添加源 `https://facai2025.github.io/momobless-sileo/`，搜索“防检测图片”，安装与越狱类型匹配的包；安装后会自动注销（Respring）。
- 或者把 `.deb` 传到手机，用 Filza 点击安装。
- 或者下载 `AntiDetectLab.mobileconfig`，在“设置”中安装描述文件（越狱 / 未越狱均可），主屏幕会出现“防检测图片”。

## 使用

- 完全离线运行：单文件 HTML 以 data URL 内嵌在 WebClip 中，不需要电脑或网络。
- 默认预设为“AI 对抗级（强化）”；文字模式可用内置风景 / 建筑图或上传自定义伪装图作为背景。
- 保存图片：点“保存图片” → 长按弹出的图片 → 存储到照片。

## 说明

WebClip 不是原生 ipa，无法调用原生推送等 API；不同 iOS 版本对 data URL WebClip 的处理可能有差异。工具不保证绕过任何 AI 检测，请合法使用。
