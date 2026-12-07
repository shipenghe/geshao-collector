# Geshao Collector · v0.1.1

[简体中文](README.md)

Collect track details, audio, and lyrics from supported music websites for your medleys.

The current version supports the QQ Music web player.

## Install

1. Extract `Geshao-Collector-v0.1.1.zip` and keep the enclosed `Geshao-Collector` folder.
2. Open `chrome://extensions` in desktop Chrome or `edge://extensions` in desktop Edge and enable **Developer mode**.
3. Choose **Load unpacked** and select the folder containing `manifest.json`. You can pin Geshao Collector from the toolbar’s extensions menu.

## Collect a track

1. Open QQ Music from **Find music** and play a song in the web player. Refresh any player tab that was already open before installation.
2. Choose **Collect this track**. The popup shows the track, audio, and lyrics it found and explains reasons such as preview playback, media still loading, unsupported formats, or unreadable sources.
3. Download available audio and transfer it to your phone for local import in Geshao. Use **Copy lyrics** to paste the text into Geshao’s lyric editor. You can also save lyrics as TXT, or as LRC when their original line timestamps are available.

The extension attempts to read available audio for the current track, up to 32 MiB per file. It validates the audio format and reports protected sources. Audio and lyrics are reported independently. Track details and media stay local to the browser and its downloads.

## Develop

Use Node.js 20 or later. Run `npm ci`, `npm run build`, and `npm test`. To work from source, load the project root. Run `npm run package` to write the installation ZIP to `dist/`.
