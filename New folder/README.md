# Pink Reverie

A procedural WebGL 2 flower arrangement inspired by the uploaded reference. The animation starts on the completed bouquet. Replay starts the sequence from particles. The 24-second timeline stretches out the assembly, orbit, close-up and return so there is time to inspect the flowers. The page has no runtime network dependencies. All audio is synthesized on demand.

## Use

Serve `dist/index.html` from any static web host. This file includes Three.js, GSAP, the custom shaders, styles, fonts and notices. The root `index.html` is a build template.

- Drag with a pointer or finger to turn the bouquet. Pinch or scroll to zoom. Double-click to reset the view.
- Use the arrow keys, +, − and Home for keyboard navigation. Space toggles playback when the focus is outside the buttons.
- Use the circular arrow to watch the entire assembly. The progress ring is also a play/pause switch.
- Enable the optional ambient music with Sound. Fullscreen appears on browsers that support it.
- With reduced motion enabled, the bouquet starts still. Play starts the loop.

## Develop

Use Node.js 22 or newer, npm and Python 3.

```sh
npm ci
npm run build
npm start
```

The server listens on port 3000. Rebuild after source edits and refresh the page. For the browser checks, leave the server running and start a second terminal.

```sh
npm test
node loop.mjs
node seam.mjs
```

Tests use Chromium at `/usr/bin/chromium`. Set the CHROMIUM environment variable for a different executable or URL for a different server. The tests use Playwright with software WebGL and include an emulated touch viewport.

## Implementation

- `garden.js` generates indexed petal surfaces, stamens, foliage, wrapping and ribbon with deterministic variation. No models or frames from the video are embedded.
- `surface.js` shades the surfaces, renders the directional depth map, and samples triangles by area for the particle transition. It uses 96,000 assembly particles at full detail or 52,000 on compact screens and software renderers. The separate ambient dust layer has 1,620 points.
- `butterfly.js` builds articulated wings and synchronizes the lead butterfly with the particle sweep.
- `main.js` sets up GSAP, camera motion, gesture tracking and playback. `sound.js` generates the optional music.
- `build.mjs` bundles the scene and fonts into one HTML file. Third-party notices are in `NOTICE.txt` and embedded in the output.

Hardware acceleration is recommended. Software WebGL bakes lighting into a texture atlas at startup and uses a lighter mesh. That path retains camera movement, geometry and dynamic particles, but reflection detail and frame rate can be lower.
