# Before migration
Node 26.15.0. On this checkout all 91 Node tests passed in 6.36 s.
The production build passed with bundler warnings including a static
import of the simulation alongside a dynamic one. Vite took 1.63 s.
The initial working tree includes existing local changes to play.tsx
and an untracked video. Leave them intact.
The lobby exposes three Zombie maps. Map zero owns code also used by the
Coin lift. The two surviving maps shade architecture using custom GLSL.
Both need explicit scene lighting integration. Shots already emit impact
events but carry no incident direction. Software WebGL measurements are
for repeatability, not a physical device frame-rate claim.
