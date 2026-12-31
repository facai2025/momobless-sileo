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

- `MomoBless (Rootless)` 1.2.1 — arm64 / 无根越狱
- `MomoBless (RootHide)` 1.2.1 — arm64e / RootHide
- 1.2.1：恢复“安卓链接”悬浮按钮配置，移除“苹果链接”配置和发给苹果设备的兼容消息，表情链接仅发送安卓点击版本。
- 1.2.0：修复 RootHide 越狱下插件未注入导致功能不生效的问题。
<!-- momocustomheight-start -->
## 陌陌自定义身高

独立插件 `com.momocustomheight` 1.0.0。在「编辑资料」页右下角点击「改身高」输入，支持 9 位或 10 位身高保存到陌陌服务器（10 位最大 2147483647，也支持普通身高恢复；年龄/星座由服务器按生日计算，未包含）。

- Rootless（arm64）：`debs/MomoCustomHeight_1.0.0_iphoneos-arm64_Rootless.deb`
- RootHide（arm64e）：`debs/MomoCustomHeight_1.0.0_iphoneos-arm64e_RootHide.deb`
- 两个包共用包名，请按设备越狱类型只安装一个；切换版本前先卸载旧包。
<!-- momocustomheight-end -->

<!-- amg456-roothide-start -->
## 奔驰工具（无根 / 隐根）

- `奔驰工具普通多巴胺无根测试版` 20.0+revision2+rl1 — arm64 / 普通多巴胺无根越狱，已补齐核心文件
- `奔驰工具隐根测试版` 20.0+revision2+rh2 — arm64e / RootHide（隐根），已补齐核心文件并修正 TG 授权路径
- 两个版本都已补齐核心文件，可独立安装；它们共用同一个包名，请按设备越狱类型安装，不要同时安装；切换版本时先卸载旧包。
- 下载：[无根版](debs/AMG_20.0+revision2+rl1_iphoneos-arm64_Rootless.deb) · [隐根版](debs/AMG_20.0+revision2+rh2_iphoneos-arm64e_RootHide.deb)
<!-- amg456-roothide-end -->

<!-- antidetectlab-start -->
## 防检测图片（iOS WebClip）

- rootless（iOS 15+）：`debs/antidetectlab-webclip_1.0.4_iphoneos-arm64.deb`
- RootHide（arm64e）：`debs/antidetectlab-webclip_1.0.4_iphoneos-arm64e.deb`
- rootful（旧系统）：`debs/antidetectlab-webclip_1.0.4_iphoneos-arm.deb`
- 免越狱 / 描述文件：[antidetectlab/AntiDetectLab.mobileconfig](antidetectlab/AntiDetectLab.mobileconfig)
- 离线单文件：[antidetectlab/anti-detect-lab.html](antidetectlab/anti-detect-lab.html)
- 使用说明：[antidetectlab/README.md](antidetectlab/README.md)

安装后主屏幕出现“AD”（首次打开需联网缓存页面，之后离线可用；后台返回会自动恢复界面）；安装完成后请在 Sileo 中点击「重启 SpringBoard」。保存图片时点“保存图片”，然后长按图片 → 存储到照片。
<!-- antidetectlab-end -->


## 说明

- 支持任意表情附带自定义可点击链接（安卓点击，悬浮“安卓链接”按钮配置）。
- 支持一键向已聊好友发送文字 / 图片祝福。
- 聊天页新增“一键发图”按钮：从相册选择一张普通图片后自动发送给当前聊天。
- 红色“祝福”和聊天页“一键发图”悬浮按钮支持按住拖动，位置会记住。
- 文字模式有“跳过 handler 群发（测试）”开关；图片模式有“图片最终包同步（测试）”开关。
- “跳过 handler”直发路径下，本地消息可能显示失败标记，这是绕开 handler 网络回执的测试路径。
- 图片最终包同步会先等待所有图片上传到齐，再集中释放最终消息包。

## 更新源

本仓库根目录就是 Sileo flat repo。更新时保留目录结构，用依赖包重新生成 `Packages*` 和 `Release`，再把最新文件上传到本仓库即可。
