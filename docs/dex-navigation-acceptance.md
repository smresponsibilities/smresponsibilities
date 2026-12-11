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
