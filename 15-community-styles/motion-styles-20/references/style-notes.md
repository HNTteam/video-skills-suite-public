# Ghi chú từng mẫu (trích từ SKILL.md gốc của gói "20 Claude Motion Styles")

## art-deco
Make an Art Deco gold reveal: a centre line drops, nested arches and a sunburst draw out in gold leaf, a diamond finial pops, and wide-tracked letters rise with a moving sheen. Use for luxury, events, weddings and premium brands.
**This style:** `text` is the hero word (3-8 letters works best); `sub` is the small line (e.g. `EST. 1925`). Colours: `bg`, `c1` (gold mid), `c2` (highlight), `c3` (deep gold).
`const DEFAULT_DUR = 6, DEFAULT_TEXT = 'DECO', DEFAULT_SUB = 'EST. 1925';`
`const DEFAULT_COLORS = { bg: '#0b0a08', c1: '#d9b25f', c2: '#f6e3a8', c3: '#8a6a2a' };`

## ascii-art
Make ASCII art: a spinning 3D torus drawn only with text characters on a green-phosphor CRT, plus a typed terminal prompt. Use for dev, hacker, AI and retro-computing content.
**This style:** `text` is the typed prompt line; `sub` is a second dim line. Colours: `bg`, `c1`, `c2`, `c3`.
`const DEFAULT_DUR = 6, DEFAULT_TEXT = '> hello, world_', DEFAULT_SUB = '';`
`const DEFAULT_COLORS = { bg: '#020a04', c1: '#39ff6a', c2: '#0f8f35', c3: '#c8ffd6' };`

## bauhaus
Make a Bauhaus geometric grid: circles, quarter circles, half-discs, triangles and stripes in primary red, yellow, blue and black that rotate and flip on a beat. Use for design, art, architecture and bold brand loops.
**This style:** `text` is an optional lowercase title above the grid; `sub` is a caption below it. Colours: `bg`, `c1`-`c4`.
`const DEFAULT_DUR = 6, DEFAULT_TEXT = '', DEFAULT_SUB = '';`
`const DEFAULT_COLORS = { bg: '#f2ead8', c1: '#e3241b', c2: '#f5b700', c3: '#1d4fb8', c4: '#141414' };`

## blueprint
Make a technical blueprint: three meshing gears draw on with dashed construction lines and centre marks, then rotate, with dimension callouts and a title block. Use for engineering, process and "how it''s made" content.
**This style:** `text` is the drawing title; `sub` is the drawing number or scale line. Colours: `bg`, `c1` (lines), `c2` (construction), `c3` (dimensions).
`const DEFAULT_DUR = 6, DEFAULT_TEXT = 'GEAR ASSEMBLY', DEFAULT_SUB = 'DWG NO. 018 · SCALE 1:2';`
`const DEFAULT_COLORS = { bg: '#1453a8', c1: '#ffffff', c2: '#9ec5ff', c3: '#ffd84a' };`

## clay-3d
Make soft clay-style 3D toys (sphere, rounded cube, ring) bouncing with squash and stretch and soft shadows. Use for playful brands, kids content, education and friendly explainers.
**This style:** `text` is an optional title under the toys; `sub` is a caption. Colours: `bg`, `c1` (sphere), `c2` (cube), `c3` (ring).
`const DEFAULT_DUR = 6, DEFAULT_TEXT = '', DEFAULT_SUB = '';`
`const DEFAULT_COLORS = { bg: '#f6efe6', c1: '#ff8fb1', c2: '#6aa8ff', c3: '#ffd25a' };`

## comic-book
Make a comic-book page: a halftone panel with a jagged SFX burst ("WHOOSH!"), speed lines and panel shake, then a caption box and a typed speech bubble. Use for fun reveals, memes and storytelling.
**This style:** `text` is the SFX word; `sub` is the speech-bubble text. Colours: `bg` (paper), `c1` (burst), `c2` (panel 1), `c3` (panel 2).
`const DEFAULT_DUR = 6, DEFAULT_TEXT = 'WHOOSH!', DEFAULT_SUB = 'CLAUDE CODE!';`
`const DEFAULT_COLORS = { bg: '#fff7e0', c1: '#ffd400', c2: '#ff3b1f', c3: '#2fa8ff' };`

