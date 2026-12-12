# Progress
The user confirmed the three games in Nikke Shooter as the baseline. Git metadata lives in ../chibi-fest.git. Only the orphan checkout contains new development. No deployment or original Git history.

## First integrated build
- Typed simulation supports eight existing modes, menu-to-results, local rewards, replay and parties. Headless tests cover rules and room cleanup.
- 397 models and 6,060 clips checked. Real-time pier, character preview, search, saved outfits, discovery artwork and four-map survival implemented. First-person cameras added to Strike, Zombies and Royale.
- Production browser pass 3 completed offline Cube Chase input, Zombies defeat, replay and saved career, zero socket or request events during the sampled Cube Chase gameplay. Two independent browser contexts joined, cancelled and released a private room.
- First-person upgrade & map visual overhaul completed for Battle Royale and Zombies: pluggable `FirstPersonRig`/`TopDownRig`, pointer-lock settle & Escape-race fixes, ADS/reload/hit-registration, weapon viewmodel, procedural PBR surfaces, bunker/avenue architecture, lighting/fog/sky, and tactical map overlay. Verified end-to-end in solo (`tools/fps-check.mjs`, including switching back to top-down Cube Chase) and two-client multiplayer (`tools/fps-party.ts` for both Zombies and Battle Royale) with zero page errors and clean room release.
- Recheck after updates. Current priorities are mode fidelity, social interactions, mobile and frame time. See the parity ledger and known issues. No external publication.

## Airfield Gate 01
- Built an editable Blender scene and integrated its GLB as the first Zombies map. The old enclosed version remains playable as Nacht der Untoten. The new map has a permanent opening to the crash site, a functional dispatch console, two unlockable rooms, five breach points and shared collision geometry.
- Verified a Blender re-export, a Cycles render, seven Three.js camera views, a cached production run with network disabled, and all 38 tests. The navigation suite exercises 50 paths from windows to points inside and outside.
- See [the editing guide](tools/airfield/README.md) and [captures](artifacts/airfield). Ground-level movement only. Physical device performance remains unverified.
- Two Chromium clients joined a local private room. A survivor crossed the breach in the authoritative match. Pause, resume, cancellation and room cleanup passed. The camera-relative movement test now guards against catching the left jamb when sprinting straight from spawn. Repeated the offline run through to the aircraft after that fix.
