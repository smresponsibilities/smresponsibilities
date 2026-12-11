# SM'S DEX navigation evidence and acceptance limits

## Reproduction before the fix

Candidate 81964ea3466a98f11d2a21c874dc3b50082843ba. Real GitHub branch README browser clicks:
- MOVES: rendered 404 at /smresponsibilities/smresponsibilities/blob/fix/profile-spacing-project-logos/smresponsibilities/smresponsibilities/blob/main/dex-play/pages/red/l-1-0-0-on-open.md.
- PROFILE: rendered 404 at the same doubled prefix with red/l-0-0-0-on-open.md.
- Screenshot and network-level HTTP status unavailable in this browser run; rendered 404 is not a captured HTTP response. Other surfaces and controls were not reached.
- Browser run: https://agent.tinyfish.ai/runs/9fdbf95a-45f1-4be5-aa0c-930c9bab1b16

GitHub rewrites root-relative markup paths as repo-relative. The old local fixture also mapped main to candidate, hiding the defect. Fix 60bc9354 uses branch-relative paths and rejects branchless routes in immutable fixture tests.

## Gates and limitations

- Persona tests are local Git snapshot regressions, not real GitHub proof.
- Public profile navigation workflow clicks the candidate tree and blob README, then device states, in Chromium, Firefox and WebKit at desktop/mobile sizes. On main it additionally clicks the real profile and repository README separately. Branch CI cannot certify the unmerged public profile.
- Smoke samples one entry per section/device, one cross-generation edge per device and one active slice per device; all root controls and numbered hardware menu controls are included. Manual full scope expands entries, cross-generation edges and active menu artwork slices.
- Every executed click records start, expected and actual URL, observed HTTP status (null when no matching network response), rendered state and screenshot. A missing screenshot, wrong state or URL fails the job. GitHub rate limits, unavailable browser, and unclassified slices are failures/blockers, never passes.
- The full matrix is not exhaustive over the state graph: inactive decorative slices, every hardware button in every possible selected detail/power/lock state, physical iOS Safari and all cross-generation transitions outside the initial menu remain uncertified. Return-to-profile currently means the branch README anchor, not the public profile URL. The animated preview is intentionally not interactive.
- No merge until candidate browser evidence is reviewed. A successful local regression cannot waive live acceptance.

## First live CI execution

Run 48791237805: Chromium desktop Projects and Chromium mobile About me clicked the correct candidate URL with observed HTTP 200. The rendered-state check hit GitHub Turbo DOM replacement; Firefox desktop encountered a cache revalidation HTTP 304 on a repeat starting page. Neither failure was treated as a certification pass. Screenshots are in the run artifacts. The follow-up test waits for the intended state and fresh connected image, accepts cached 304 for starting pages, and preserves HTTP status even on failures.

## Direct artwork repair (Ribbons previously opened Profile)

The entire open device was a single confirm anchor. Independent slices existed only inside a collapsed experimental guide. The main device is now the actual interactive sliced surface, not a whole-image confirm link. Closed artwork still unlocks as a single target. All 3,200 device pages regenerated in 1905c9a. Run 48794289285 regeneration job passed generator --check and independent geometric state-graph audit: 3,200 device states plus README, 152,598 links, 93,948 slices, 16,092 active slices, zero failures. The live matrix is separate and must not be inferred from this static pass.

Nested browser jobs cover each of the 25 entries in each generation via the actual screen tile, both detail pages, nested back/page controls, selection movement, every registered hardware hotspot from menu and representative list/detail states per section, and ordered cross-generation edges from representative menu/list/detail/lock/power states. All links in every generated state are checked independently by the graph audit. Five device manifests have no established physical key functions (HeartGold, X/Y, Sun/Moon, Sword/Shield, Scarlet/Violet), so their interaction uses screen controls; decorative artwork is not assigned invented hardware actions. Native iPhone Safari and full live matrix certification remain separate gates.

## Mobile visual regression — user screenshot
The sliced primary image has unacceptable white horizontal gaps on iPhone GitHub rendering. Restore one intact image in each open state, remove sliced markup, and remove the misleading whole-image confirm action. Section, entry and hardware control links remain branch-relative. GitHub Markdown cannot reliably support CSS-positioned hotspots. The existing interactive portfolio is linked above the gallery. No claim of direct art hotspot support in GitHub Markdown. Pending live visual confirmation.

## Mobile sliced artwork regression

The iPhone screenshot showed horizontal white gaps and a table border. GitHub Markdown sanitizes inline styles and does not offer control over line-box spacing; SVG-as-image disables embedded link activation. References: https://github.com/github/markup and https://developer.mozilla.org/en-US/docs/Web/SVG/Guides/Linking. The candidate now displays one intact SVG per state, with native GitHub links for navigation and a clearly identified link to the existing interactive portfolio. The exact-art standalone hotspot player is built/tested in a separate workflow artifact; it is not claimed to be deployed at the portfolio URL. Live GitHub browser checks now enforce a single visible primary image, no sliced-image table, preserved aspect ratio, and viewport bounds, with root and nested screenshots. Native in-image hotspots are deliberately not claimed on GitHub; physical iOS Safari remains unverified.

## Raw SVG click regression

Unwrapped img elements are automatically linked to their source by GitHub. Explicitly wrap each intact open device artwork in the verified existing portfolio URL (https://shivammahajan.com/); closed device images continue to unlock the current branch state. This is a launch link, not an in-README hotspot or a deep link into the same state. The separate tested exact-art player is not deployed. Native GitHub text controls preserve the viewing branch. GitHub click acceptance checks the actual image click and destination page content, not merely the anchor. References: https://stackoverflow.com/questions/40625614/is-it-possible-to-disable-the-automatic-linking-of-images-in-github-markdown-ren and https://developer.mozilla.org/en-US/docs/Web/SVG/Guides/Scripting. No raw SVG click target or sliced-art workaround is claimed.
