// Service worker (CLAUDE.md #66, reworked #222). Lets the app be installed, and lets it start with no network once
// it has been opened online once.
// #222 (owner, outdoors with no Wi-Fi: the installed app showed the browser's "no internet" page):
//  - the page is always filed under one key, <scope>index.html, whatever address it was opened with
//    (…/cly3dj/, …/cly3dj/index.html, ?role=camera…). Before, a visit to …/cly3dj/ was saved only under that
//    address, and the home-screen icon (start_url index.html) found nothing offline.
//  - the whole app is saved on install (APP below), not only the files a session happened to use.
//  - network first, but never waits more than NET_WAIT for it: a Wi-Fi with no internet (phone hotspot without
//    data, dead router) used to hang every request. After one slow or failed request the worker goes straight
//    to the saved copies for OFFLINE_HOLD (and refreshes them in the background).
// Songs and videos are never cached here: streamed songs (/vire-music/, range requests) go straight to the
// network, and songs imported on the headset live in the app's own storage (OPFS).
const CACHE = 'vire-app-v461'; // #1023 XML list = only XMLs loaded by hand
// was: const CACHE = 'vire-app-v460'; // #1022 Clear XML lists; no Rekordbox cue marks on records
// was: const CACHE = 'vire-app-v459'; // #1020 AIR DAW: hear clips while stretching; demo bed on channel B
// was: const CACHE = 'vire-app-v458'; // #1019 held record turns its face up to the eyes while lifting
// was: const CACHE = 'vire-app-v457'; // #1018b AIR DAW tubes = closed glass capsules
// was: const CACHE = 'vire-app-v456'; // #1018 AIR DAW tray handles, tubes (varispeed), master BPM dial, wave flight
// was: const CACHE = 'vire-app-v455'; // #1017 bank keeps arrangement on/off; brighter grab flight
// was: const CACHE = 'vire-app-v454'; // #1016 AIR DAW two-sided, lane volumes, demo bed, grab flight
// was: const CACHE = 'vire-app-v453'; // #1015 AIR DAW lane ARM + LOOP grab
// was: const CACHE = 'vire-app-v452'; // #1014 no right-grip hold for SAY
// was: const CACHE = 'vire-app-v451'; // #1013b AIR DAW in the DirroVJdude desk look
// was: const CACHE = 'vire-app-v450'; // #1013 AIR DAW: 4-lane arrangement, master IN / OUT, REC ARRANGE
// was: const CACHE = 'vire-app-v449'; // #1012 LOOP MASTER: STOP PADS, hold a VOX pad = stop
// was: const CACHE = 'vire-app-v448'; // #1011 SCROLLER page HEIGHT = the holo scroller's height
// was: const CACHE = 'vire-app-v447'; // #1010 code never served stale on a slow network; holo SPEED / WAVE
// was: const CACHE = 'vire-app-v446'; // #1009 SCROLLER page preview = the holographic scroller
// was: const CACHE = 'vire-app-v445'; // #1008 LOOP MASTER EDIT: logo gone, bigger buttons
// was: const CACHE = 'vire-app-v444'; // #1007 LOOP MASTER PERFORM pads
// was: const CACHE = 'vire-app-v443'; // #1006 LOCK = tempo + key; PUMP, REVERB, LFO, BUILD, PING, ratchets / ghosts
// was v415: #972 PANO steppers + PANO HEIGHT
// was v414: #971 label video 360 x 360
// was v413: #970 label video stops while the needle is off the vinyl
// was v412: #968 label video lift 1.5 % (was 5 %)
// was v411: #967 label video (flip book) on deck records, A / B / – chips on CLIPS
// was: const CACHE = 'vire-app-v410';   // #962 ECHO <> NOISE knob replaces PAN; vlog OPFS takes, wake lock, rec limiter, local MediaPipe
// was: const CACHE = 'vire-app-v407';   // #942 HEADSET CAM in FULL VR = virtual 1st-person VR camera (no physical passthrough cam)
// was: const CACHE = 'vire-app-v406';   // #941 laser right-stick yaw around own centre (no wrist-twist); HEADSET CAM removed from DirroVJdude
// was: const CACHE = 'vire-app-v405';   // #940 GOPRO 2 720p24 cinema rate + time-based 24 fps gate
// was: const CACHE = 'vire-app-v404';   // #939 GoPro 8 mm near plane for macro shots; motes 45% softer & 15% faster
// was: const CACHE = 'vire-app-v403';   // #938 calm upward-floating dust motes + occasional random sideways gusts
// was: const CACHE = 'vire-app-v402';   // #937 half-width WARP FX toggle + 1..10 WARP slider on CINEMATICS
// was: const CACHE = 'vire-app-v401';   // #936 subtler VINYL WARP FX (~60% less warp amplitude)
// was: const CACHE = 'vire-app-v400';   // #935 VINYL WARP FX on CINEMATICS (warped vinyl + tonearm/cantilever ride)
// was: const CACHE = 'vire-app-v399';   // #934 GoPro screens / GOPRO 2 rec show the left eye of a stereo dome (DOME 3D)
// was: const CACHE = 'vire-app-v398';   // #933 PREVIEW shows the left eye of a stereo dome (DOME 3D)
// was: const CACHE = 'vire-app-v397';   // #932 laser carries flight case, record crate, Twitch panel, tablet
// was: const CACHE = 'vire-app-v396';   // #931 4:3 video panos = squeezed over-under 3D
// was: const CACHE = 'vire-app-v395';   // #930 no depth buffer on DIRRODJ CAM push-ins
// was: const CACHE = 'vire-app-v394';   // #929 landscape only, DOME LIGHT / 2D-3D on PANO
// was: const CACHE = 'vire-app-v393';   // #928 SETUP shortcuts
// was: const CACHE = 'vire-app-v392';   // #927 depth texture only during push-ins
// was: const CACHE = 'vire-app-v391';   // #926 crate search pop-up, sleeve grip
// was: const CACHE = 'vire-app-v390';   // #925 RECORD MAKER BPM into the ID3
// was: const CACHE = 'vire-app-v389';   // #924 wide sharp whatever the isolation
// was: const CACHE = 'vire-app-v388';   // #923 hands push deeper focus
// was: const CACHE = 'vire-app-v387';   // #922 PREVIEW labels
// was: const CACHE = 'vire-app-v386';   // #921 FOCUS slider -> CIRCLE OF ISOLATION
// was: const CACHE = 'vire-app-v385';   // #920 DIRRODJ CAM wide focus on head + decks
// was: const CACHE = 'vire-app-v384';   // #919 DIRRODJ CAM wide shot = infinite focus
// was: const CACHE = 'vire-app-v383';   // #918 DirroDj📹 merged into DIRRODJ CAM (start there), cabin push-ins on face / hands
// was: const CACHE = 'vire-app-v382';   // #917 MIAMI on the DirroDj📹 source too
// was: const CACHE = 'vire-app-v381';   // #915 DEALT MIX renamed VJDUDE'S MIX
// was: const CACHE = 'vire-app-v380';   // #914 DUDE PLAYLIST (hand-built playlists, 6 slots, files), his FOCUS / EXPOSURE sliders back
// was: const CACHE = 'vire-app-v379';   // #913 SHOWTIME! LAYER 960 / 1280 setting
// was: const CACHE = 'vire-app-v378';   // #912 CAM LOOKS (MIAMI, DIRRODJ CAM rack focus), CYCLOWALL always behind the DJ
// was: const CACHE = 'vire-app-v377';   // #911 DirroVJdude: no dome-turn cues
// was: const CACHE = 'vire-app-v376';   // #910 #909 reverted, dude panel faces the audience
// was: const CACHE = 'vire-app-v375';   // #909 dude panel reads right on both faces
// was: const CACHE = 'vire-app-v374';   // #908 holoscroller only (+ CYCLOWALL, grip height), DIRRODJ CAM, draft card reach + trigger, GoPro screen flicker
// was: const CACHE = 'vire-app-v373';   // #907 CYBERDIRRO PLATE skeleton back, GoPro screens / grip fixes
// was: const CACHE = 'vire-app-v372';   // #906 teeth 15 % less bright / shiny
// was: const CACHE = 'vire-app-v371';   // #905 CYBERDIRRO PLATE eye whites + teeth shine
// was: const CACHE = 'vire-app-v370';   // #901 CYBERDIRRO PLATE lower lip / teeth
// was: const CACHE = 'vire-app-v366';   // #900 GoPro screen flicker, CYBERDIRRO PLATE glasses +5 mm
// was: const CACHE = 'vire-app-v365';   // #899 VOICE CAL lips + ✓ NEXT / REDO
// was: const CACHE = 'vire-app-v364';   // #898 smaller mouth visemes
// was: const CACHE = 'vire-app-v363';   // #897 voice calibration fixes (gate, quiet between sounds)
// was: const CACHE = 'vire-app-v362';   // #896 DirroVJdude 1.5 s blends, 90 % default size
// was: const CACHE = 'vire-app-v361';   // #895 DirroVJdude: only the recorded moves with 2-4 bar idles, built-in move set, Load moves
// was: const CACHE = 'vire-app-v360';   // #894 DirroVJdude: recorded moves on their own, a new one every 4 bars, cross-faded
// was: const CACHE = 'vire-app-v359';   // #893 DirroVJdude MOVE REC (record 10 s, he plays it back on his beat)
// was: const CACHE = 'vire-app-v358';   // #892 DirroVJdude smaller rolls at the upper chest
// was: const CACHE = 'vire-app-v357';   // #891 DirroVJdude speed-bag rolls, palms down
// was: const CACHE = 'vire-app-v356';   // #890 DirroVJdude idle fist pumps / hands by his sides
// was: const CACHE = 'vire-app-v355';   // #889 DirroVJdude: one desk face (reads right for him), bobs to the BPM
// was: const CACHE = 'vire-app-v354';   // #888 DirroVJdude: 2-hour playlist per part, LATE NIGHT peak 135-145, two-faced desk, mimic 1 s / 0.6 m
// was: const CACHE = 'vire-app-v353';   // #885 SAY grip hold 1 s
// was: const CACHE = 'vire-app-v350';   // #884 DirroVJdude stage 1 (SAY), Dirrogram without the booth
// was: const CACHE = 'vire-app-v349';   // #877 MARK ROOM L / R by laser
// was: const CACHE = 'vire-app-v346';   // #876 AIM WITH ROOM, room walls on the phones, PUBLIC lobby
// was: const CACHE = 'vire-app-v345';   // #875 Dirrogram: the dome's pano picture through the phones' WINDOW frames
// was: const CACHE = 'vire-app-v344';   // #874 Dirrogram: drag DirroDJ / the screen nearer or farther
// was: const CACHE = 'vire-app-v343';   // #873 import: temp file + rename (a failed read keeps the old copy), NotReadableError retries + clear message
// was: const CACHE = 'vire-app-v342';   // Gemini_NEON #872b Fix NotReadableError on large >500 MB EAC imports (clear file input AFTER import, skip <video> probe on _eac/pano, write arrayBuffer chunks)
// was: const CACHE = 'vire-app-v341';   // Gemini_NEON #872 Chunked 8 MB OPFS importFile (fixes >500 MB video imports) + surface real skip error reason in importMedia return string
// was: const CACHE = 'vire-app-v340';   // Gemini_NEON #871b Release OPFS skyVid lock (closeSkyVideo) before overwriting active sky video + surface real import errors
// was: const CACHE = 'vire-app-v339';   // Gemini_NEON #871 Right-stick +X/-X GoPro Y-pan + click level/15-deg steps + Pano GRADE: OFF / MIAMI / TEAL-ORG
// was: const CACHE = 'vire-app-v338';   // Gemini_NEON #870b Route Quest keyboard/mic input directly into popout Twitch ChatPanel draft box without hijacking Tablet Remote
// was: const CACHE = 'vire-app-v337';   // Gemini_NEON #870 Move Twitch REPLY/draft/SEND bar to popout 3D ChatPanel board + [✕] per-message delete (local + Twitch Helix moderation API)
// was: const CACHE = 'vire-app-v336';   // Gemini_NEON #869b Fix ReferenceError (mixZones -> VP_HIT) on Twitch Chat tablet page
// was: const CACHE = 'vire-app-v335';   // Gemini_NEON #869 Twitch chat Reply bar (Quest keyboard/mic + Send + OAuth token), 3D SkyDome Scroller overlay + Y POS slider, Preview LIVE badge lowered below Now Playing
// was: const CACHE = 'vire-app-v334';   // Gemini_NEON #868 Interaction ball +2 mm larger (15.6 mm dia) + snappier 45 ms knob/fader pinch-snap
// was: const CACHE = 'vire-app-v333';   // Gemini_NEON #867 Offset GoPro rear, selfie, and LED screen quads ~1.2 mm outward from housing to eliminate Z-fighting flicker
// was: const CACHE = 'vire-app-v332';   // Gemini_NEON #866 Independent GOPRO 1 & GOPRO 2 DoF controls (Tablet Remote + physical side buttons + LED readouts)
// was: const CACHE = 'vire-app-v331';   // Gemini_NEON #865 HOLOHAND & GHOST GLOVE: straight index fingertip dot at rest -> smooth pinch-snap on knob/fader grab
// was: const CACHE = 'vire-app-v330';   // Gemini_NEON #864 Fix Quest holographic controller Fresnel shader (ShaderMaterial) + Left-X toggle HOLOHAND <-> CONTROLLER
// was: const CACHE = 'vire-app-v329';   // Gemini_NEON #863 SOLSTICE teal-orange sunset grading, Sun shimmer, dual clouds, WETNESS->OCEAN organic horizon + 1-bar swells, clean Moon albedo & +30% full Moon linger
// was: const CACHE = 'vire-app-v328';   // Gemini_NEON #862 SOLSTICE SUN/MOON size slider + Dirrogram WINDOW Portal Cutout sync & procedural 3D skylight bevel frames
// was: const CACHE = 'vire-app-v327';   // Gemini_NEON #861 Fast per-world SkyDome shaders (<40ms compile) + MOVIE PROPS > SKY TRAFFIC (laser A->B space-car lanes)
// was: const CACHE = 'vire-app-v326';   // Gemini_NEON #860 SkyDome Phase 2: 2K 4-strip progressive RT, NASA Moon, realistic Sun halo, Stark Monolith 5-min fades, Wormhole/Droste/Nebula, Alpha-Cutout Pano Overlay
// was: const CACHE = 'vire-app-v325';   // Gemini_NEON #859 Generative Atmospheric & Blade Runner SkyDomes (skydome.js, warped ground patch, VISUALS > SKYDOME)
// was: const CACHE = 'vire-app-v324';   // Gemini_NEON #858 Option B PANO LIST + Freeze-Frame Handover video/still pano crossfader (max 1 video decoder)
// was: const CACHE = 'vire-app-v323';   // Gemini_NEON #857 final Blender BTN_REC, TALLY_LED, monochrome grey side buttons & light-grey dot-matrix readout
// was: const CACHE = 'vire-app-v322';   // Gemini_NEON #856 exact Blender-aligned GoPro 2 screens, LED readout, muted side buttons, flush grip & 180 deg GLB orientation fix
// was: const CACHE = 'vire-app-v321';   // Gemini_NEON #855b exact vertex-measured flush Y (0.0238m / 0.0224m) for GoPro top REC button & flashing ring on GLB top y=0.0215m
// was: const CACHE = 'vire-app-v320';   // Gemini_NEON #855 lower GoPro top REC button, flashing ring & tally lamp by 1 cm to sit flush on GLB body
// was: const CACHE = 'vire-app-v319';   // Gemini_NEON #854 fix PREVIEW GoPro freeze (O.backdrop), remove redundant TARGET selector, pano drift 128 bars +32 beats, calm ground-up rising motes
// was: const CACHE = 'vire-app-v318';   // #853 SHOWTIME! EXTRAS button opens full CINEMATICS page directly
// was: const CACHE = 'vire-app-v317';   // #852 CyberCinematics (Black Pro-Mist, CGI micro-soften, Macro DoF, Booth Motes, Anjuna Pano Evolve) + actioncam_lowpoly.glb (512px JPEG) GoPro 2
// was: const CACHE = 'vire-app-v318';   // Gemini_NEON #853 DOME SHARP CAS (Contrast-Adaptive Sharpening) slider on PANO & PORTALS SETUP
// was: const CACHE = 'vire-app-v317';   // Gemini_NEON #852 on-Quest MFCC 15-viseme AudioWorklet lip-sync (pre-pitch tap, auto-sleep, 20s voice calibration)
// was: const CACHE = 'vire-app-v316';   // Gemini_NEON #851 replace REAL OCCLUSION with MOVIE PROPS button on SETUP page
// was: const CACHE = 'vire-app-v315';   // Gemini_NEON #850 hide flat gray studioWall and default-off curved black facetWall so movie props are unobstructed in Desktop/VR/Passthrough
// was: const CACHE = 'vire-app-v314';   // Gemini_NEON #849 Blender-placed Quest 3 controller rim interaction ball (L/R mirrored) + Quest Holo Fresnel shader on controllers
// was: const CACHE = 'vire-app-v313';   // Gemini_NEON #848 fix noBody regex for cyberdirro_plate.glb (enables fiber-optic hem + 1.5s wipe)
// was: const CACHE = 'vire-app-v312';   // Gemini_NEON #847 pin interaction ball to latched knob/slider cap + full-avatar 1.5s wipe with ROBOT v2 original body & full hide of previous avatar
// was: const CACHE = 'vire-app-v311';   // Gemini_NEON #846 left-wrist DIRRO band tap -> 1.5s synchronized HOLOHAND<->GHOST GLOVE + CYBERDIRRO<->ROBOT v2 morph (preloaded pair + shared holo-hemmed breastplate)
// was: const CACHE = 'vire-app-v310';   // Gemini_NEON #845 HOLOHAND see-through hand mode + fixed fiber-optic breastplate hem (normal + X-column bottom contour)
// was: const CACHE = 'vire-app-v309';   // Gemini_NEON #844 fix TDZ ReferenceError on xr at startup in useAvatarStyle (main.js:522)
// was: const CACHE = 'vire-app-v308';   // #843 ROBOT (avatar_robot_v2) Quest Ghost fiber-optic hem + GHOST GLOVE hand support
// was: const CACHE = 'vire-app-v307';   // #842 CYBERDIRRO PLATE Quest Ghost fiber-optic glowing hem
// was: const CACHE = 'vire-app-v306';   // #841 user-aligned ghost gloves, pre-pinch relaxed pose, no ghost controller, GoPro 1/2 tablet preview fix
// was: const CACHE = 'vire-app-v305';   // #840 CLY3DJ BEANIE eyewear forward offset (fwd: 0.030)
// was: const CACHE = 'vire-app-v304';   // #839 CYBERDIRRO / CYBERDIRRO PLATE, GHOST GLOVE look, deck/sleeve GSAA & edge hygiene
// was: const CACHE = 'vire-app-v303';   // Gemini_NEON_2026-11-25_01:29 #838 RADIUS EVEN-OUT & HAND SMOOTHING defaults set to 0%
// was: const CACHE = 'vire-app-v302';   // Gemini_NEON_2026-11-25_01:07 #837 DJ TOOLS DECK MODE: ORIGINAL / VREAL master switch (platter, slipmat, scratch, spindle, tonearm)
// was: const CACHE = 'vire-app-v301';   // #836 PANO two rows, <TO, LIGHT on PANO; softer visemes, S and M fixed
// was: const CACHE = 'vire-app-v278';   // #814d DIRRO REAL 3 smoother beanie edge
// was: const CACHE = 'vire-app-v277';   // #814c DIRRO REAL 3 4096 skin, detail normals, matte
// was: const CACHE = 'vire-app-v276';   // #814b DIRRO REAL 3 seam fix
// was: const CACHE = 'vire-app-v275';   // #814 DIRRO REAL 3 avatar
// was: const CACHE = 'vire-app-v274';   // #813 DJ avatar eyes track GOPRO 2 up to +/-10 deg N/S/E/W relative to headset, smoothly returning to headset forward gaze beyond 10 deg
// v248   // gemini_neon 2026-11-20: #786 VISUALS double-tap thumbnail activates Pano (DOME) or Image/Video (CYCLOWALL NOW)
// (v187)   // #709 DirroVerse moving matte (plate_matte.mp4)
// (v186)   // #707 DirroVerse banks, WEBCAM + GEAR windows
// (v185)   // #695 fix: #688 left vjdesk.js unparseable in Chrome (DirroVJ failed: Unexpected token ',')
// v176:   // #691 cassettes back to the picture look, dark translucent sides
// v175:   // #689 cassettes: smoked clear shell, paper labels, 3D reels inside
// v174:   // #688 ACID 303 gate / VCA / accent sweep, DSP sleep when stopped, overdrive DC fix
// v173:   // #687 ACID channel +25 % (ACID_GAIN 2.5)
// v172:   // #686 acid! and thumb! floaters
// v153:   // #645 TAP BPM readout mode; toasts mirrored on the tablet in VR
// v147:   // #639 GLASS RAIN on PANO portal frames
// v146:   // #638 DOME GAMMA replaces DOME CONTRAST (PANO page + PORTALS SETUP)
// v131:   // #623 smokier cassette shells
// v130:   // #622 translucent cassette shells, 25 % thinner
// v129:   // #621 3D micro-cassettes (grip from the tray, drop in the well, flip = side B, eject pops up), trigger reel nudge
// v128:   // #620 reel nudge shows: hubs follow the finger, BPM readouts include the nudge
// v127:   // #619 ACID micro-cassettes: factory tapes, TRAY on PREVIEW, load / flip / eject
// v126:   // #618 ACID plate layer (micro-cassette well), cassette deck buttons, LOCK, reel nudge, synced delay
// v125:   // #617 ACID cue follows ACID VOL, +6 dB, 2x ACID page canvas, silver knob bodies, VOL labels up
// v124:   // #616 headset faders / crossfader / pitch fixed (broken by #608); low TB-03 knobs, twist about the tablet face
// v123:   // #615 per-board plank / offset / mirror set on the CPU (no visible repeats)
// v116:  // #607 ACID fixes (cue pre-listen, level, knob angles, VR poke), tablet glass removed
// v115:  // #606 Gemini_acid: Roland Boutique TB-03 upgrade, 7-seg LED, Overdrive/Delay, 76 patterns & 7 tracks, ACID CUE mixer button
// v114:  // #606 Gemini_acid: Updated tb303_panel.png & top-left status typography
// v113:  // #606 Gemini_acid: TB-303 knob rotation ranges (±150°), header kerning & stacked black status
// v112:  // #606 Gemini_acid: TB-303 alignment, PSD cutouts, hitzones & header refinement
// v111:  // #606 Roland TB-303 analog acid synth, presets & tablet interface
// v110:  // #605 MIXER FEEL (knob friction), TARGET LIGHT toggle
// v89:   // #573 HOLO bus source (Holodancer)
// v88:   // #564 SOFT RIM rim / face controls
// v87:   // #563 grabs into the banks, bank right-click menu
// v86:   // #562 SOFT RIM stage, skin scattering at every distance
// v85:   // #560 zoom + speed T-bars in the program T-bar's style; DirroVJ frame tick from a worker
// v84:   // #559 DANCER speed slider
// v83:   // #558 DANCER: RED / CATSUIT, FOG on the STAGE row, PROPS gone
// v82:   // #557 lit A / B bus buttons, CUE
// v81:   // #556 desk runs without the Quest; Quest GO LIVE falls back
// v80:   // #555 bus rows: no BLACK, COMICS
// v79:   // #554 desk two columns, REC info row gone
// v78:   // #553 horizontal program T-bar
// v77:   // #552 T-bars, no DANCER preview
// v76:   // #551 Dancer camera block (pad + zoom bar + ORBIT / HANDHELD / REC)
// was v75: #550 DANCER bus source (dancerdesk.js, FBXLoader)
// was v74: #548 DANCER files, #549 2-row VJ banks
// was v66: #540 redcastle curved portal (weathered concrete + rusty iron trim & handles)
const NET_WAIT = 2500, OFFLINE_HOLD = 30000;
const APP = [
  'index.html', 'spectator.html', 'dirrovj.html', 'vjdesk.html', 'venue.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png',
  ...['artfetch', 'acid-worklet', 'acid-tapes', 'loopbank', 'inklabel', 'whiteboard', 'audio', 'beat', 'bump-worker', 'camtest', 'chat', 'deck-glb', 'deck-inst', 'deck-worklet', 'decode-worker', 'director', 'env', 'fakelight', 'fixedcam', 'fixlook',
    'facetwall', 'flightcase', 'fx', 'dirro-host', 'dirrogram', 'wallfx', 'wallfx-worker', 'gopro', 'goprorec', 'cinematics', 'eyewear', 'vjdude', 'holoscroll', 'airdaw', 'laser', 'realdepth', 'holofx', 'progrec', 'progrec-worker', 'reccopy', 'camfit', 'id3', 'id3write', 'layout', 'ledwall', 'library', 'lookmatch', 'main', 'medialib', 'merge', 'mic-worklet', 'models', 'movieprops', 'neon', 'net-link',
    'keycol', 'lipsync', 'lipsync-worklet', 'neonenv', 'pcampack', 'perfcap', 'sleeves', 'phonelib', 'portal', 'robot', 'robot2', 'skybox', 'skydome', 'traffic', 'spectator-client', 'spectator-host', 'spectator', 'storage', 'stream', 'studio', 'vjdesk', 'dancer', 'dancerdesk', 'holodesk', 'holoplayer', 'comics', 'cxfiles', 'storyboard', 'mooncase', 'drostemaker', 'rgbdgrab', 'recmaster', 'rec-worklet', 'textures', 'tools', 'venue', 'videovinyl', 'vset', 'xr'].map(n => `js/${n}.js`),
  ...['flight_case_kit', 'flight_case_kit_ktx', 'milk_crate', 'milk_crate_ktx', 'mixer_parts', 'neon_sign_glass', 'neon_sign_glass_ktx',
    'record_crate', 'record_crate_ktx', 'turntable', 'avatar/robot', 'avatar/avatar_robot', 'avatar/avatar_robot_v2', 'avatar/dirro_real3', 'avatar/dirro_real3_webp', 'avatar/cyberdirro_plate', 'avatar/ghost_glove_left', 'avatar/ghost_glove_right', 'avatar/cly3dj_beanie'].map(n => `models/${n}.glb`),
  'img/dirrocomics-mark.png', 'img/dirro_emblem.png', 'img/moon_albedo.png', 'img/monolith_360_cutout.webp', 'img/sky_factory.jpg', 'img/sleeve_aged.jpg', 'vjdude/moves_default.json', 'img/booth_front.png', 'img/tb-03.png', 'img/tb-03_cass.png', 'img/micro_cassette.png', 'img/tb03_knob_synth.png', 'img/tb03_knob_fx.png', 'img/tb03_knob_track.png', 'img/tb03_knob_mode.png', 'img/tb03_knob_value.png', 'img/tb03_switch_wave.png', 'models/avatar/gemini_emboss.png', 'models/slipmat_left.jpg', 'models/slipmat_right.jpg', 'models/turntable_ao.json', 'models/turntable_ao.png',
  'vendor/three/three.module.js', 'vendor/qrcode/qrcode.mjs', 'vendor/mp4muxer/mp4-muxer.mjs', 'dirrogram.html', 'retroscene.png', 'mattes/matte1.mp4', 'vendor/three/OrbitControls.js', 'vendor/three/RoomEnvironment.js',
  'vendor/three/loaders/GLTFLoader.js', 'vendor/three/loaders/KTX2Loader.js', 'vendor/three/utils/BufferGeometryUtils.js', 'vendor/three/utils/WorkerPool.js',
  'vendor/three/libs/meshopt_decoder.module.js', 'vendor/three/math/SimplexNoise.js',   // #548 DANCER (desk)
  'vendor/three/loaders/FBXLoader.js', 'vendor/three/lights/RectAreaLightUniformsLib.js', 'vendor/three/lights/RectAreaLightTexturesLib.js', 'vendor/three/libs/fflate.module.js', 'vendor/three/curves/NURBSCurve.js', 'vendor/three/curves/NURBSUtils.js',   // #550 Mixamo FBX dances (desk)
  ...['EffectComposer', 'RenderPass', 'ShaderPass', 'Pass', 'MaskPass', 'UnrealBloomPass', 'OutputPass', 'GTAOPass'].map(n => `vendor/three/postprocessing/${n}.js`),
  ...['CopyShader', 'LuminosityHighPassShader', 'OutputShader', 'GTAOShader', 'PoissonDenoiseShader'].map(n => `vendor/three/shaders/${n}.js`),
  'vendor/three/libs/ktx-parse.module.js', 'vendor/three/libs/zstddec.module.js', 'vendor/three/libs/motion-controllers.module.js',
  'vendor/three/libs/basis/basis_transcoder.js', 'vendor/three/libs/basis/basis_transcoder.wasm',
  'vendor/three/webxr/XRControllerModelFactory.js', 'vendor/three/webxr/XRHandModelFactory.js', 'vendor/three/webxr/XRHandMeshModel.js', 'vendor/three/webxr/XRHandPrimitiveModel.js',
  'vendor/webxr-input-profiles/profilesList.json', 'fonts/Monoton.woff2', 'fonts/ComicBangers.woff2', 'fonts/ComicType.woff2', 'fonts/ComicNeueBold.woff2', 'fonts/NotoDevanagariBold.woff2', 'fonts/NotoDevanagariBoldLatin.woff2', 'graff/graff1.png', 'graff/graff2.png', 'graff/decal_lane.png', 'graff/decal_arrow.png', 'graff/decal_tyre.png', 'graff/decal_oil.png', 'graff/decal_leaves.png', 'graff/decal_poster.png', 'graff/decal_rust.png', 'graff/decal_stickers.png', 'plates/alley1.jpg', 'plates/alley2.jpg', 'plates/alley3.jpg', 'surfaces/cobblestone/diff.jpg', 'surfaces/cobblestone/disp.png', 'surfaces/cobblestone/rough.jpg', 'surfaces/concrete/diff.jpg', 'surfaces/concrete/disp.png', 'surfaces/asphalt/diff.jpg', 'surfaces/asphalt/disp.png', 'surfaces/asphalt/rough.jpg', 'models/props/street_lamp_01.glb', 'models/props/street_lamp_02.glb', 'models/props/covered_car.glb', 'models/props/concrete_road_barrier.glb', 'models/props/exterior_aircon.glb', 'models/props/exterior_aircon_rusted.glb', 'models/props/water_manhole.glb', 'models/props/halloween_pumpkin.glb', 'models/props/vr_glasses.glb', 'models/props/ar_glasses.glb', 'models/props/actioncam_lowpoly.glb',
  ...['generic-hand', 'meta-quest-touch-plus', 'meta-quest-touch-pro', 'oculus-touch-v3'].flatMap(p => ['profile.json', 'left.glb', 'right.glb'].map(f => `vendor/webxr-input-profiles/${p}/${f}`)),
];
const SCOPE = self.registration.scope, PAGE = SCOPE + 'index.html';
let offlineUntil = 0;

