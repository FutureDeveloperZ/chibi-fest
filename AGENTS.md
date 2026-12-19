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

## Release verification

Before releasing a web update, run `npm run build` and `npm run verify`.
Confirm that `dist/index.html` references hashed JS and CSS and that
`dist/version.json` exists. Record the live build ID before deploying.

After deploying, run these commands against the public production origin
with `origin` set to its HTTPS URL:

```sh
for path in / /index.html /version.json /sw.js; do
  curl -fsSI "$origin$path"
done
curl -fsS "$origin/version.json"
curl -fsS "$origin/" | grep -oE '/assets/[^"]+\.(js|css)'
curl -fsSI "$origin/assets/<hashed-js-filename>"
curl -fsSI "$origin/assets/<hashed-css-filename>"
```

Use the actual JS and CSS filenames from the HTML. Confirm the live version
matches the released build and differs from the previous live version. Expect
`Cache-Control: no-cache, must-revalidate` on the first four routes and
`Cache-Control: public, max-age=31536000, immutable` on both hashed assets.

Smoke-test on a phone or mobile browser profile with caching enabled. Keep a
tab on the previous build, change a preference, start a solo match, and
background the tab before deploying. After deploy, foreground the tab and
confirm the match continues. Return to the lobby, tap **Refresh site**, and verify
that the prompt clears and the preference survives. Report the actual header
and mobile results before marking the release verified. See the
[deployment guide](HOSTING.md#check-a-deployment) for CDN rules and legacy
service worker behavior.