## glassmorphism
Make frosted-glass UI widgets (music player, weather and toggle, progress) floating over moving colour blobs. Use for app promos, UI showcases and modern-tech or lifestyle content.
**This style:** `text` is the song or title in the main card; `sub` is the secondary line. Colours: `bg`, `c1`-`c3` (blobs; `c3` is also the accent).
`const DEFAULT_DUR = 6, DEFAULT_TEXT = 'Midnight Glass', DEFAULT_SUB = 'Ambient Waves';`
`const DEFAULT_COLORS = { bg: '#1a1035', c1: '#ff4fa3', c2: '#7b5cff', c3: '#2ee6a6' };`

## gradient-mesh
Make a flowing mesh gradient: big soft colour fields drift and warp with film grain. Use for backgrounds, quote cards, brand loops and calm or premium moods.
**This style:** `text` is optional headline lines (use `|` for line breaks); `sub` is a caption. Colours: `c1`-`c4` (the mesh), `bg` (fallback).
`const DEFAULT_DUR = 8, DEFAULT_TEXT = '', DEFAULT_SUB = '';`
`const DEFAULT_COLORS = { bg: '#ff4f9a', c1: '#ff4f9a', c2: '#3ad6ff', c3: '#8a5cff', c4: '#ffd84d' };`

## halftone
Make halftone print art: a red sphere and a blue torus shaded only with dot grids (dot size = shadow), on newsprint cream, with dotted cast shadows. Use for editorial, pop-art and print-inspired brand work.
**This style:** `text` is an optional headline under the shapes; `sub` is a red caption. Colours: `bg`, `c1` (sphere), `c2` (torus), `c3` (ink).
`const DEFAULT_DUR = 6, DEFAULT_TEXT = '', DEFAULT_SUB = '';`
`const DEFAULT_COLORS = { bg: '#f4ecd6', c1: '#d7192a', c2: '#1f4fbf', c3: '#141414' };`

## holographic
Make a holographic foil ring: a wobbling iridescent torus with rainbow striations and sparkles. Use for futuristic, fashion, Y2K and premium tech moments.
**This style:** `text` is an optional gradient-filled word under the ring; `sub` is a small caption. Colours: `bg`, `c1`-`c3`.
`const DEFAULT_DUR = 6, DEFAULT_TEXT = '', DEFAULT_SUB = '';`
`const DEFAULT_COLORS = { bg: '#f3eefa', c1: '#ff5fd2', c2: '#4de8ff', c3: '#fff36b' };`

## isometric
Make an isometric block city: cubes build up in a diagonal wave, then ripple like an equaliser. Use for data, growth, building, startup and "systems" visuals.
**This style:** `text` and `sub` are optional captions below the grid. Colours: `bg`, `c3` (sky), `c1` (top face), `c2` (side faces).
`const DEFAULT_DUR = 6, DEFAULT_TEXT = '', DEFAULT_SUB = '';`
`const DEFAULT_COLORS = { bg: '#ffc6e4', c1: '#3fd6e6', c2: '#1aa3c4', c3: '#c9b8ff' };`

## kinetic-type
Make punchy kinetic typography: one word per beat slams in, alternating red and white on black, then the last word lands black on bone with an outlined echo stack. Use for hooks, quotes and ads.
**This style:** `text` is the words, separated by spaces (best with 2-6); `sub` is an optional red line under the final word. Colours: `bg`, `c1` (accent words), `c2` (alternate words), `c3` (final word).
`const DEFAULT_DUR = 6, DEFAULT_TEXT = 'MAKE IT MOVE', DEFAULT_SUB = '';`
`const DEFAULT_COLORS = { bg: '#0b0b0b', c1: '#ff2a1a', c2: '#ffffff', c3: '#111111' };`

## liquid-morph
Make liquid-chrome metaball blobs that merge and split with a pastel iridescent sheen. Use for abstract brand loops, product backdrops, AI or tech themes and soft openers.
**This style:** `text` and `sub` are optional captions under the blobs. Colours: `bg` and `c1`-`c3` (the iridescent palette).
`const DEFAULT_DUR = 6, DEFAULT_TEXT = '', DEFAULT_SUB = '';`
`const DEFAULT_COLORS = { bg: '#e9e8ef', c1: '#ffb3d9', c2: '#9be7ff', c3: '#d6c2ff' };`

## neo-brutalism
Make neo-brutalist UI motion: thick black borders, hard offset shadows, cards slam in tilted, a cursor clicks a button, a star sticker spins, a stat counts up and a NEW badge pops. Use for SaaS, startup, creator and bold CTA content.
**This style:** `text` is the headline card; `sub` is the stat line (the first number in it counts up, e.g. `3X MORE LEADS`). Colours: `bg`, `c1` (button), `c2` (stat card), `c3` (sticker).
`const DEFAULT_DUR = 6, DEFAULT_TEXT = 'SHIP IT.', DEFAULT_SUB = '96% FASTER';`
`const DEFAULT_COLORS = { bg: '#ffe14d', c1: '#ff5fa2', c2: '#6ad1ff', c3: '#ff7a2f' };`

