# CYBERDIRRO Mobile Vlogger (`/vlog/`)

**Private Live URL:** `https://cabin.dirrodj.club/vlog/` *(marked `noindex, nofollow`)*  
**Local Source Folder:** `C:\Users\cly3d\Downloads\ViRe_Custom\web\vlog\`  
**GitHub Pages Deploy Folder:** `C:\Users\cly3d\Documents\GitHub\dirrogate.github.io\cly3dj-dev\vlog\`

---

## About This Project

**CYBERDIRRO Mobile Vlogger** is a standalone, zero-install mobile web app built for shooting continuous club-promo vlogs and Instagram Reels directly from an Android phone (tested on Samsung M33; runs even smoother on newer Snapdragon 7/8, Dimensity 8/9, or iPhone chipsets).

Instead of recording separate clips and compositing in post, you walk into a club, hit **Record**, talk to the camera as your **3D CYBERDIRRO avatar** (or just wear the glowing VR glasses over your real face), and **flip live to the rear camera mid-recording** to place a real **MK2 1210 turntable**, drop your own **local MP3 vinyls** onto the platter, float a **Dirrogram-style holographic scroller** over the DJ booth, and save one continuous **24 fps cinematic MP4** straight to your phone's **Downloads** folder.

It shares DirroDJ's 3D assets (`../models/`) and utilities (`../js/deck-glb.js`, `../js/models.js`, `../js/id3.js`) without modifying any core DirroDJ Quest app files.

---

## Files in This Project

### App Code (`web/vlog/`)
- `index.html` — Mobile-first viewfinder UI, Start/Setup gate, collapsible album tray, and in-app `⚙ SETUP` drawer.
- `vlog.js` — Main 24 fps render loop, MediaPipe `FaceLandmarker` 6DOF head + 51-ARKit blendshape driver, 2-pass clean avatar dissolve, real lips / lower face cut-out, touch raycasting, and recording to Downloads.
- `gear.js` — Single real MK2 1210 turntable (`turntable.glb` + slipmat + soft blob shadow, no flightcase), pitch-as-volume fader, standing 3D album cover with front/back flip & 2-second vinyl flip-out drop, plus the additive Dirrogram-style `HoloScroller`.
- `decks.js` — Local `*_vlogvinyl.mp3` loader (up to 4 tracks), ID3 title/artist/BPM/cover/back-cover reader, OPFS phone persistence, WebAudio mixer into the recorded MP4, and authentic vinyl brake / power-off pitch wind-down physics.
- `pitch-worklet.js` — Off-main-thread dual-tap Hann-windowed granular `AudioWorkletProcessor` for real-time voice pitch shifting (`-12` to `+12` semitones, clean zero-latency bypass at `0.0 st`).
- `cinemafx.js` — Single-pass WebGL live Cinema FX shader: Radial DoF (Circle of Isolation bokeh), Black Pro-Mist highlight bloom, 35mm warm Halation, corner Chromatic Aberration (CA), MIAMI color grade, NOIR (black and white + window-blind shadows), film grain, and vignette.
- `cfrrec.js` — The recorder: hardware H.264 at a constant 24 fps + AAC sound, written as a normal MP4 (right length in galleries and Instagram).
- `rectap-worklet.js` — Copies the recording mix (voice + music) to the recorder from the audio thread, so no sound is lost when the phone is busy.
- `sw.js` — The vlog's own offline cache (faster repeat visits).

### Dedicated 3D Assets (`web/models/` & `blender/avatar_photo/`)
- `web/models/avatar/cyberdirro_plate_51.glb` (`1.60 MB`, compressed) — `CYBERDIRRO PLATE` upgraded with all 51 ARKit facial blendshapes (stripped body armature).
- `web/models/avatar/cly3dj_beanie_plate_51.glb` (`1.54 MB`, compressed) — Full 51-ARKit MetaPerson head + `CYBERDIRRO` eyes, teeth, breastplate, and fitted/decimated knit beanie (hidden scalp culled).
- `web/models/props/vr_glasses_vlog.glb` (`80 KB`, kept uncompressed so the HUD keeps its texture coordinates) — Noseless VR glasses with live phosphor-green `Visor_HUD`.
- `blender/avatar_photo/cly3dj_beanie_plate_51.blend` — Editable Blender master scene for `CLY3DJ BEANIE 51`.

---

## Loading
After the first visit the phone keeps MediaPipe, three.js and the models (`sw.js`, scope `/vlog/` only), so later starts are quick even on bad club signal. Avatar GLBs are meshopt-compressed (about 1.6 MB each).

## User Manual

### 1. Start Screen (Before Starting Camera)
Before tapping **START CAMERA & MIC**, you can set:
- **Selfie Avatar:** **`CYBERDIRRO PLATE 51`** or **`CLY3DJ BEANIE 51`** (both support all 51 ARKit expressions; can also be switched live inside `⚙ SETUP`).
- **Recording Format:** **`9:16 PORTRAIT (720×1280)`** for Reels/Shorts, or **`16:9 LANDSCAPE (1280×720)`** for wide club/booth shots *(must be chosen before pressing Record)*.
- **VR Glasses Scrolling Title:** Custom green phosphor text scrolling across the visor when no vinyl is playing.
- **HoloScroller Club Promo:** Glowing cyan holographic message for rear camera mode.
- **Voice Pitch:** `-12` to `+12` semitones (`0.0 st` = natural voice). Recorded live into the MP4 across both front and rear cameras. *(Lip-sync always reads your raw voice before pitch shifting.)*

---

### 2. Selfie Camera Mode
- **6DOF Face & Expression Tracking:** Follow your real head rotation, position, scale, blinks, jaw, smiles, smirks, and mouth twists automatically. If club lighting gets too dark, it automatically blends mic-volume lip-sync so the mouth keeps moving.
- **Avatar Opacity Slider (right edge):**
  - `100%` = Solid 3D avatar + VR glasses.
  - `1%–99%` = Clean 2-pass ghost dissolve (no X-ray eyeballs or teeth showing through) while keeping VR glasses at `100%`.
  - `0%` = Your real face with **only the VR glasses** overlaid (great for covering a Quest 3 headset!).
- **Push VR Glasses Up / Down:** Touch directly on the **VR glasses** and drag **up** to slide & tilt them up onto the forehead/beanie (revealing your avatar's eyes, or your real eyes at `0%` opacity). Drag **down** to pull them back over the eyes.
- **Move / Scale Avatar:** 1-finger drag anywhere outside the glasses to reposition; 2-finger pinch to scale.
- **Auto-Updating Visor HUD:** Whenever a vinyl record is playing, the glasses visor automatically switches from your custom title to **`♪ <SONG TITLE>`** on line 1 and **`<BPM> BPM · <ARTIST>`** on line 2.
- **Screen Fill Light (`☀` button):** Adds a bright warm screen border to illuminate your face in pitch-dark clubs.

---

#### Selfie Deck (reaction videos, live in the club)
- Tap **`💿 DECK`** on the top bar (or **SELFIE DECK** in `⚙ SETUP`) to bring the MK2 1210 + standing sleeve into selfie mode. It goes green when on.
- Everything works as on the rear cam: vinyl tray, flip-out drop, pitch fader = volume, START/STOP, POWER wind-down, tonearm skip, cover flip. Cinema FX cover it too.
- Drag / pinch the deck itself to place it (it keeps its own spot, separate from the rear-cam spot); touch anywhere else to move the avatar. **`DRAG: GEAR` / `LOCKED`** on the top bar locks it.
- The deck is drawn in the same pass as the VR glasses, so it costs no extra render pass.

### 3. Rear Camera Mode (Tabletop MK2 1210 + Standing Album + HoloScroller)
Tap **`🔄`** at any time — **even mid-recording** — to flip to the rear camera. The avatar hides automatically while your pitched voice keeps recording seamlessly into the same clip.

#### Positioning Gear & HoloScroller
- **Direct Finger Drag & Pinch:** Touch directly on the **HoloScroller** to drag/pinch it over the live DJ cabin; touch directly on the **Turntable** to place/scale it on a table (with soft blob shadow underneath).
- **Top Pill (`DRAG: GEAR` / `DRAG: SCROLLER` / `LOCKED`):** Tap to cycle or lock positions once framed so you don't accidentally nudge them while DJing.
- **Tabletop Gear Tilt (`⚙ SETUP`):** Adjust `5°–60°` to match your phone's viewing angle over the table.

#### Loading & Playing Local Vinyls (`*_vlogvinyl.mp3`)
1. Tap **`+ MP3`** on the bottom tray and select up to **4 MP3 files** from your phone *(if your selection includes files ending in `_vlogvinyl.mp3`, those are automatically prioritized)*. Tracks & cover art are saved in your phone's browser storage (OPFS). They are no longer read at start-up: only their tags and covers come back, quietly, the first time the deck is shown; the audio is read when you drop the record.
2. Tap any **album thumbnail** → its 3D **12" album cover** stands up behind the turntable with the **vinyl half-popped out the top**.
3. **Tap the peeking vinyl record** → launches a **2.0-second cinematic flip-out animation** from the sleeve onto the MK2 platter, drops the tonearm, and **starts playing automatically** (mixed straight into the recorded MP4 alongside your voice).
4. **Tap the album cover** → smoothly flips **180°** to show the **Back Cover** (uses embedded ID3 back art if present, or an authentic styled vinyl back sleeve). Tap again to flip back to front.

#### Live Tactile Deck Controls *(work even when positions are `LOCKED`!)*
- **Pitch Fader = Volume Fader:** Slide your finger **up/down directly on the 3D pitch fader** to fade the music smoothly from `0%` (bottom) to `100%` (top). Tap **`▾`** on the thumbnail strip to hide the tray completely for unobstructed finger access (tap **`▲ VINYLS`** to bring it back).
- **Single-Click `START / STOP` Button:** Quick Technics brake stop (~0.45 s pitch-down) or high-torque spin-up.
- **Single-Click `POWER` Knob (no twist needed):** Turns turntable power OFF/ON — turning power OFF while playing triggers an authentic **~2.6 s Technics power-off pitch wind-down** locked 1-to-1 with the coasting platter and lights turning off.
- **Tap Platter:** Play / Pause.

---

### 4. Live Cinema FX (`⚙ SETUP`)
Runs live in one WebGL pass over both the camera feed and 3D overlays (previewed in real time and baked straight into your MP4; zero cost when `OFF`):
- **`OFF`** — Raw clean camera + 3D.
- **`MIST 1/2`** — Black Pro-Mist highlight bloom + Radial DoF (Circle of Isolation edge bokeh) + corner CA + 35mm grain + vignette.
- **`MIAMI`** — DirroDJ's signature MIAMI grade (teal shadows + pink-magenta highlights) + Black Pro-Mist + Radial DoF.
- **`HALATION`** — Stronger warm 35mm red-orange club halation + Black Pro-Mist + Radial DoF + CA.
- **`NOIR`** — Black and white with hard contrast and window-blind shadows (see Film Noir below).
- **`Cinema FX Strength`** (`0–100%`) — Dial the overall intensity live.

---

### 5. Recording & Saving
- Tap the **Red Record Button** to start recording at a constant **24 fps** (matches DirroDJ Quest **GOPRO 2 `720p24`** clips).
- The video is encoded on the phone's hardware H.264 encoder, every frame stamped exactly 1/24 s apart (if the phone is slow for a moment, the picture is held, so the length always matches real time), sound as AAC, into a normal MP4 with its length in the header: galleries and Instagram show the right length. Phones without that encoder fall back to the old recorder.
- Tap again to stop: the `.mp4` downloads to your phone's **Downloads** folder as `cyberdirro_vlog_<format>_<date>_<time>.mp4`.
- *(On-screen buttons, sliders and the album tray are never recorded: only the camera, 3D overlays and Cinema FX.)*
- The screen stays on while you record. The take is written to the phone's own storage as it goes, so a long take doesn't fill the phone's memory.
- If you leave the app while recording (screen off, switching apps), the take stops and is finished; back in the app, **⬇ SAVE TAKE** at the top downloads it. A take cut off by a crash can't be rebuilt (the MP4 header is written at the end). The last 3 takes are kept on the phone.
- Your voice and the music go through a limiter before they are recorded, so loud moments don't distort.

### 5b. Film Noir (`⚙ SETUP`)
- **Shadows**: SLATS (window blinds, they stay on the screen), GOBO (one projected shadow) or BOTH. Gobo Shape: WINDOW (frame and cross bars) or PICK FILE… (your own still or animated GIF / PNG / WebP from the phone; transparent parts let the light through, or without transparency the dark parts cast the shadow; animations play at their own speed, up to 120 frames; kept on the phone; 'Change file' picks another). Gobo Stays On: THE WALL (default: when you turn or tilt the phone the gobo stays where it is in the room, like a real shadow) or THE SCREEN. Gobo Darkness and Gobo Softness sliders; MOVE GOBO, then drag with one finger, pinch to size and twist with two fingers to turn, and tap ✓ GOBO DONE (top bar): that fixes it on the wall where it is. RESET GOBO puts it back in the middle.
- **Live Cinema FX > NOIR**: black and white with hard contrast, grain and shadows of window blinds across you and the wall. Sliders: Window Blinds (how dark the shadows are), Slat Angle, Slat Size, Shadow Softness, Vignette (how dark the edges get, 0 = none). The slats bend over your face while face tracking is locked, and drift slowly. GREEN HUD: COLOUR keeps the visor's green text in colour in a black-and-white picture.

### 6. Push to Talk (`⚙ SETUP`)
In a busy club the mic hears the crowd and your own records, and the avatar's mouth moves when you aren't speaking. Push to talk stops that.
- **OFF:** as before (the mouth follows the mic whenever it hears sound).
- **LIPS ONLY:** your voice is always recorded; the mouth moves with the mic only while you hold **TALK**.
- **VOICE TOO:** as LIPS ONLY, and your voice also drops to a quiet room sound (about 18 dB lower) when you aren't holding TALK.
- **DUCK MUSIC: ON / OFF:** while you talk, the music dips about 8 dB in the recording so your voice comes through. The phone speaker and the monitor are not changed.
- **TALK button** (left of the bottom bar, never recorded): hold it to talk (it glows green). Double-tap it to keep it on (**TALK ●**), tap once to turn it off. When you let go, the mouth keeps going for about 0.15 s so the last word isn't cut.
- **Bluetooth remote:** a remote that sends Enter, Space, Volume Up or Play/Pause works too: hold = talk, a quick press = on / off. Many selfie remotes send Volume Up, which Chrome on Android may not pass to the page; try yours.
- When the camera can see your mouth, the avatar still follows your real mouth movements; push to talk only stops the mic from moving it.

---

## Quick Troubleshooting

- **Voice drops out or dips when music plays in the room:** SETUP > Mic Sound > CLEAN (HEADSET MIC), the default. It turns off the phone's noise suppression, echo cancelling and auto gain, which take room music for noise and pull your voice down with it. Use PHONE FILTERS only when talking into the phone's own mic with music on its speaker. A change applies after the current take.
- **Audio feedback while using Voice Pitch:** Keep **`MONITOR: OFF`** unless you are wearing wired/Bluetooth headphones.
- **Face tracking doesn't load:** it now loads from the app itself (no internet needed after the first visit); if it still fails, a message says so and the mouth follows the mic only.
- **Mouth moving with crowd noise:** turn on Push to Talk (section 6).
- **Instagram reaction (Remix) videos:** Instagram can't use the vlog as its camera (Android doesn't allow that). Record your reaction in the vlog, then in Instagram open the reel > Remix > Layout (picture-in-picture) and pick your vlog clip from the gallery instead of recording; trim it to line up.
- **Reset everything:** Open `⚙ SETUP` and tap **`Reset Avatar, Gear & Scroller Positions`** (also snaps lifted VR glasses back onto the eyes).
- **Performance on older phones:** Set Cinema FX to `OFF` or lower strength if you want maximum facial tracking speed in dim light; newer Snapdragon/Dimensity/Apple chips run full Cinema FX + 51-morph tracking effortlessly at locked 24 fps.
