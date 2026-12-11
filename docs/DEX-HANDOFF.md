# Clickable Pokédex — GitHub-native navigation

## References and tradeoff
- https://blog.jse.li/posts/markdown/ — responsive sliced image controls.
- https://devpost.com/software/github-readme-chess — clickable board, backend redirect and repository commits.
- https://github.com/marcizhu/readme-chess — issue-based approach, rejected.
- https://developer.mozilla.org/en-US/docs/Web/SVG/Guides/Scripting — SVG images are non-interactive internally.

This implementation uses linked SVG crops instead of SVG-internal event handlers. Every press chooses a deterministic, pre-rendered next GitHub Markdown state, rather than opening an issue or changing globally shared state. The state is in the URL. It does navigate to another GitHub file page; it does not claim to be an in-place JS renderer. It avoids backend credentials, image cache invalidation, and public repository writes per click.

## Source and behavior
The ten original open art blobs and manifest are unchanged; cropped derivatives preserve original coordinate geometry. The content and reducer are copied from the portfolio. Menu selection resets the irrelevant item index, and the static closed view blanks the screen rather than animating mechanical parts. The side display is a static dark backing. Device effects and actual drag gestures still require the portfolio. Screen rows are individually clickable; all 47 physical controls are bound from the manifest. Generation changes preserve the selected state. The original portfolio is always available separately.

## Generation
Run node scripts/build-dex-nav.mjs then node scripts/build-dex-nav.mjs --check and node scripts/check-dex-assets.mjs. The draft-only workflow builds and commits the generated pages on its own branch, without touching main. GitHub desktop/mobile visual acceptance and actual pointer testing remain necessary; static graph validation is not browser certification.

## Mobile clipping correction

The previous Kanto state used 188 slices over 31 rows. Thin rows inherit GitHub line-box height, and rounded widths can cause wrapping. The default display is now one complete, state-specific SVG at responsive width, with screen and hardware actions immediately beneath. The individual-hitbox mode remains available in a clearly labeled disclosure, with a single-cell table and 94% row budget. This is a deliberate visual-fidelity fallback, not a claim of seamless in-art controls. Browser checks test complete-view aspect ratio and clipping in Chromium and WebKit at 320, 375, 390, 430, 768 and 1024 px, using local GitHub-like CSS; screenshots are uploaded. Actual GitHub client rendering remains a separate acceptance gate.

## GitHub-only control navigation

Removed the external Full-motion portfolio link from every generated state and the main gallery. The full device image is explicitly linked to a local state (unlock, power on, confirm, or next detail page) so GitHub cannot auto-link it to the raw SVG. Decorative slices link back to the current state rather than opening raw images. Generation, hardware, screen and reset actions use local Markdown files. A generator gate rejects external URLs in every state and gallery, and browser smoke checks require a local primary action. This does not turn a GitHub README into a JavaScript app; controls still navigate between GitHub state pages. The separate general portfolio link outside SM'S DEX is preserved.

## Actual GitHub acceptance

The live browser test visits the immutable commit on github.com, rather than using synthetic Markdown CSS. It checks the complete SVG, project navigation, detail-page progression, generation switching and reset on Chromium and WebKit at 375, 430 and 1024px. Every action must stay on the same repository and commit. Screenshots and per-case results are retained on success or failure. This workflow runs on the draft branch only; HTTP/rate-limit failures are reported as blockers, not successful acceptance.

## Original animation and deeper acceptance

The profile has a motion preview immediately after the device gallery. Draft CI checks out the pinned original portfolio renderer, drives actual slider mouse drags, short drags, open/close buttons, keyboard slider, power and screen selection on every device, and clicks all 47 physical controls. The GIF is assembled from real browser frames, not generated imagery. Closed complete-view art uses screenshots of the actual original closed/locked renderer (native GitHub still advances via links, not draggable JavaScript). The sliced experimental mode is hidden when closed. Prior live run 48758119430 passed Chromium at three widths, but failed all three WebKit cases due to image visibility/DOM detachment. Revised live checks wait for a visible decoded image and cover lock, unlock and power; results remain pending until rerun. Reduced-motion fallback uses the original preview PNG. No changes to portfolio main or profile main.

## Capture checkpoint

Run 48759707373 successfully exercised all 47 native physical clicks and all ten desktop slider/open/close journeys, producing 220 real renderer frames. GIF encoding then failed because ffmpeg was absent from the runner; explicitly install the encoder and retain frames in the artifact. Run 48759512376 passed four of six actual GitHub browser configurations; two WebKit failures involved image measurement during DOM replacement. Measure the visible image and its article atomically before asserting containment; this is not a waiver of rendering acceptance.

## Human-readable control annotations

Every linked physical control, screen row and utility action now carries a descriptive title. Each generation has a separate numbered original-art diagram with collision-avoiding callout badges and a matching legend, including all 47 authored hardware controls and ten screen references. Descriptions are based on the reducer, not guessed hardware behavior. The main device art is unchanged. The guide is available without hover on mobile; native GitHub title rendering is subject to GitHub sanitization and client support. The screenshot/gesture GIF remains below the interactive area.

## First-visit UX

The default screen now uses five familiar portfolio labels instead of requiring Pokémon vocabulary. List pages expose every entry as a direct named link; detail pages offer description/facts and a clear way back. Closed and powered-off states explicitly explain how to resume. The complete artwork and GIF remain separate from the numbered guide. Repeated hardware links, directional buttons and the sliced experimental layout move inside the collapsed advanced guide, where each numbered hardware label is a real state link when available. No external links are introduced. Real GitHub browser checks assert first-visit links are visible, expand/collapse the guide, and exercise projects, detail pages, generation switching, power and lock. This is not evidence of usability testing with actual unrelated visitors; it is a deterministic first-visit check.
