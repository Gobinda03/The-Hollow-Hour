# THE HOLLOW HOUR

> *When darkness knows your name.*

A cinematic 3D story-driven survival horror game built with **Three.js** and **Vite**, designed for both mobile web browsers (Android Chrome / iPhone Safari) and desktop browsers.

## Running Locally

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
npm run preview
```

## Project Structure (Designed for Easy Customization)

```text
public/
  images/          # Title backdrop, cinematic intro plates, anonymous house photo
  audio/           # Optional custom .mp3/.wav/.ogg sound overrides (see audio/README.md)
src/
  config/
    audioManifest.js   # SINGLE FILE to swap or enable custom audio files
    gameConfig.js      # Physics, camera, graphics presets (Auto/Low/Med/High)
    entityConfig.js    # AI speeds, hearing, vision, hiding-memory tuning
  data/
    chapters.js        # All 8 global chapters, palettes, locked states
    storyCh1.js        # Personalized dialogue, notes, letters, texts ({name} tokens)
    endings.js         # 4 personalized endings & unlock conditions
    appearances.js     # 3 selectable protagonist visual presets
  audio/
    AudioEngine.js     # Spatial stereo Web Audio engine (falls back cleanly to procedural audio)
    GhostVoice.js      # Scary ghost voice synthesizer (layered Web Speech + reverb/pitch/whisper)
  world/
    TextureFactory.js  # Procedural painted PBR/canvas textures
    Chapter1House.js   # Interconnected 3D Chandannagar mansion (7 rooms, doors, hiding spots, puzzles)
    WeatherFX.js       # Rain streaks, lightning flashes, dust motes, drifting fog
  characters/
    Protagonist3D.js   # Articulated 3D anime-style protagonist & animations
    EntityModels3D.js  # Distinct 3D models (Bone Hound, Mourning Veil, Mimic, Hollow Child)
  ai/
    EntityAI.js        # 10-state reactive AI with sound, flashlight, LOS, and hiding memory
    HorrorDirector.js  # Pacing engine that schedules tension, whispers, apparitions & chases
  core/
    EventBus.js        # Decoupled events
    SaveManager.js     # Persistent localStorage save profiles & settings
    Personalizer.js    # Input validation & dynamic {name} substitution
    InputManager.js    # Multi-touch + keyboard/mouse input
    GameEngine.js      # Main Three.js renderer, physics, collision, camera & gameplay loop
  ui/
    UIManager.js           # Menus, HUD, journal, evidence, endings, settings, cinematic intros
    MobileControls.js      # Virtual joystick, swipe look pad, left-handed & scalable buttons
    PuzzlesUI.js           # Interactive Fuse Box, Safe Dial & Grandfather Clock puzzles
    CharacterPreview3D.js  # Live 3D rotating character customizer preview
  styles/
    tokens.css, global.css, menus.css, hud.css, puzzles.css
```

## How to Customize

### Swap Any Sound Effect or Voice
1. Drop your audio file (`.mp3`, `.wav`, or `.ogg`) into `public/audio/`.
2. Open `src/config/audioManifest.js` and set `url: './audio/your-file.mp3'` for the desired cue.
3. If `url` is `null` or the file isn't present, the engine automatically plays its built-in procedural spatial sound!

### Edit Dialogue, Notes, or Text Messages
Open `src/data/storyCh1.js`. Use `{name}` anywhere in a string and the engine will automatically insert the player's chosen name.

### Tune Monster Behavior
Open `src/config/entityConfig.js` to adjust detection radius, hearing sensitivity, chase speed, and hiding-spot memory per entity.

### Add Chapter 2+
1. Create `src/world/Chapter2Station.js` following `Chapter1House.js`.
2. Add story data in `src/data/storyCh2.js`.
3. Set `playable: true` in `src/data/chapters.js`.
