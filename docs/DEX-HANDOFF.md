# Pokédex profile handoff

## Source
Original ten open SVGs and exported manifest are pinned in dex-assets/source-lock.json. The content snapshot in scripts/dex-content.mjs comes from portfolio commit f3b8d9eab4f4a0f136ed4f33184a2a1276f15677. No artwork was regenerated or edited.

## Native interaction
The README uses native details/summary for generation selection, image-based open/close, section selection, entry descriptions and facts. These interactions stay on the same page; no issue creation, backend, login requirement, redirect, global shared state or GitHub Actions runtime. All five portfolio sections and 25 bundled entries are present per generation. The first generation opens by default. Independent disclosure states can stay open together; this is not the portfolio's arbitrary reducer or animated mechanical controls. The full original interactive renderer remains an optional separate link per generation.

The previous issue-driven workflow and state files are removed, not disabled. No public workflow can mutate README state in response to these controls.

## References
- https://docs.github.com/en/get-started/writing-on-github/working-with-advanced-formatting/organizing-information-with-collapsed-sections
- https://github.com/marcizhu/readme-chess (uses submitted issues; rejected for this requirement)
- https://blog.jse.li/posts/markdown/ (sliced-image links and backend redirects; shared state and caching)
- https://github.com/qvd808/readme-onclick-animation (redirect and Camo-based image changes; best-effort caching)

## Verification
Run node scripts/render-dex-gallery.mjs --check and node scripts/check-dex-assets.mjs. Verify real GitHub rendering with keyboard and mobile taps before merging. No issue-dependent deployment prerequisite. Full physical control behavior is only on the portfolio.
