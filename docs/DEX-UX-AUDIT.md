# Pokédex UX audit — 2026-12-11

**Verdict: HOLD both draft PRs.** No merge. Audit scores are expert simulations, not human participant results. Browser measurements are scripted journeys, not human discovery times.

## Evidence and implementation

Baseline profile: `720130b94560d07c4b6acc3963aca2d02ce1e552`. Tested layout: `b0d78620fe44cf51e88c5e4d1eac366ed88573cf`. Latest compact copy: `41b03c7e2eb1591aed58d30cb1387477580a2788`.

- Direct professional projects moved before the device. Primary Projects link and hero both navigate to the GitHub project section. Plain-language menu before artwork, optional generation switch, existing hardware help, opt-in GIF, retained static reduced-motion alternative. All 10 devices and original 47-control mappings retained; no reducer replacement.
- Root-only generator adjustment; individual state pages retain existing controls. Portfolio homepage puts View projects before Resume; no artwork or native reducer changes.
- GitHub README links navigate between pre-rendered Markdown states, not an in-place application. Actual native drag/effects are website features. Direct-hitbox experimental layout may gap or clip. Native text equivalent remains.
- Original profile main remains unchanged. Live testing used immutable GitHub blob preview, not a merged profile page. Live browser service unavailable (credits); GitHub CI performed real browser journeys instead.
- Earlier generator checks (assets, determinism, local responsive) passed, but publication step failed due to concurrent branch advancement. Static integrity passed on compact copy: [48766185616](https://github.com/smresponsibilities/smresponsibilities/actions/runs/48766185616).

## 10 simulated personas

Rubric: clarity 25, discoverability 25, control/recovery 20, accessibility 20, delight 10. Scores are judgments based on source and browser evidence, not empirical user ratings. Clicks and time are measured scripted navigation from README to first relevant state (not full project detail), on Chromium in [green run 48765593825](https://github.com/smresponsibilities/smresponsibilities/actions/runs/48765593825). All ten cases were fresh contexts before and after.

| Persona | Before → after score | Clicks | Machine ms | Main behavior / risk |
|---|---:|---:|---:|---|
| Technical recruiter | 60 → 90 | 1 → 1 | 2042 → 3313 | Work now visible without playing; baseline scroll high, after low. |
| Hiring manager | 67 → 86 | 1 → 1 | 2891 → 1638 | Work experience labeled; deeper evidence still requires navigation. |
| Nontechnical HR | 54 → 85 | 1 → 1 | 1516 → 1960 | Identity/projects before jargon; About me direct. |
| Senior engineer | 75 → 87 | 1 → 1 | 2313 → 1451 | Clear project route, original engineering preserved; expects implementation links. |
| Pokémon fan | 84 → 82 | 1 → 2 | 1642 → 2124 | Generation IX task; one extra disclosure, artwork later; actual native gestures not in README. |
| Casual visitor | 66 → 83 | 1 → 1 | 3055 → 1450 | Clear entry, no forced decisions; possible page-transition confusion. |
| Impatient mobile | 47 → 77 | 1 → 1 | 1349 → 2320 | 390px screenshot: project heading above fold, first project clipped; compact copy addresses this but latest matrix mixed. |
| Accessibility | 50 → 73 | 1 → 1 | 1357 → 1731 | Focused named Projects link + Enter, reduced-motion context; no full tab order or real AT certification. |
| New GitHub user | 52 → 79 | 1 → 1 | 2602 → 2335 | About me link before art; GitHub file chrome and page changes remain confusing. |
| Collaborator | 66 → 84 | 1 → 1 | 1863 → 1677 | Developer Dex named path; repository evidence direct from professional area. |

Provisional mean 83/100 rounded. Risks are qualitative, not measured abandonment. First impression model: 5s identity; 10s scan work; 15s select project; 30s explore device; 60s alternate devices/help. These are design targets, not human dwell-time results. Professional heading desktop y2545 → 679; 390px mobile y2412 → 795. Desktop full page 2976 → 2283px; mobile 3011 → 2523px. Creative artwork moves down. Compact copy desktop heading y631 on latest Chromium, but no full latest green matrix.

## Alternatives

[Recruiter-first](ux-prototypes/recruiter-first.md): quickest professional scan; reduced creative presence. [Device-first](ux-prototypes/device-first.md): memorable, but delays work and forces choices. [Progressive disclosure](ux-prototypes/progressive-disclosure.md): preserves depth and reduces initial load. [Guided first visit](ux-prototypes/guided-first-visit.md): clear action, but instruction competes with work. [Balanced](ux-prototypes/balanced.md): chosen, direct work and a visible optional device. All five committed using original art and state links; comparison is source/heuristic-based, not five completed browser tests.

## Acceptance status

- [Green three-engine persona run](https://github.com/smresponsibilities/smresponsibilities/actions/runs/48765593825): Chromium, Firefox, WebKit 20/20 each (60 contexts).
- [Latest compact-copy run](https://github.com/smresponsibilities/smresponsibilities/actions/runs/48766176161): WebKit 20/20, Chromium 19/20, Firefox 11/20. Chromium state render timeout; Firefox timeouts and HTTP 403. Failures retained; not merge-ready.
- [Latest portfolio controls](https://github.com/smresponsibilities/smresponsibilities.github.io/actions/runs/48765908785): 47 descriptive hover, keyboard, pointer, touch and deep-link checks each; 8 effects; 10 desktop/mobile views, screen navigation and pointer cancellation pass in native Chromium. Separate touch-slider workflow step fails waiting for PRODUCTIVITY CALLER row. No full gesture certification, no all-control live GitHub three-engine certification.
- Earlier live GitHub all-device matrix had render/WebKit failures. No false conversion to pass.
- Screenshot archives: [Chromium](https://github.com/smresponsibilities/smresponsibilities/actions/runs/48765593825/artifacts/16512397169), [Firefox](https://github.com/smresponsibilities/smresponsibilities/actions/runs/48765593825/artifacts/16512731503), [WebKit](https://github.com/smresponsibilities/smresponsibilities/actions/runs/48765593825/artifacts/16513362061). Each contains recorded before/after screens and results.
- Remaining release gates: latest full three-engine pass; diagnose native touch sequence failure; actual GitHub profile shell review; full keyboard/tab and screen reader; touch targets, annotation and GIF behavior; all ten devices/all controls end-to-end on actual GitHub. No approval or merge.

## Research register — 47 references

Sources were reviewed through search results and selected direct pages/repository inspection; not all were full-text audited. Standards and platform documentation are authoritative for their own constraints; design guidance supports decisions, not predicted performance; community examples and Reddit are qualitative. No claim that a particular recruiter reads for precisely 15 seconds.

| Reference | Applied finding |
|---|---|
| [NN/g: Progressive disclosure](https://www.nngroup.com/articles/progressive-disclosure/) | Keep alternate devices and hardware legend optional. |
| [NN/g: Minimize cognitive load](https://www.nngroup.com/articles/minimize-cognitive-load/) | Remove upfront generation decision. |
| [NN/g: Four principles to reduce cognitive load](https://www.nngroup.com/articles/4-principles-reduce-cognitive-load/) | Prioritize semantic hierarchy over simultaneous features. |
| [NN/g: Ten usability heuristics](https://www.nngroup.com/articles/ten-usability-heuristics/) | Visible state, familiar language, recovery, consistency. |
| [NN/g: Complex applications](https://www.nngroup.com/articles/usability-heuristics-complex-applications/) | Keep advanced controls without forcing novice training. |
| [NN/g: Homepage principles](https://www.nngroup.com/articles/homepage-design-principles/) | State professional identity and purpose immediately. |
| [NN/g: Information scent](https://www.nngroup.com/articles/information-scent/) | Use named destinations rather than cryptic symbols alone. |
| [NN/g: Help and documentation](https://www.nngroup.com/articles/help-and-documentation/) | Place task-specific help next to controls. |
| [NN/g: Onboarding tutorials](https://www.nngroup.com/articles/onboarding-tutorials/) | Avoid mandatory tutorial. |
| [NN/g: Tooltip guidelines](https://www.nngroup.com/articles/tooltip-guidelines/) | Hints supplement visible labels, never replace them. |
| [NN/g: Three-click rule](https://www.nngroup.com/articles/3-click-rule/) | Measure successful task completion, not arbitrary click maximum. |
| [NN/g: Touch targets](https://www.nngroup.com/articles/touch-target-size/) | Small hardware slices need usable text equivalents. |
| [NN/g: Homepage links](https://www.nngroup.com/articles/homepage-links/) | Provide direct links to key destinations. |
| [NN/g: Mobile navigation](https://www.nngroup.com/articles/find-navigation-mobile-even-hamburger/) | Keep essential destinations visible. |
| [NN/g: Desktop navigation](https://www.nngroup.com/articles/find-navigation-desktop-not-hamburger/) | Do not hide primary navigation. |
| [NN/g: F-shaped reading pattern](https://www.nngroup.com/articles/f-shaped-pattern-reading-web-content/) | Front-load words with professional meaning. |
| [NN/g: Text scanning patterns](https://www.nngroup.com/articles/text-scanning-patterns-eyetracking/) | Use short headings and project summaries. |
| [NN/g: Recognition versus recall](https://www.nngroup.com/articles/recognition-and-recall/) | Don't require memorizing Pokémon button mappings. |
| [NN/g: Format-based navigation](https://www.nngroup.com/articles/format-based-navigation/) | Name content rather than format. |
| [W3C: WCAG 2.2](https://www.w3.org/TR/wcag/) | Use keyboard equivalents, target size and motion checks. |
| [W3C: Pause, stop, hide](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide) | Place looping animation behind opt-in disclosure; verify behavior. |
| [W3C: What's new in WCAG 2.2](https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/) | Assess target size and focus visibility. |
| [W3C: Disclosure pattern](https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/) | Use native disclosure for optional complexity. |
| [MDN: prefers-reduced-motion](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/%40media/prefers-reduced-motion) | Retain static alternative; client behavior needs verification. |
| [MDN: SVG as image](https://developer.mozilla.org/en-US/docs/Web/SVG/Guides/SVG_as_an_image) | Image SVG does not provide a general JavaScript UI. |
| [MDN: img](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/img) | Meaningful alt text and explicit image purpose. |
| [GitHub: About READMEs](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-readmes) | Work within native rendering. |
| [GitHub: Collapsed sections](https://docs.github.com/en/get-started/writing-on-github/working-with-advanced-formatting/organizing-information-with-collapsed-sections) | Use supported details/summary. |
| [GitHub Flavored Markdown specification](https://github.github.com/gfm/) | Account for HTML filtering and GitHub rendering. |
| [GitHub: Profile README](https://docs.github.com/en/account-and-profile/how-tos/profile-customization/managing-your-profile-readme) | Profile shell is distinct from a file preview. |
| [GitHub: Enhance resume](https://docs.github.com/en/account-and-profile/tutorials/using-your-github-profile-to-enhance-your-resume) | Make work samples easy to access. |
| [Leonardo Montini: Four GitHub README games](https://leonardomontini.dev/4-github-games-readme-profiles/) | Examples of state-link and issue-based interaction; not proof of in-place JS. |
| [Tim Burgan: README chess](https://github.com/timburgan/timburgan) | Actual repo: links communicate playable choices. |
| [Marcizhu: profile README](https://github.com/marcizhu/marcizhu) | Community participation through GitHub-native actions. |
| [DoubleGremlin: profile README](https://github.com/DoubleGremlin181/DoubleGremlin181) | Shared interaction example; distinguish from private device state. |
| [Devpost: GitHub README Chess](https://devpost.com/software/github-readme-chess) | Backend redirect/commit architecture, not executable README UI. |
| [Bruno Simon: interactive portfolio](https://bruno-simon.com/) | Actual site: controls categorized by input and reset/unstuck affordance. |
| [Brittany Chiang: portfolio](https://brittanychiang.com/) | Actual site: clear role and direct work navigation. |
| [Awesome GitHub Profile README](https://github.com/abhisheknaiidu/awesome-github-profile-readme) | Discovery gallery, not user-study evidence. |
| [Bulbapedia: Pokédex](https://bulbapedia.bulbagarden.net/wiki/Pok%C3%A9dex) | Preserve generation-specific hardware identity. |
| [Bulbapedia: Pokédex entry](https://bulbapedia.bulbagarden.net/wiki/Pok%C3%A9dex_entry) | Separate entries from physical device navigation. |
| [Bulbapedia: Rotom Dex](https://bulbapedia.bulbagarden.net/wiki/Pokedex_Rotom) | Distinct device design, not reason to force a generation choice. |
| [Reddit: Are recruiters looking at GitHub?](https://www.reddit.com/r/cscareerquestions/comments/1btmeqx/are_recruiters_even_looking_at_my_github_or/) | Anecdotal recruiter variability; do not assume deep exploration. |
| [Reddit: Hiring manager portfolio expectations](https://www.reddit.com/r/webdev/comments/1sf7jrm/what_do_hiring_managers_look_for_in_portfolio/) | Anecdotal demand for clear demos and project evidence. |
| [Reddit: Do recruiters actually look?](https://www.reddit.com/r/developersIndia/comments/1xqbq51/got_laid_off_4_months_back_do_recruiters_actually/) | Anecdotal limits on reviewer attention. |
| [Reddit: README project inspection](https://www.reddit.com/r/developersIndia/comments/1wi92uq/do_recruiters_see_project_on_github_like_readme/) | Anecdotal reason to make summaries self-contained. |
| [Reddit: React portfolio discussion](https://www.reddit.com/r/react/comments/1m51efn) | Community feedback is qualitative, not representative. |

The sliced-image tutorial linked from the previous handoff (jse.li) was inaccessible in this research pass and is not counted. 
