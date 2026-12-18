# Chibi Fest development
Read ARCHITECTURE.md and TESTING.md before major changes. Read and follow
[the complete map-making guide](docs/skills/map-making-guide.md) before
creating, editing, reviewing or debugging maps. Keep per-map plans, specs,
evidence and decisions together. Get approval for layout changes and ask
before skipping any guide step.

Keep deterministic simulation independent of rendering, network transport
and UI. Keep outcomes server authoritative. Extend shared registries and
centralized tuning. Preserve save compatibility and unrelated edits.
Add regression tests before fixes, cover new content, check resource
cleanup and run relevant suites and npm run verify. Document changes,
report actual results and inspect screenshots before making visual claims.

For zombie windows, follow Nino Theater’s approach design. Avoid straight,
dead-end spawn hallways like the Coin Rush starting recesses. Give each
approach a sharp corner that hides the spawn or lead it into an exterior
space with the spawn out of sight. Check sightlines from the playable side
with all boards removed and verify the actual zombie route matches the scene.
