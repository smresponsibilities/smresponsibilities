# Interactive profile Dex handoff

## Scope
Existing biography, links, animated SVG and reduced-motion PNG are preserved. Replace the text-only generation selector with expandable sections for all nine generations plus the authored HGSS remake. No new or recolored drawings.

## Source lock
Source: https://github.com/smresponsibilities/smresponsibilities.github.io/tree/161b14cc05537e2afa258dd4e8a02fa9c2e8fa71/public/generation-device/assets/exported

`dex-assets/source-lock.json` records original Git blob SHA for ten complete open drawings. The copied manifest is provenance and generator input, not a complete standalone package. Layered geometry and rear art stay in the original renderer.

| Generation | Device | Controls | Reference |
| --- | --- | ---: | --- |
| I | Kanto / Red / Blue | 23 | [Game art](https://archives.bulbagarden.net/wiki/File:RG_Pok%C3%A9dex.png) |
| II | Johto / Gold / Silver | 8 | [Game art](https://archives.bulbagarden.net/wiki/File:Pok%C3%A9dex_GSC.png) |
| III | Hoenn / Ruby / Sapphire | 7 | [Game art](https://archives.bulbagarden.net/wiki/File:RSE_Pok%C3%A9dex.png) |
| IV | Sinnoh / Diamond / Pearl | 7 | [Game art](https://archives.bulbagarden.net/wiki/File:DP_Pok%C3%A9dex.png) |
| IV-r | Johto / HeartGold / SoulSilver | 0 | [Game art](https://archives.bulbagarden.net/wiki/File:Pok%C3%A9dex_HGSS_m.png) |
| V | Unova / Black / White | 2 | [Game art](https://archives.bulbagarden.net/wiki/File:Pok%C3%A9dex_BW_art.png) |
| VI | Kalos / X / Y | 0 | [Game art](https://www.pokemon.co.jp/ex/xy/about/04.html) |
| VII | Alola / Sun / Moon | 0 | [Game art](https://archives.bulbagarden.net/wiki/File:0479Rotom-Pok%C3%A9dex.png) |
| VIII | Galar / Sword / Shield | 0 | [Game art](https://archives.bulbagarden.net/wiki/File:Rotom_Phone_SwSh_concept_art.jpg) |
| IX | Paldea / Scarlet / Violet | 0 | [Game art](https://archives.bulbagarden.net/wiki/File:0479Rotom-Phone_SV.png) |

## Interaction
GitHub supports details/summary and links, not embedded stateful JavaScript or SVG internal interaction. Each of the 47 physical control links opens an explicit one-shot demonstration using the portfolio reducer. Thirteen reader shortcuts per device, open/closed, readable view and existing effect links are provided. Subsequent physical and touchscreen actions occur on the website. HGSS is opt-in.

## Dependency and rollout
Website branch: https://github.com/smresponsibilities/smresponsibilities.github.io/tree/feat/github-dex-controls-20261211
Website handoff: https://github.com/smresponsibilities/smresponsibilities.github.io/blob/feat/github-dex-controls-20261211/docs/github-profile/INTERACTION-HANDOFF.md

**Do not merge before the website PR is merged, deployed and verified.** Current production URLs open the renderer but do not yet interpret new query parameters. Test every link and physical action, inspect signed-out GitHub mobile/desktop light/dark rendering, pointer cancellation and reduced motion. No claim of passed CI or live acceptance. Roll back profile first, then website.

## Refresh and verification
- `node scripts/render-dex-gallery.mjs --check` verifies generated README.
- `node scripts/check-dex-assets.mjs` checks exact asset and manifest Git blob hashes and 47 control links.
- To refresh, copy manifest and ten open drawings from the same reviewed portfolio commit, update the lock and regenerate. Do not edit individual artwork independently.

## Portfolio fidelity

The README uses the original artwork, compact generation selector and native expandable previews. All interactions point to the original portfolio homepage renderer at `/#device-heading`, with the appropriate generation query parameters. No custom project shortcuts or share controls. GitHub cannot host the live renderer inline.

## GitHub-native stateful controls

Inspired by https://github.com/timburgan/timburgan and https://github.com/marcizhu/readme-chess. Prefilled issue titles carry an allowlisted action and expected revision. The default-branch workflow validates, applies the original portfolio reducer, overlays the original SVG screen aperture, commits shared state and closes the issue. No portfolio redirect is needed for these controls. Signed-in visitors must submit an issue and refresh; state is shared, not per visitor. Lock blanks the screen rather than animating the shell; motion effects are available on the portfolio only. The issue workflow activates only after merge to the default branch; issues must be enabled and Actions must be allowed to push. Concurrent/stale inputs are rejected, and GitHub concurrency can supersede queued runs. No original asset changes. Source content snapshot: portfolio commit f3b8d9eab4f4a0f136ed4f33184a2a1276f15677.
