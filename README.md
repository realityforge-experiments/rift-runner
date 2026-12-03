# Rift Runner

Race seven rival pilots around the Choir Rift, a suspended anti-gravity circuit with three gaps and a full vertical loop. Choose the featherlight Nyx Speeder, the balanced Vex Interceptor, or the armored Atlas Rammer. The synth score responds to the pack, the stunts, and the final sprint.

**[Play Rift Runner on GitHub Pages](https://realityforge-experiments.github.io/rift-runner/)** in a browser with WebGL 2. Select **Launch Race** to start the engines and the music.

![The Vex Interceptor barrel-rolls over Needle Cut with the Halo Engine loop ahead.](docs/needle-cut.jpg)

## Flying the circuit

Thrust is automatic. Keyboard, touch, and standard gamepad controls are supported.

| Action | Keyboard | Gamepad (Xbox labels) |
| --- | --- | --- |
| Steer | A / D or ← / → | Left stick |
| Drift or barrel-roll | Shift + steer | Either bumper + steer |
| Brake | S or ↓ | Left trigger |
| Boost | Space | A |
| Fire | F | X |
| Start / pause | Enter to start, Esc to pause | Menu |

Release a drift when **RELEASE DRIFT** lights up for an apex boost. Tuck behind a rival to charge the slipstream, then press boost to slingshot past. On a jump, aim for the violet ring and tap drift while steering. Thread the ring and finish the roll before touchdown to stack both boosts. The gold lane at the top of the loop gives you another surge.

## Run locally

With Node.js 24 and npm installed, run these commands from the repository root.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. To build a copy you can play offline, run `npm run build` and open `dist/index.html` directly in your browser. That file includes the game, shaders, artwork, fonts, and third-party license notices. Web Audio synthesizes the music and engine sounds during play.

Pushes to `main` rebuild and deploy the game to GitHub Pages. [Deployment workflow](.github/workflows/pages.yml)
