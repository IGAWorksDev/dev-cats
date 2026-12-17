# 2026 Dev Cats

[한국어](README.md)

A year in review for Claude Code, Codex and Kiro that tells you which cat you are.

![Six animated cat cards](site/og-en.gif)

You get a page that sums up your year, and a cat card decided by your habits. There are 41 cats and 8 coats.

**[Visit the gallery](https://igaworksdev.github.io/dev-cats/en/)** You can also make your own cat there and save it as a Slack emoji, without installing anything.

## Install

You need Node.js.

In a Claude Code chat, enter these one at a time.

```
/plugin marketplace add IGAWorksDev/dev-cats
/plugin install year-in-review@dev-cats
```

For Codex, use a terminal.

```
codex plugin marketplace add IGAWorksDev/dev-cats
codex plugin add year-in-review@dev-cats
```

Start a new session and say "show me my year in review". The page opens in your browser.

For Kiro, skip the plugin and enter two lines in a terminal. The page opens right away. This also works for Claude Code and Codex if you would rather not install anything.

```
git clone https://github.com/IGAWorksDev/dev-cats
node dev-cats/plugins/year-in-review/skills/year-in-review/scripts/year-in-review.js
```

Whichever one you run it from, your Claude Code, Codex and Kiro CLI history is counted together.

## What it reads and what leaves your computer

- **Reads**: the history in `~/.claude`, `~/.codex`, `~/.kiro` and the Kiro CLI data folder, plus git commit dates in the folders you worked in. It only reads and never changes anything.
- **Creates**: one HTML file in your Downloads folder. It holds daily counts, models and kinds of tools. Conversations, commit messages and project names are left out.
- **Sends**: none of your history or numbers. The page cannot connect to anything but the gallery, and your card values leave only when you post to the gallery. If you enter a hidden code, it downloads locked art from the gallery and opens it on your computer. The code itself is never sent.
- **Visit counts**: to count how many people make a review and look at the gallery, opening your page, a shared link or the gallery tells the gallery server once. It sends only a random number for this browser and the kind of page, plus, for your own page, a random number given to each review file and which tools it covers (Claude Code, Codex, Kiro). No name, history, numbers or cat are sent, and the server keeps only daily counts.
- **Shareable link**: **Copy link to this page** puts the numbers after the `#` in the address. The other person's browser draws the page from them, and nothing is sent to or stored on a server. That also means a link you have sent cannot be taken back.

## Posting to the gallery and removing your card

Press **Post to gallery** on your page and a GitHub issue opens with the values filled in. Press the green button at the bottom and your card shows up a few minutes later, under your GitHub username. One card per person.

No GitHub account? Press **Post without GitHub**. You get an automatic name like "Stray Cat 27" and the card shows up right away. Only the card values are sent, and to stop spam your IP address is scrambled and kept for one day. Remove the card from your page in the same browser. If that does not work, tell us the card number in an [issue](https://github.com/IGAWorksDev/dev-cats/issues).

If you posted with GitHub, close the issue to remove your card. The closed issue itself stays on GitHub.

If someone gave you a **hidden code**, enter it on your page to unlock your custom art. Only the one you pick and post is made public, and the rest stay locked. Art can be used only by the first person who posts it. The values left in a closed issue can still open that art, so post only what you are happy to share.

## Questions

**My numbers look low.** Claude Code deletes conversations you have not touched for 30 days. Days used are recovered from traces such as commit dates, but messages and tokens cover only what is left. Ask Claude Code to "set cleanupPeriodDays to 400" and next year you will get the full year.

**I use Kiro and see no tokens.** Kiro does not record tokens, so only messages and tool runs are counted. Reading older Kiro CLI conversations needs Node.js 22.13 or later.

**How are cats and ranks decided?** Each habit gets a score, and the one that stands out most becomes your cat. [The rules are in the gallery](https://igaworksdev.github.io/dev-cats/en/#rule). They are just for fun and say nothing about how good your work is.

**Some cards have Korean on them.** Cards marked CUSTOM are drawn by hand with the text in the picture, so it stays in Korean.

**Can my team have its own gallery?** Fork this repository, change the addresses in [gallery.json](plugins/year-in-review/skills/year-in-review/scripts/gallery.json), create the labels `card` and `posted`, and turn on Issues, Actions and GitHub Pages (from GitHub Actions) in your fork.

## License

The code is [MIT](LICENSE). The font is [Black Han Sans](https://fonts.google.com/specimen/Black+Han+Sans), under the [SIL Open Font License 1.1](licenses/BlackHanSans-OFL.txt).

Made for fun at IGAWorks. Not an official tool of Anthropic, OpenAI or AWS.
