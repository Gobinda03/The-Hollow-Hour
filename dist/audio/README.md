# Custom Audio Overrides (`public/audio/`)

You can replace **any** procedural sound in *The Hollow Hour* with your own `.mp3`, `.wav`, or `.ogg` file:

1. Place your audio file inside this folder (for example: `public/audio/rain.mp3`).
2. Open `src/config/audioManifest.js`.
3. Set the matching entry's `url` to `'./audio/your-file.mp3'`.

Example:
```js
rainLoop: {
  url: './audio/rain.mp3',
  bus: 'ambience',
  loop: true,
  volume: 0.55
}
```

If `url` is `null` (default) or fails to load, the game seamlessly uses its built-in Web Audio API procedural sound synthesizer and scary ghost voice generator so every sound works immediately without missing-file errors.

Recommended cue filenames if you want to drop in replacements:
- `rain-loop.mp3` — Monsoon rainfall ambience
- `drone-loop.mp3` — Low atmospheric tension drone
- `thunder.wav` — Distant rolling thunder
- `footstep-wood.wav` / `footstep-creak.wav` / `footstep-water.wav`
- `door-creak.wav` / `door-slam.wav` / `door-locked.wav`
- `clock-tick.wav` / `clock-stop.wav` / `clock-chime.wav`
- `plate-break.wav` — Broken porcelain noise trap
- `radio-static.wav` — Vintage radio disturbance
- `phone-ring.wav` — Antique rotary telephone ring
- `bone-hound-growl.wav` / `bone-hound-click.wav` / `bone-hound-roar.wav`
- `veil-weep.wav` — Mourning Veil crying motif
- `mimic-whisper.wav` — Uncanny whisper bed
- `scare-sting.wav` — Dynamic horror sting
- `flare-ignite.wav` — Defensive salt flare ignition
