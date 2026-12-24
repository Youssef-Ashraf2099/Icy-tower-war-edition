---
name: game-ui-design
description: Design, build, critique, and polish UI/UX for the RTS strategy game (RmlUi + Raylib/OpenGL). Use this skill whenever the task touches any screen, panel, HUD, menu, tooltip, button, icon, font, color, animation, or sound feedback in the game, or when the user says the UI feels cheap, flat, empty, cluttered, or not "premium". Use it even if the user only says "fix this screen" or "make it better". Always follow its token rules and critique loop before and after editing any .rml or .rcss file.
---

# Game UI Design (RmlUi, strategy game)

Goal: UI that reads as a premium shipped strategy game (references: Hearts of Iron IV, Civilization VI, Stellaris, Humankind, Frostpunk). Premium = hierarchy + depth + motion + feedback + sound. Not more widgets.

## Hard rules

1. **Tokens only.** All colors, spacing, radii, shadows, glows, font sizes, durations live in `tokens.rcss` (create if missing). Never hardcode a hex, px padding, or duration inside a panel file. If a needed value is missing, add a token first, then use it.
2. **Type scale: max 3 sizes + 1 numeric display size.** Label (small, dim), body, title. Key numbers use bold + bright. Labels use dim. Never same weight for label and value.
3. **Spacing scale: 4 / 8 / 16 / 24 / 32 only.**
4. **One primary action per panel.** Strongest color, largest. Everything else secondary (outline/ghost). Destructive actions (declare war, sever ties) use danger style and sit apart.
5. **Every interactive element has 5 states:** default, hover, pressed, disabled, focused. Disabled shows *why* in tooltip.
6. **Every action gives feedback:** animation (150-250 ms, ease-out) + sound cue (hover, click, confirm, deny). If no sound hook exists, add a call to the audio system and flag it.
7. **Every number has a tooltip** with source breakdown (base, modifiers, per-second) and cause of change.
8. **No dead space.** Empty panel = bad. Provide empty state: icon + one-line hint + action, or fill with useful content (log, preview, history).
9. **No wall of text.** Max ~2 short lines per card description. Move detail to tooltip or expandable.
10. **Icon + visual before text.** Cards get icon or preview art, progress/level indicator, and cost chips with resource icons. Not text only.
11. **One art direction.** Map layer, HUD, and icons must feel like the same game. Flag clashes (e.g. toy-soldier models vs sci-fi HUD) and propose a bridge: shared palette, shared outline/glow style, or restyle one side.

## Hierarchy and layout checklist

- Squint test: blur the screenshot mentally. Can you still see the primary focus, then secondary, then tertiary?
- Group related info in labeled sections with consistent header style.
- Align to a grid. Same padding on all panels of same level.
- Use contrast and size to rank, not just color.
- Density target: strategy games are dense, but scannable. Use grouping, dividers, and dimming for low-priority data.
- Resource bar: icon + value (large, bold) + rate (small, green/red by sign). Highlight on change (flash), count-up animation.
- Map: labels need contrast (halo/outline or backing plate), scale with zoom, hide at low priority. Country fill uses low-saturation tint with clear border lines, not muddy pastel over terrain.

## Depth and polish (cheap wins, add in this order)

1. Sound on click/hover/confirm/deny.
2. Hover + pressed states with scale/brightness transition.
3. Panel open/close slide+fade.
4. Resource change flash + count-up.
5. Panel layering: subtle gradient, inner shadow, 1px highlight on top edge, soft outer shadow, optional glow on primary.
6. Portraits/preview art with frame, vignette.
7. Progress bars with gradient fill, tick marks, animated fill.
8. Tooltips with fade-in delay (~300 ms), anchored, consistent style.

RmlUi supports `transition`, `animation`/`@keyframes`, `decorator` (gradients, ninepatch, image), `box-shadow` and `filter` (drop-shadow, blur) in RCSS. Prefer these before writing custom Raylib drawing. Check RmlUi version for supported properties before using one.

## Critique loop (run every UI task)

1. **Capture** screenshot of target screen (or ask user for it). Note resolution.
2. **Score 1-5** each: hierarchy, readability, consistency (tokens), feedback/motion, density balance, visual identity, empty/edge states.
3. **List top 3 fixes** ranked by impact over effort. Name file + selector for each.
4. **Change only those 3.** Surgical edits. Do not restyle the whole screen unless asked.
5. **Re-capture**, re-score, report before/after in a few lines.
6. Stop. Do not keep adding polish. Ask user what next.

If a screenshot cannot be taken, say so and reason from the RML/RCSS source, and mark conclusions as unverified.

## Per-screen intent (apply when relevant)

- **Diplomacy:** big leader portrait + relation meters at left. Center = conversation/log, never empty (history of messages, events, shared actions). Right = accords grouped (Trade / Security / Hostile) with 1 recommended accord highlighted. Show effect preview (+/- numbers with icons) and acceptance chance. Hostile options in danger style, separated.
- **Homeland / Industry:** cards with icon/building art, level, count, output chip, cost chips, progress or "next upgrade" hint. Primary CTA only on affordable/most-useful cards; unaffordable shows missing resource in red. Sort or filter control.
- **Top bar:** large icons, bold values, colored rate, tooltips, warning pulse when negative or near cap.
- **Map HUD:** selection state clear, contextual actions near selection, minimap or overview, alerts feed.

## Anti-patterns (reject on sight)

- Identical-weight buttons side by side.
- Giant empty panel.
- Text-only card grids.
- Tiny numbers, low-contrast labels.
- Hardcoded colors or spacing.
- New panel with only a default state.
- Animation over 300 ms on frequent actions.
- Adding features when the problem is hierarchy.
- Vague changes ("make it premium"). Always name the concrete change and why.

## Output format when reporting

- What changed (files, selectors).
- Which rule/principle each change serves.
- Before/after scores.
- Anything blocked (missing audio hook, missing asset, RmlUi limitation) and the smallest fix.

## When user gives vague goal

Convert to one concrete, testable goal for this pass. Example: "Diplomacy: portrait larger, one accord highlighted, center panel shows message log." Confirm scope in one line, then do it. One goal per pass.