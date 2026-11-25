# Deploy to Coolify and Discord

## 1. Deploy the bundled models

The repository includes the character SDP packs under `assets/nkas-chibi` and the detached gun GLBs under `public/guns`. The Dockerfile copies both into the image. Remove any old Coolify mounts at `/assets/nkas-chibi` and `/app/dist/guns` so they do not hide the bundled files, and leave `MODEL_DIR` unset to use the image default.

Lobby artwork and portraits can still be supplied from private storage. If you already mounted them, keep those mounts.

| Coolify host directory (example) | Container mount |
| --- | --- |
| `/srv/nikke-br/art` | `/app/dist/art` |
| `/srv/nikke-br/portraits` | `/app/dist/portraits` |

## 2. Configure Coolify

1. Create an application from `FutureDeveloperZ/nikke-br`, branch `main`. Connect a GitHub App or deploy key if the repository is private.
2. Select the **Dockerfile** build pack, base directory `/`, Dockerfile `/Dockerfile`, and exposed port `3101`. Assign an HTTPS domain such as `https://br.example.com`. The app serves HTTP and WebSockets on the same port. Keep one replica because matches live in memory.
3. Set these runtime environment variables in Coolify:

   | Variable | Value |
   | --- | --- |
   | `DISCORD_CLIENT_ID` | Enikk Discord application ID |
   | `DISCORD_CLIENT_SECRET` | OAuth2 client secret for that same application |
   | `DISCORD_BOT_TOKEN` | Optional. Enables Discord-backed Activity membership verification |
   | `MONGODB_URI` | Connection URI reachable from the Coolify container |
   | `MONGODB_DB` | The database Enikk uses, normally `enikk` |
   | `OWNER_IDS` | Optional comma-separated Discord IDs matching Enikk's ban exceptions |

   OAuth sign-in and inventory access work without a bot token. In that mode the server verifies the player’s Discord identity and uses the instance ID provided by the client to group the room.

   Use a MongoDB account with read access to `wishInventories` and `bans`. Use the Mongo service hostname or a reachable database endpoint. A container's loopback points to that container. Leave `ALLOW_PRACTICE` unset in production. The Dockerfile supplies `MODEL_DIR`, `HOST`, and `PORT`.

4. Deploy. Set Coolify's HTTP health check to `/api/config` on port `3101`. Confirm that the public HTTPS URL serves `/api/config` and `/models/c010_00.sdp` before configuring Discord. The proxy must forward WebSocket upgrades on `/socket`.

[Coolify Dockerfile builds](https://coolify.io/docs/applications/builds/dockerfile) · [Persistent storage](https://coolify.io/docs/knowledge-base/persistent-storage)

## Cloudflare Tunnel origin

The container listens on `0.0.0.0:3101` by default. In Cloudflare Zero Trust, add a **Published application** route with your public hostname, for example `br.example.com`, and an HTTP service reachable from `cloudflared`.

| Where cloudflared runs | Service URL |
| --- | --- |
| On the Coolify host, with container port 3101 published to host loopback | `http://127.0.0.1:3101` |
| In a container on the same Docker network as the game | `http://<game-container-network-alias>:3101` |

Use the Cloudflare public hostname in Discord’s URL Mapping. If the tunnel routes directly to the game, it supplies public HTTPS. The Coolify app does not need a separate public HTTPS listener for that route. Keep the origin port private.

[Cloudflare Tunnel routing](https://developers.cloudflare.com/tunnel/concepts/routing/)

## 3. Configure Discord

1. Open the Enikk application in the Discord Developer Portal. Under **OAuth2 → Redirects**, add `https://127.0.0.1` for the Embedded App SDK OAuth flow.
2. Enable **Activities** for that application. Under **Activities → URL Mappings**, map the root prefix `/` to the Coolify hostname, for example `br.example.com`. Use the same HTTPS origin for the page, API, assets, and WebSockets.
3. Use the default **Launch** entry point. If using Enikk's existing application, deploy the Enikk bot build that preserves this global Activity entry point when registering slash commands. That compatibility change lives in the Enikk repository.
4. Launch the Activity from the Discord App Launcher using an account authorized to test the application. Verify it can load your Locker and equip an owned Nikke, then invite another tester and ready up in the same instance. Follow Discord's distribution settings when making the Activity available outside the development team.

[Discord Activity setup](https://docs.discord.com/developers/activities/building-an-activity) · [Discord multiplayer and instance verification](https://docs.discord.com/developers/activities/development-guides/multiplayer-experience)
