# Films drawn by code

Four short films for my profile page. No 3D library and no ready-made model is used: the shapes, the movement, the fur and the light are all computed here, in JavaScript and WebGL 2.

| Film | What happens |
| --- | --- |
| `patch.js` | Bug breaks pieces off my name, Patch brings them back and mends the letters. |
| `marble.js` | A marble machine: an idea becomes code, trains, passes its tests and ships. |
| `dragons.js` | Three little dragons on a wire. The smallest one has to sneeze. |
| `letter.js` | A little dragon with a letter. |

| File | What it does |
| --- | --- |
| `engine.js` | Vectors, curves and meshes. A distance field becomes triangles (surface nets), a curve becomes an arm or a tail. |
| `shaders.js` | The materials (paint, metal, fur, eyes, glass), light, shadows, the sky and the final colours. |
| `stage.js` | Draws one picture. Each is the average of 14 to 24 pictures that differ by a fraction of a pixel and a moment, which gives clean edges, soft shadows and motion blur. |
| `creatures.js`, `dragon.js`, `letters.js` | The characters and the gold letters: how they are built and how they are posed. |
| `fire.js` | Sparks that are carried by a swirling wind. |
| `film.html`, `render.mjs`, `make.mjs` | Open a film in a browser without a window, pass every picture to ffmpeg and pack the films. |

Draw one moment of a film (`--at` is the second):

```
node render.mjs patch --at 3.1
node render.mjs marble --size 1290x800 --at 5
node render.mjs dragons --size 1290x288 --at 11.3 --clear
```

Draw everything again and pack it into `assets`:

```
node make.mjs
```

This needs Node 22 or newer, ffmpeg, Edge or Chrome, and a graphics card.
