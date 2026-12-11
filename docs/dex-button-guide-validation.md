# Button guide second-pass verification

All 57 numbered locations (47 hardware controls and 10 main displays) use original manifest coordinates. Guide-only marker positions have been refined; no live artwork layout or slicing coordinates changed.

Geometric source check: crossing leaders 0, obscured markers 0 (previously 1), proximity to unrelated targets 0 (previously 2). CI independently parses the emitted SVG marker/leader coordinates and verifies target identity, bounds, clearance and separation. It also verifies all actual per-state guide links against the independent state oracle and captures the emitted guide SVGs in Chromium at 390px and 960px. These are local browser screenshots, not live GitHub visual certification.

Physical control tooltips now use the same location names as the numbered guide. Lock/power instructions and display navigation text reflect the actual state. No optimization changes to primary artwork.
