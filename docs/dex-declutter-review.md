# Decluttering review — approval required before removing text

Formatting-only change: separate generation and control labels from their links, split guide movement/power/reset into paragraphs, break the selected-count line before its explanation. Preserve every word, link, image, control and state. The publication guard checks all 5,001 files against pre-spacing commit f4cb402d70175f1a66f6c44c46d6008fe780a82d, ignoring only whitespace.

Proposals (not implemented):
1. Shorten root instruction "Choose a section or use the controls below. Each action opens another GitHub page." to "Choose a section or tap the device controls."
2. Move long entry-list explanation into the guide; retain "Selected X of Y." and direct entry links.
3. Replace duplicate closed/rear-view explanation with short "Tap the device to reopen/return to front." Keep visible pose link and artwork link.
4. Replace duplicate powered-off recovery sentence with concise status, while preserving the power link above and artwork navigation.
5. Consolidate duplicate Back to menu / Main menu links on list states only, preserving one explicit link.
6. In the collapsed guide, remove redundant "Use the guide below to locate mapped hardware." and combine repeated static-navigation/decorative-area explanations. Keep the actual physical mappings and all accessible text alternatives.
7. Consider putting the secondary animated preview in its own collapsed details section (not deletion); preserve it unless approved.

No proposals are applied. Do not remove or shorten content until explicitly approved. Native GitHub desktop/mobile visual review remains pending.

## Approval received

Implemented 2, 3, 5, 6 and 7 only. #6 uses “Find the buttons.” #1 and #4 unchanged. Animated preview stays visible, with both the picture and separate “See my portfolio” link targeting https://shivammahajan.com/. Reduced-motion picture source stays intact. Both links intentionally target the portfolio homepage, not the standalone device route. Live click verification pending. Guard compares all pages against the exact allowed edits. Artwork and button hitboxes remain unchanged. Native visual review and CI pending.

## Further copy review (proposals only)

A. Replace the profile intro's 'I make everything from' with 'I build'; preserve project scope and the Morgan Stanley experience. B. Shorten the root instruction to 'Tap a section or device button.' C. Standardize generation label to 'Switch device' on nested pages. D. Remove repeated 'Powered off' recovery sentence only if approved; keep top power link. E. Use 'Projects' rather than 'Projects — choose an entry' (all sections). F. Mark selected count once using '1 of 18' alongside existing selection label. G. Rename 'Open selected' to 'Open'. H. Rename 'Return to GitHub profile' to 'Profile'. I. Replace 'Find the buttons.' and 'Open reference diagram (not a live view). Numbers mark physical buttons only.' with one clear guide caption. J. Shorten button descriptions while retaining wrap, section/entry, selected page and state semantics. K. Use 'Screen controls' for unmapped devices and avoid lock/unlock terminology on rear views. L. Combine movement/power/reset instructions into brief lines; retain per-device movement details and static endpoint caveat. M. Use consistent section names in guide and menu; retain all entries and factual project descriptions. N. Consider removing redundant introductory 'See my projects' link only with explicit approval; keep portfolio, resume, LinkedIn and email. Do not collapse animation, remove accessible navigation, or change artwork. None of these further proposals are implemented.

## Second approval

Approved B (retain sentence about GitHub pages), C, D, I, L, O, R, T, V, W, Y and Z. On rear-view devices Y uses “Flip to front first.” instead of “Open the device first.” because there is no lid. For devices without hardware, I retains the existing no-numbered-callouts explanation. D removes only the duplicate below-artwork power recovery link; the top power link and actual button remain. O/R/T shorten both guide text and matching tooltips. All other earlier proposals remain pending. The visible animated preview and “See my portfolio” link remain at the portfolio homepage. Full generated page and original artwork checks are required before merging.
