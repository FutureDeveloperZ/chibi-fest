# Progress
The user confirmed the three games in Nikke Shooter as the baseline. Git metadata lives in ../chibi-fest.git. Only the orphan checkout contains new development. No deployment or original Git history.

## First integrated build
- Typed simulation supports eight existing modes, menu-to-results, local rewards, replay and parties. Headless tests cover rules and room cleanup.
- 397 models and 6,060 clips checked. Real-time pier, character preview, search, saved outfits, discovery artwork and four-map survival implemented. First-person cameras added to Strike, Zombies and Royale.
- Production browser pass 3 completed offline Cube Chase input, Zombies defeat, replay and saved career, zero socket or request events during the sampled Cube Chase gameplay. Two independent browser contexts joined, cancelled and released a private room.
- First-person upgrade & map visual overhaul completed for Battle Royale and Zombies: pluggable `FirstPersonRig`/`TopDownRig`, pointer-lock settle & Escape-race fixes, ADS/reload/hit-registration, weapon viewmodel, procedural PBR surfaces, bunker/avenue architecture, lighting/fog/sky, and tactical map overlay. Verified end-to-end in solo (`tools/fps-check.mjs`, including switching back to top-down Cube Chase) and two-client multiplayer (`tools/fps-party.ts` for both Zombies and Battle Royale) with zero page errors and clean room release.
- Recheck after updates. Current priorities are mode fidelity, social interactions, mobile and frame time. See the parity ledger and known issues. No external publication.

## Rewrite
See [migration status](REWRITE_PROGRESS.md) for current implementation and evidence.

- Emote wheel slots and the close button stay anchored during hover, keyboard focus and press.
- The Play lobby shares its map selector between solo and party leaders. Party members see the current room map.
