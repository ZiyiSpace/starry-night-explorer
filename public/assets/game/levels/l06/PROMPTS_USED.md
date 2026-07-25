# L06 · 设计星系 — prompts used

All raster art was generated with the built-in image generator, then
deterministically chroma-keyed, nearest-neighbor resized, sliced, assembled, and
validated. Transparent source plates use solid `#FF00FF`. No runtime code or
formal `expectedPath` file was touched.

Shared art direction: polished 2D pixel art; crisp stepped silhouettes and
intentional pixel clusters; deep-space navy, cyan trajectory light, gold focus
light, coral danger accents, restrained violet nebula; no text, numerals,
logos, UI copy, smooth vector edges, blur, or painterly gradients.

## Background — far

Exact 16:9 opaque deep-space background for the educational level “Design a
Galaxy”. A sparse navy starfield and violet-blue nebula arcs frame the outer
edges; a subtle scientific grid and a wide calm central laboratory corridor
remain readable. No planets, satellites, interactive nodes, labels, or UI.

## Background — mid

Transparent midground plate only: broken cyan orbital construction rings,
small scientific lattice fragments, and distant laboratory rails positioned
around the outer thirds. Keep the center open. Solid `#FF00FF` background; no
starfield or interactive objects.

## Background — near

Transparent foreground plate only: cropped navy spacecraft/laboratory braces
entering from the lower corners, cyan light strips, tiny gold fasteners. Never
enclose or obstruct the central experiment area. Solid `#FF00FF` background.

## Background — fx-mask

Transparent emissive mask only: cyan laboratory glints, a few gold alignment
lights, and restrained violet energy sparks matching the mid/near geometry.
Flat light shapes, no shaded scenery, on solid `#FF00FF`.

## Central bodies

One row of three isolated bodies in exact order: cratered rocky body,
blue-green terrestrial body, hot gold-orange gas giant. Matching apparent
diameter, center, light direction, outline weight, and 60–72% cell occupancy.
No rings, satellites, labels, or scenery; solid `#FF00FF`.

## Satellites

Clean 3×4 row-major sheet. Row 1: the same compact rocky-body probe in four
subtle antenna/light idle phases. Row 2: the same terrestrial research
satellite with cyan solar panels in four idle phases. Row 3: the same giant-
planet thermal probe with gold side pods in four idle phases. Identity,
orientation, scale, and anchor stay locked within each row; solid `#FF00FF`.

## Experiment instruments

One horizontal semantic sheet containing exactly three isolated instruments,
left to right: cyan gravity-grid display, gold mass-core module, vertical
green/coral stability meter. Shared navy industrial housing language, no
letters or numerals, solid `#FF00FF`.

## Outcome VFX

- Crash debris: 2×3 row-major six-frame sequence from a small coral collision
  spark to fragments spreading and fading.
- Escape trail: 2×3 row-major six-frame cyan-to-gold trajectory streak that
  lengthens, brightens, then dissolves.
- Stable resonance: 2×3 row-major six-frame green/cyan circular resonance that
  closes, brightens, stabilizes, and gently decays.

Each effect has a fixed visual center, transparent-ready isolated particles,
and solid `#FF00FF` outside the subject.
