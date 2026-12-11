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
