# L07 · 创造你的星球 — prompts used

All raster art was generated with the built-in image generator, then
deterministically chroma-keyed, nearest-neighbor resized, sliced, assembled, and
validated. Transparent source plates use solid `#FF00FF`. No runtime code or
formal `expectedPath` file was touched.

Shared art direction: polished 2D pixel art; crisp stepped silhouettes and
intentional pixel clusters; deep-space navy, cyan trajectory light, gold focus
light, coral danger accents, restrained violet nebula; no text, numerals,
logos, UI copy, smooth vector edges, blur, or painterly gradients.

## Background — far

Exact 16:9 opaque deep-space planet-creation observatory: large quiet navy
center, sparse stars, gold dust in the upper-left, violet-blue nebula mass along
the right/lower edge. No sun, planets, orbit choices, machines, labels, or UI.

## Background — mid

Transparent midground plate only: distant orbital-foundry trusses, observatory
rails, and scientific lattice fragments restricted to the outer thirds.
Preserve the central creation stage. Solid `#FF00FF` background.

## Background — near

Transparent foreground plate only: cropped navy creation-lab braces and
platform corners with cyan conduits and gold fasteners. Never obstruct the
center. Solid `#FF00FF` background.

## Background — fx-mask

Transparent emissive mask only: cyan rail highlights, restrained gold
calibration lights, and a few violet creation sparks aligned to the background
geometry. Solid `#FF00FF`, no scenery fill.

## Sun layers

Three separate 2×4 row-major eight-frame sheets with identical center and
scale:

- Body: opaque gold-orange solar sphere with slowly shifting pixel convection.
- Corona: hollow transparent ring with eight restrained corona pulse phases.
- Flare: sparse transparent prominences that grow, travel around the rim, peak,
  and recede.

No labels, planets, or scenery; solid `#FF00FF`.

## Planet generator

2×3 row-major six-frame sequence of one navy/cyan/gold planetary fabrication
cradle: dormant ring, cyan charge, arms opening, gold seed core, bright
formation ring, cooled empty-ready state. Fixed center, scale, and machine
identity; solid `#FF00FF`.

## Planets

Three separate 2×4 row-major eight-frame rotations, later concatenated in
rocky/ocean/forest order. Each clip preserves body diameter, center, outline,
light direction, and species identity while surface features advance
coherently:

- warm cratered iron-rich rocky world;
- deep-blue ocean world with white currents and small islands;
- cyan-blue world with bright green forest continents.

No rings, moons, labels, or scenery; solid `#FF00FF`.

## Orbit environments

One horizontal semantic sheet with exactly three isolated orbital ellipses in
near, middle, far order. Distinct but compatible cyan/gold/violet calibration
marks; no labels, numerals, planets, or sun; solid `#FF00FF`.

## Century acceleration

- Season mask: four equal horizontal states in spring, summer, autumn, winter
  order; changing cyan/green/gold/coral orbital-particle rings.
- Year-counter base: static navy industrial counter housing with four blank
  slots and no digits.
- Stable-orbit glow: static cyan ellipse with small gold alignment points.

All three are separate transparent-ready plates on solid `#FF00FF`.
