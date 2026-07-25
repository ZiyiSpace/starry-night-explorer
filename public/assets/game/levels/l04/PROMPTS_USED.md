# L04 prompts used

All generated plates use the established game palette and hard-edged pixel-art language from the accepted map assets. Raw keyed plates use solid `#FF00FF`; the final files are deterministically cleaned, sliced, nearest-neighbor resized, and assembled.

## Background — far

Production pixel-art deep-space background for “Orbit Altitude”, 16:9. Deep navy starfield, sparse cyan/white/gold stars, purple-blue nebula arcs concentrated at the lower-left and upper-right, large quiet gameplay corridor through the center. No planets, labels, UI, ships, characters, frames, or gradients. Opaque full-frame background, crisp pixel clusters.

## Background — mid

Transparent midground plate for the same L04 scene: a small orbital station silhouette at the top-right, a distant platform and tiny antenna shapes at the lower-left, with the central play corridor empty. Strictly flat pixel art, same navy/cyan/gold/coral palette, keyed `#FF00FF` background, no stars or nebula baked into this layer.

## Background — near

Transparent foreground plate for L04: cropped spacecraft-window or orbital-platform braces entering only from the lower-left and lower-right corners, layered dark navy metal, cyan light strips, small gold fasteners. Preserve an unobstructed center and never enclose the whole frame. Keyed `#FF00FF` background.

## Background — fx-mask

Flat-color light mask aligned to the L04 station and foreground braces: cyan emissive strips and small gold warning lamps only, no shaded art, no starfield, no text. Keyed `#FF00FF` background.

## Transfer satellite — coast / first-burn / second-burn

Canonical navy cylindrical transfer satellite/tug with gold side pods, cyan dish/cockpit light, compact antennae and coral status lamp. Preserve exact identity, size, center and right-facing orientation. Each clip is a clean 2×2 sheet in row-major order. `coast`: four restrained idle phases. `first-burn`: four short orange-gold rear-thruster pulses. `second-burn`: four stronger, brighter exhaust phases while preserving hull alignment. Central 60% occupancy, keyed `#FF00FF`, no text, guide marks or scenery.

## Orbit tiles

One row of three independent 32×16-readable orbit path tiles in this exact order: low shallow cyan arc, elongated cyan/gold transfer ellipse, high shallow cyan-green arc. Thin crisp pixel paths, transparent-ready keyed background, no labels or numerals.

## Apogee window

Six-frame 2×3 pulse animation in row-major order: a compact circular orbital timing window grows from dim dark ring to cyan ring, cyan/gold aligned peak, then eases down. Fixed center and scale, no lettering, keyed background.

## Debris and error

Seven small independent items in a 4×2 layout, row-major with the eighth cell empty: solar-panel scrap, metal plate, forked antenna, insulation fragment, pipe/cylinder, sensor box, coral broken-ring wrong-burn marker. Clear silhouettes, no duplicates, labels, or scenery, keyed background.
