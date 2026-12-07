# Real brand assets and a faithful UI

## Where to look
| What | Where |
|---|---|
| Logo (SVG) | `public/`, `assets/`, `static/`, `brand/`, the favicon source, the marketing or website project, any `*.svg` with "logo", "mark", "icon" or "wordmark" in its name. Failing that, an inline `<svg>` in a header component |
| Logo (PNG) | `public/*icon*.png`, `og.png`, app icons |
| Fonts | `@font-face` in the CSS, `*.woff2` in public or node_modules, `next/font` imports. Use the same family and weights |
| Colours | CSS variables (`--accent`, `--bg`), the Tailwind config, design tokens, a theme file |
| UI structure | the real components: navigation or sidebar, list items, messages, dashboards, cards, tables, buttons, empty states |
| Copy | the website's hero text, product documentation, terminology files, i18n files (which language is public?) |
| Claims | product docs: what the product does and does not do (privacy, AI, availability) |
| Sounds | `public/sounds`, `audio`, notification tones |
| Release | release date, status ("private preview"), CTA URL |

If the code lives elsewhere (for example a GitLab or GitHub repository URL), clone or read it first, using the CLI the project uses.

## Animating the logo
1. Paste the SVG inline into `index.html` (or let a build step inject it) and give each path a class: `lp0`, `lp1`, and so on.
2. Animate per path: draw it (`stroke-dasharray` with `pathLength="1"`), fly it in (`transform` with `transform-box: fill-box`), wipe it in (`clip-path: inset()`), and let its colour or blur fade away.
3. If the parts of the logo "coming together" is the motif, let them do that. Two speech bubbles in a chat logo, for example, slide into each other.
4. Use exactly the colours from the SVG file, and check a still side by side with the original.

## Rebuilding the UI faithfully
- Copy the **real CSS values**: radius, font size, colours, padding, borders. Using the same component names in the HTML keeps it maintainable.
- **Scale:** build the UI at its real size (a window 1280–1600 px wide) and let the camera zoom in on details, instead of making the UI artificially large.
- **Data:** a small cast with real names (from different cultures), initials and avatar colours, realistic times ("9:14 PM"), and conversations that sound like real people ("who's hosting this time?"). Reuse the same cast throughout the video.
- **Life in the UI:** messages arrive one by one, with a typing indicator, a caret that types, a speaker ring that follows the "audio", a badge that appears or a list that fills up. Everything is timed to the music.
- **Perspective:** a window enters at an angle (`ry -18°` to `-6°`) and the camera glides to the detail that supports the sentence on screen at that moment.
- **Lower third:** a mono kicker at the bottom left ("02 · CONTROL MEASURES") plus a two-line sentence. Put the second line, or one word, in the accent colour.
- Show no personal data of real users, and nothing the product does not have yet.
