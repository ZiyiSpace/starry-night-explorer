# L05 prompts used

All generated plates use the established game palette and hard-edged pixel-art language from the accepted map and pilot assets. Raw keyed plates use solid `#FF00FF`; final files are cleaned, sliced, nearest-neighbor resized, and assembled deterministically.

## Background — far

Production pixel-art deep-space background for “Moon Rescue”, 16:9. Deep navy starfield with sparse cyan/white/gold stars and a restrained diagonal blue-violet nebula corridor. Keep the middle open for rendezvous gameplay. No Earth, Moon, ships, astronauts, UI, text, or borders. Opaque full-frame plate.

## Background — earth

Transparent Earth layer for the same scene: a small readable blue/green Earth in the upper-left quadrant, crisp pixel-art limb light and restrained night-side shadow. No stars or surrounding glow baked into the plate, keyed `#FF00FF` background.

## Background — moon

Transparent Moon layer: a large cratered lunar limb rising from the lower-right and extending naturally beyond the right and bottom edges. White/silver/slate pixel clusters, coherent light direction, no stars, labels or surface structures. Keyed `#FF00FF` background.

## Background — near

Transparent foreground docking braces: two cropped navy mechanical rails entering from the lower-left and a small lower-right bumper, cyan light bars and gold fasteners, with the center unobstructed. Keyed `#FF00FF` background.

## Background — fx-mask

Flat-color emissive mask aligned to the lunar rim and docking rails: white/cyan rim pixels plus cyan/gold rail lamps only. No shaded artwork or scenery, keyed `#FF00FF` background.

## Rescue ship — cruise / burn / dock / near-miss

Exact same compact right-facing rescue shuttle in every frame: navy/silver body, cyan cockpit, gold middle band, coral beacon, medical-plus insignia. Four separate 2×2 row-major clips. `cruise`: subtle stable flight phases. `burn`: rear orange-gold thruster pulse. `dock`: small nose docking-probe alignment sequence. `near-miss`: urgent but readable tilt/attitude warning sequence with restrained coral cue. Preserve identity, scale, visual center, light direction and pixel density. Keyed background, no scenery, labels or guide lines.

## Stranded astronaut — float

Six-frame 2×3 row-major zero-gravity idle cycle. Distinct lunar engineer: chibi proportions, white/silver EVA suit, cyan visor rim, warm tan face and dark hair behind dark-blue visor, coral shoulder patch, rectangular backpack, dark boots and gloves. Gentle body bob with tiny arm/leg drift; fixed identity and center. Keyed background, no ship, tether, stars, labels or scenery.

## Stranded astronaut — wave

Four-frame 2×2 row-major continuation of the exact same engineer: arm begins to lift, hand raised, clear side-to-side wave, arm eases toward rest. Stable torso and backpack, restrained secondary motion, keyed background.

## Stranded astronaut — rescued

Four-frame 2×2 row-major continuation: arms draw inward, simple cyan rescue harness closes around torso, relieved secured pose, stable recovered pose with small positive hand gesture. No rescue ship or long tether, keyed background.

## Rendezvous kit

One row of three independent small-scale readable components in exact order: cyan/gold docking-window bracket ring with coral alignment notch; nested cyan time-scale arcs around a gold hourglass core; cyan orbital bead/path intersecting a gold transfer-point diamond with coral center. No text, numbers, guide marks or scenery, keyed background.
