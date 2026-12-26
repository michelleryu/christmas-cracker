# Christmas Cracker · 圣诞拉炮

[简体中文](README.md) · [Publishing guide](PUBLISH.md#publish-on-github-pages) · [Third-party notices](THIRD_PARTY_NOTICES.md)

![A green Christmas cracker with gold holly leaves and red ribbons](assets/cover.svg)

Pull the paper cracker across a candlelit dinner table. Out pop a paper crown that never quite fits, a joke on a rolled slip of paper, and a mini-game. Open a prize to read your letter, then wrap a cracker to send back.

**The game interface is in Simplified Chinese.** Play solo or share a touchscreen with a friend. The artwork, sounds, card data and Three.js runtime fit in a single HTML file. No account, app installation or backend is required.

## Play

- **Online** — Visit the website in the repository’s **About** section if configured, or open the published site under **Deployments → github-pages**.
- **Offline** — Choose **Code → Download ZIP**, extract it and open `docs/index.html` in a browser. If a chat app shows a static preview, open the file in your system browser.

| Goal | How to play |
| --- | --- |
| Pull the cracker | Tap to light the candles. Drag an end outward or hold Space. Two people can each grab an end on the same touchscreen. |
| Unwrap a prize | Choose the crown, the joke or the game. Select 关闭 (Close) or press Esc to read the letter. |
| Try another game | Select 换个游戏 (Switch game) to try putting, catching, whack-a-sprout, stacking, running and matching pairs. |
| Search the table | Start with the three candles. Tap the discovery counter for hints. Find all eight surprises to unlock a golden cracker and fireworks. |

The joke stays open when you rotate your phone. A paper version supports the prizes, games, letters and replies on devices without WebGL. Table exploration, two-player pulling and fireworks require the 3D scene.

## Send a card

1. Open the envelope or select 回赠一份 (Send one back). Add a recipient, a signature and a note. Pick a wrapper and optionally describe an interest.
2. Select 装填拉炮 (Fill), preview the joke and try the game. Select 封好贺卡 (Seal).
3. On a hosted site, select 复制链接 (Copy link) and share the **entire URL**. Offline, select 保存独立 HTML 贺卡 (Save HTML) or send the code for your friend to enter in the envelope menu.

The site address opens a public example. A personalized URL includes the card after `#c-`. Removing the fragment reveals the example again. If a messaging app truncates the link, share the code or the standalone file.

**Privacy** — Anyone with the URL, code or file can read the card. Keep sensitive details out of cards and personal links out of public issues. By default, the browser uses seven wrappers and 30 interest themes. The original interest field is omitted from the card, though the generated text may reflect it. On compatible hosts, opting into AI generation sends names, interests and related prompts to that host. Read-aloud support depends on the device and host.

## Build and test

Run these commands from the repository root with Node.js 24. No npm install is needed.

```sh
node build.mjs
node --test test/*.test.mjs
node test/preview.mjs
```

Open the local URL printed by the last command. Use `/` to play, `/check` for the main browser suite and `/check?slip` for rotation and WebGL interruption. Preview the fallback modes at `/paper` and `/no-webgl`. Stop the server with Ctrl+C.

| Path | Purpose |
| --- | --- |
| `src/shell.html` | Layout, paper mode and public sample in `giftData` |
| `src/content.js` · `src/app.js` | Themes, wrapping, share codes, controls and export |
| `src/scene.js` · `src/toys.js` · `src/sound.js` | 3D table, six games and synthesized Web Audio |
| `vendor/` | Bundled Three.js r160 and its license |
| `docs/index.html` | Generated standalone page for GitHub Pages |

Edit the sources in `src/`, rebuild, and commit the generated `docs/index.html` with your changes. GitHub Pages serves `/docs` on `main`. See [publishing and troubleshooting](PUBLISH.md#publish-on-github-pages).

Issues and improvements are welcome. For display bugs, include your browser, viewport size, orientation and steps to reproduce. Redact names, notes and card codes.

## License and credits

No open-source license has been selected for the project code yet. See [third-party notices](THIRD_PARTY_NOTICES.md) for the runtime and music credits.
