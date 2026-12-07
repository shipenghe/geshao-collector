# Geshao Collector · v0.1.4

[简体中文](README.md)

Collect track details, audio, and lyrics from supported music websites for your medleys.

The current version supports the QQ Music web player.

**[Download the latest release](https://github.com/shipenghe/geshao-collector/releases/latest)**

## Install

1. Download the `Geshao-Collector-v*.zip` extension under **Assets** on the release page. Extract it and keep the enclosed `Geshao-Collector` folder. **Source code (zip)** is the source archive.
2. Open `chrome://extensions` in desktop Chrome or `edge://extensions` in desktop Edge and enable **Developer mode**.
3. Choose **Load unpacked** and select the folder containing `manifest.json`. You can pin Geshao Collector from the toolbar’s extensions menu.

## Collect a track

1. Open QQ Music from **Find music** and play a song in the web player. Refresh any player tab that was already open before installation.
2. Choose **Collect this track**. The popup shows the track, audio, and lyrics it found and explains reasons such as preview playback, media still loading, unsupported formats, or unreadable sources.
3. Download available audio and transfer it to your phone for local import in Geshao. Use **Copy lyrics** to paste the text into Geshao’s lyric editor. Original line times that match the current track are kept in LRC exports. Other lyrics can be saved as TXT. Lyric times follow the full track, so previews may start later on that timeline.

The extension attempts to read available audio for the current track, up to 32 MiB per file. It validates the audio format and reports protected sources. Audio and lyrics are reported independently. Track details and media stay local to the browser and its downloads.

## Develop

Use Node.js 20 or later. Run `npm ci`, `npm run build`, and `npm test`. To work from source, load the project root. Run `npm run package` to write the installation ZIP to `dist/`.

## More extensions

<table>
  <tr>
    <td><a href="https://github.com/shipenghe/forge-anywhere/blob/main/README.en.md"><img src="https://raw.githubusercontent.com/shipenghe/forge-anywhere/main/docs/forge-anywhere-icon.png" width="56" height="56" alt="Forge Anywhere"></a></td>
    <td><strong><a href="https://github.com/shipenghe/forge-anywhere/blob/main/README.en.md">Forge Anywhere</a></strong><br>Send images, video, and audio from webpages to a Forge or Tusi canvas.</td>
  </tr>
  <tr>
    <td><a href="https://github.com/shipenghe/douzou/blob/main/README.en.md"><img src="https://raw.githubusercontent.com/shipenghe/douzou/main/icons/icon128.png" width="56" height="56" alt="DouZou"></a></td>
    <td><strong><a href="https://github.com/shipenghe/douzou/blob/main/README.en.md">DouZou</a></strong><br>Save images, video, and audio from webpages to your computer.</td>
  </tr>
</table>