## neon-glow
Make a neon sign that flickers on: a glowing tube frame and word, buzz flicker and a wet-floor reflection. Use for nightlife, gaming, openers and "OPEN" or announcement cards.
**This style:** `text` is the sign word (keep it to 4-8 characters); `sub` is the small line under it. Colours: `bg`, `c1` (main tube), `c2` (secondary tube).
`const DEFAULT_DUR = 6, DEFAULT_TEXT = 'NEON', DEFAULT_SUB = 'OPEN LATE';`
`const DEFAULT_COLORS = { bg: '#0a0610', c1: '#ff2bd6', c2: '#2ef2ff', c3: '#ffffff' };`

## particles
Make a particle-swarm motion graphic: thousands of glowing dots drift, gather into a word, hold, then explode. Use for hooks, logo or word reveals and "magic" moments.
**This style:** `text` is the word that forms; use `|` for a line break (e.g. `BIG|IDEA`). `sub` is a spaced caption that fades in under the word. Colours: `bg`, `c1`, `c2`, `c3`.
`const DEFAULT_DUR = 6, DEFAULT_TEXT = 'CREATE', DEFAULT_SUB = '';`
`const DEFAULT_COLORS = { bg: '#07040f', c1: '#8b5cf6', c2: '#c4b5fd', c3: '#f0abfc' };`

## pixel-art
Make an 8-bit pixel-art scene: a dithered sunset sky, setting sun, parallax hills, a hero running and jumping to collect spinning coins, and a HUD counter. Use for gaming, retro, kids and playful CTAs.
**This style:** `text` is the HUD label (`COINS`); `sub` is an optional blinking line (e.g. `PRESS START`). Colours: `bg` (sky top), `c1` (sun and coins), `c2` (horizon), `c3` (grass).
`const DEFAULT_DUR = 6, DEFAULT_TEXT = 'COINS', DEFAULT_SUB = '';`
`const DEFAULT_COLORS = { bg: '#3a1460', c1: '#ffd23f', c2: '#ff6b9a', c3: '#2c7a3a' };`

## retro-vhs
Make an 80s synthwave VHS scene: a striped sunset sun, neon grid scrolling to the horizon, mountains, a PLAY OSD, timecode, chroma split, tracking noise and scanlines. Use for nostalgia, music and retro gaming.
**This style:** `text` is the top-left OSD (default `PLAY ▶`); `sub` is the bottom-left counter text. Colours: `bg` (sky top), `c1` (neon), `c2` (sun top), `c3` (mountain edge).
`const DEFAULT_DUR = 6, DEFAULT_TEXT = 'PLAY ▶', DEFAULT_SUB = 'SP 0:04:12';`
`const DEFAULT_COLORS = { bg: '#12021f', c1: '#ff2bd1', c2: '#ffb347', c3: '#33e8ff' };`

## split-flap
Make an airport split-flap departures board: every cell flips through characters and lands on your message. Use for announcements, travel, launches, countdowns and reveals.
**This style:** `text` is the rows, separated by `|` (e.g. `NOW|BOARDING|DXB`); `sub` is the footer line. Colours: `bg`, `c1` (characters), `c2` (flaps), `c3` (accent).
`const DEFAULT_DUR = 6, DEFAULT_TEXT = 'MAKE|IT|MOVE', DEFAULT_SUB = 'GATE 1 · ON TIME';`
`const DEFAULT_COLORS = { bg: '#0d0d0f', c1: '#f5f1e6', c2: '#1d1d21', c3: '#ffb000' };`

## wireframe-3d
Make a 3D wireframe object (a torus-knot tube) that draws itself on, then spins in perspective. Use for tech, engineering, architecture and "how it works" moments.
**This style:** `text` and `sub` are mono-font labels. Colours: `bg`, `c1` (front lines), `c2` (back lines), `c3` (grid).
`const DEFAULT_DUR = 6, DEFAULT_TEXT = '', DEFAULT_SUB = '';`
`const DEFAULT_COLORS = { bg: '#f7f7fb', c1: '#4b3bff', c2: '#9a8cff', c3: '#c9c4ff' };`
