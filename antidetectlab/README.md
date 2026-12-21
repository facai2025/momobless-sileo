# 防检测图片（iOS WebClip）

- rootless（iOS 15+）：[debs/antidetectlab-webclip_1.0.4_iphoneos-arm64.deb](../debs/antidetectlab-webclip_1.0.4_iphoneos-arm64.deb)
- RootHide（arm64e）：[debs/antidetectlab-webclip_1.0.4_iphoneos-arm64e.deb](../debs/antidetectlab-webclip_1.0.4_iphoneos-arm64e.deb)
- rootful（旧系统）：[debs/antidetectlab-webclip_1.0.4_iphoneos-arm.deb](../debs/antidetectlab-webclip_1.0.4_iphoneos-arm.deb)
- 免越狱 / 描述文件：[AntiDetectLab.mobileconfig](AntiDetectLab.mobileconfig)
- 离线单文件：[anti-detect-lab.html](anti-detect-lab.html)
- Web 应用（WebClip 实际打开地址）：[app/index.html](app/index.html)

## 安装

- 在 Sileo / Zebra 中添加源 `https://facai2025.github.io/momobless-sileo/`，搜索“AD”，安装与越狱类型匹配的包；安装后会自动注销（Respring）。
- 或者把 `.deb` 传到手机，用 Filza 点击安装。
- 或者下载 `AntiDetectLab.mobileconfig`，在“设置”中安装描述文件（越狱 / 未越狱均可），主屏幕会出现“AD”。

## 使用

- WebClip v1.0.4 指向本仓库的 `antidetectlab/app/`（HTTPS）。首次打开需要联网一次，由 Service Worker 缓存页面；之后离线可用。
- 界面状态、种子、参数、文字模式内容和已上传的图片会保存在浏览器本地存储中；App 退到后台被系统回收后再返回，会自动恢复上次界面。
- v1.0.2 修复了安装时 Sileo 提示「Dpkg 被中断」的问题：postinst 不再直接执行 sbreload / killall SpringBoard，而是通过 Sileo/Cydia 的 `finish:restart` 提示，在 dpkg 完全结束后再由包管理器重启 SpringBoard。安装完成后请在 Sileo 中点击「重启 SpringBoard」。
- v1.0.3 禁止双击屏幕放大页面：viewport 设置 `user-scalable=no` + `touch-action: manipulation` + 双击兜底拦截；同时把 iOS 表单字号固定到 16px，避免点输入框时自动放大。
- v1.0.3 图片模式新增“在图片上叠加文字（可选）”：文字内容支持多行 / 自动换行，可选字体、位置、颜色、字号；默认文字先叠加再和图片一起扰动，取消“文字也参与图片扰动”则文字最后叠加、保持清晰。相关设置会随界面状态自动保存。
- v1.0.4 将 WebClip 主屏幕应用名称改为 AD（Sileo 包名、页面内容不变）。
- 网页部分会在联网时自动通过 GitHub Pages 更新；建议更新以同步包内的离线备份。
- 如果之前装过旧版（1.0.0、1.0.1、1.0.2 或 1.0.3），建议在 Sileo 刷新源并升级到 1.0.4；或者重新安装最新的 `AntiDetectLab.mobileconfig`。
- 默认预设为“AI 对抗级（强化）”；文字模式可用内置风景 / 建筑图或上传自定义伪装图作为背景。
- 保存图片：点“保存图片” → 长按弹出的图片 → 存储到照片。

## 如果 Sileo 已经提示「Dpkg 被中断」

先修复 dpkg，再安装最新版（当前 1.0.4）：

- Sileo 中如果出现修复/重试提示，先按提示修复；或者重启设备并重新越狱，再打开 Sileo 刷新源。
- 有终端/SSH 时：
  - rootless / RootHide：`/var/jb/usr/bin/dpkg --configure -a`，必要时再执行 `/var/jb/usr/bin/apt-get -f install`
  - rootful：`dpkg --configure -a`，必要时再执行 `apt-get -f install`
- 修复完成后安装 1.0.4。新版安装时不会再直接重启 SpringBoard。

## 说明

WebClip 不是原生 ipa，无法调用原生推送等 API；不同 iOS 版本对 WebClip / Service Worker 的行为可能有差异。工具不保证绕过任何 AI 检测，请合法使用。
