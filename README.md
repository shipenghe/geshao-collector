# 歌烧素材助手 · v0.1.4

[English](README.en.md)

从支持的音乐网页收集曲目信息、音频和歌词，为制作串烧准备素材。

当前版本支持 QQ 音乐网页播放器。

**[下载最新版](https://github.com/shipenghe/geshao-collector/releases/latest)**

## 安装

1. 在发布页的 **Assets** 中下载 `Geshao-Collector-v*.zip` 安装包，解压并保留里面的 `Geshao-Collector` 文件夹。**Source code (zip)** 是源码包。
2. 在桌面版 Chrome 或 Edge 打开 `chrome://extensions` 或 `edge://extensions`，开启开发者模式。
3. 点击 **加载已解压的扩展程序**，选择包含 `manifest.json` 的文件夹。可从工具栏的扩展菜单固定歌烧素材助手。

## 收集一首歌

1. 从扩展面板的 **找素材** 打开 QQ 音乐，在网页播放器中播放歌曲。安装前已经打开的播放页需要刷新一次。
2. 点击 **收集这首**，查看实际读到的曲目、音频和歌词。遇到试听、尚未加载、格式不支持或无法读取的情况，面板会显示对应原因。
3. 下载已收集的音频，传到手机后在歌烧中选择 **从手机导入**。需要歌词时，使用 **复制歌词**，再到歌烧的歌词编辑器粘贴。能与当前曲目匹配的播放器原始逐行时间会随歌词导出为 LRC，其余歌词可保存为 TXT。歌词时间按原曲计时，试听文件可能从中途开始。

扩展会尝试读取当前播放的可用音频，单文件上限为 32 MiB。它会校验文件格式，遇到受保护的音频时显示提示。曲目信息和收集结果保存在浏览器会话与本地下载中。

## 开发

需要 Node.js 20+。运行 `npm ci`、`npm run build` 和 `npm test`。从源码测试可以直接加载工程根目录；`npm run package` 会在 `dist/` 生成安装 ZIP。

## 其他插件

<table>
  <tr>
    <td><a href="https://github.com/shipenghe/forge-anywhere#readme"><img src="https://raw.githubusercontent.com/shipenghe/forge-anywhere/main/docs/forge-anywhere-icon.png" width="56" height="56" alt="Forge Anywhere"></a></td>
    <td><strong><a href="https://github.com/shipenghe/forge-anywhere#readme">Forge Anywhere</a></strong><br>把网页图片、视频和音频发送到 Forge 或 Tusi 画布。</td>
  </tr>
  <tr>
    <td><a href="https://github.com/shipenghe/douzou#readme"><img src="https://raw.githubusercontent.com/shipenghe/douzou/main/icons/icon128.png" width="56" height="56" alt="兜走 DouZou"></a></td>
    <td><strong><a href="https://github.com/shipenghe/douzou#readme">兜走 DouZou</a></strong><br>把网页图片、视频和音频保存到电脑。</td>
  </tr>
</table>
