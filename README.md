# HEARTVERSE — A Little World Made Just for You

**HEARTVERSE** is an interactive, multi-level romantic cosmic adventure web game designed to be customized and shared via a public Vercel link.

## Features

- **Screen 1 — Personal Welcome:** Collects visitor name, optional nickname, favourite colour (which tints the universe starlight), and current mood.
- **Screen 2 — Magical Universe:** Interactive 3D Three.js spiral galaxy (with graceful 2D Canvas fallback if WebGL is unavailable) and an animated cosmic portal.
- **Screen 3 — Mystery Doors (5 Complete Playable Chambers):**
  1. **Door 1: Get To Know Me** — 10 customizable multiple-choice questions with score tracking and witty reactions.
  2. **Door 2: Memory Lane** — Animated gallery with celestial placeholders, lightbox, photo upload (automatic client-side compression), and editable captions/dates.
  3. **Door 3: Puzzle World** — Celestial Memory Match (4x4 flip-card game) and Starlight Riddles.
  4. **Door 4: Little Things** — 100 customizable appreciation notes revealed one card per click, with favorites and inline editing.
  5. **Door 5: Secret Garden** — Interactive canvas night garden where you catch falling starlight and bloom 6 luminous flowers to trigger the aurora finale.
- **Screen 4 — Mood Sanctuary:** Five tailored interactive mini-experiences (`Happy`, `Sad`, `Bored`, `Excited`, `Curious`).
- **Final Screen — The Secret Surprise:** Interactive animated heart-shaped gift box revealing a personalized letter and creator signature.
- **Audio & Progression:** Built-in Web Audio API ambient synth (plus optional custom audio URL), sound effects toggle, star counter, LocalStorage saving, and full reset option.
- **Creator Customization Mode:** PIN-protected studio (default PIN: `2026`) to edit welcome copy, final letter, theme colors, music, quiz questions, memories, and all 100 appreciation notes, plus JSON export/import.

> **Security Note:** The Creator Customization PIN is a casual client-side editing lock stored in browser configuration (`localStorage` / `js/default-data.js`). It is **not** secure authentication and must not be used to store private credentials or sensitive secrets.

## Project Structure

```text
heartverse/
├── index.html              # Application shell & all screens
├── vercel.json             # Vercel static deployment configuration
├── README.md               # Documentation & deployment guide
├── assets/
│   └── favicon.svg         # Glowing Heartverse icon
├── css/
│   ├── styles.css          # Core glassmorphism & responsive layout
│   └── animations.css      # Keyframes & transitions
└── js/
    ├── app.js              # Main router, HUD, and lifecycle controller
    ├── default-data.js     # Default questions, memories, riddles, 100 notes, moods
    ├── storage.js          # LocalStorage persistence, theme tokens, image compression
    ├── audio.js            # Web Audio API music & SFX engine
    ├── three-scene.js      # Three.js galaxy + 2D Canvas WebGL fallback
    ├── mood.js             # Screen 4 interactive mood activities
    ├── final.js            # Final secret surprise & heart gift box
    ├── admin.js            # Creator Customization Mode
    └── doors/
        ├── door1-quiz.js
        ├── door2-memories.js
        ├── door3-puzzles.js
        ├── door4-notes.js
        └── door5-garden.js
```

## Run Locally

Because HEARTVERSE uses ES Modules (`type="module"`), serve the `heartverse` folder over a local HTTP server (opening `index.html` via `file://` will be blocked by browser CORS rules for modules):

```bash
cd heartverse
python -m http.server 4173
```

Then open `http://localhost:4173` in your browser. (You can also use `npx serve .` or VS Code Live Server.)

## Deploy to Vercel

1. Push the `heartverse/` folder to a GitHub repository (or deploy directly with Vercel CLI).
2. In Vercel, set the **Root Directory** to `heartverse` (or deploy from inside `heartverse/`):
   ```bash
   cd heartverse
   npx vercel
   ```
3. Framework Preset: **Other** (pure static site — no build command or output directory override needed).
4. **Tip for sharing personalized content:** Browser `localStorage` changes only live on your own browser. To bake your customized photos/notes/questions into the live Vercel link for someone else, customize them in **Creator Mode**, click **Export Config JSON** (or edit `js/default-data.js` directly), and redeploy.