// the key a request is saved under: every page address in scope is the one page
function keyOf(req) {
  const u = new URL(req.url);
  if (req.mode === 'navigate' || u.href.split(/[?#]/)[0] === SCOPE) {
    const path = u.origin + u.pathname;
    return path === SCOPE || path === PAGE ? PAGE : path;
  }
  return u.origin + u.pathname;
}
// a redirected response can't answer a navigation, so store a clean copy
async function clean(res) {
  if (!res.redirected) return res;
  const body = await res.blob();
  return new Response(body, { status: res.status, statusText: res.statusText, headers: res.headers });
}
async function save(cache, key, res) {
  if (res && res.ok && res.type === 'basic') { try { await cache.put(key, await clean(res.clone())); } catch {} }
}

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(APP.map(f => {
    const u = new URL(f, SCOPE).href;
    return fetch(u, { cache: 'no-cache' }).then(r => save(c, u, r)).catch(() => null);
  }))));
});
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim())
));
// the page sends the files it loaded before this worker took control, so even the first visit is kept
self.addEventListener('message', e => {
  const urls = (e.data && e.data.cache) || [];
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(urls.map(u => {
    const key = keyOf(new Request(u));
    return fetch(u).then(r => save(c, key, r)).catch(() => null);
  }))));
});
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  if (req.headers.has('range') || /\/vire-music\//.test(url.pathname) || /\.(mp3|m4a|wav|flac|aiff?|ogg|mp4|m4v|webm|mov)$/i.test(url.pathname)) return;   // #177: videos never cached here
  if (/\/api\//.test(url.pathname)) return;   // the PC server's live data (taps)
  const nav = req.mode === 'navigate';
  e.respondWith((async () => {
    const cache = await caches.open(CACHE), key = keyOf(req);
    const saved = () => cache.match(key).then(h => h || cache.match(req, { ignoreSearch: true })).then(h => h || (nav ? cache.match(PAGE) : null));
    // #178: always revalidate with the server (a 304 costs almost nothing): GitHub Pages' max-age=600 otherwise
    // kept yesterday's code for 10 minutes after a push
    const net = fetch(nav ? req.url : req, { cache: 'no-cache' }).then(async res => {
      offlineUntil = 0; await save(cache, key, res); return nav ? clean(res) : res;
    });
    if (Date.now() < offlineUntil && !/\.(m?js|html|json)$/.test(url.pathname) && !nav) {   // #1010 code still asks the network first   // recently offline: saved copy now, refresh quietly
      const hit = await saved();
      if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
    }
    let timer;
    const late = new Promise(res => { timer = setTimeout(res, NET_WAIT, 'late'); });
    try {
      const first = await Promise.race([net, late]);
      if (first !== 'late') { clearTimeout(timer); return first; }
      if (/\.(m?js|html|json)$/.test(url.pathname) || nav) return await net;   // #1010 code and pages never time out to the saved copy: one old module among new ones stopped start-up ('loading modules')
      const hit = await saved();   // network too slow: use the saved copy if there is one
      if (hit) { offlineUntil = Date.now() + OFFLINE_HOLD; e.waitUntil(net.catch(() => {})); return hit; }
      return await net;
    } catch (err) {
      clearTimeout(timer); offlineUntil = Date.now() + OFFLINE_HOLD;
      const hit = await saved();
      if (hit) return hit;
      throw err;
    }
  })());
});
