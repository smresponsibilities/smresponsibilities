# Approved portfolio → original Dex

Production keeps the original device artwork, crop geometry, row layout, animation and project logos. No optimizer or parallel review tree is included.

Portfolio main is authoritative for the approved roster, identity, DSA statistics and catalog. The profile receiver verifies the signed-in sender's roster snapshot and hashes against public approved Git history, then imports the latest approved main. The original renderer and exact state/pixel oracle must pass before generated changes are pushed. A daily reconciliation and manual workflow dispatch recover missed notifications. No force push.

The existing portfolio Actions secret stays unchanged. After this PR merges, the portfolio sender migration changes its target to profile main. Merge the profile PR before the sender migration PR. Do not delete the old review branch until the sender is switched. Current source has 40 entries and 5,000 states. Future counts are calculated dynamically. Native GitHub browser visual perfection is not certified.
