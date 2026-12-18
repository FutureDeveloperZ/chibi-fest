# Chibi Fest Zombies · English voice session

## The Ringmistress · preferred announcer take

Use one adult female supernatural host for every round and pickup. She runs the festival and secretly bets against the players. The six squad reads below are an alternate version. Record only one version for each event.

### Copy into the voice or style field

> An adult woman with a rich, unmistakably feminine low mezzo voice. Clear American English, a warm chest resonance, a little velvet rasp, and a bright, wicked smile just behind the words. You're the host of a haunted carnival, watching one survivor who keeps spoiling your fun by staying alive. Lean close for the warning, then throw the prize announcement across a packed theater. Give each call one dramatic turn in pitch. Stretch the stressed vowel, snap the consonants shut, and leave sudden silence. When they survive, let real disappointment slip through the sweetness. When the horde arrives, you can barely contain your delight. Keep the words clear over gunfire. Save the full roar for a rare reward. Avoid a steady growl, a singsong rhythm, or laughing after every line.

### Session notes

Use announcer-sheet.csv for the 16 dry mono 24 kHz masters. Put only spoken text in the dialogue field. Record a close, conspiratorial take and a full stage take for each cue. Alternate intensity across variants. Keep rewards under 1.5 seconds and warnings under 2 seconds. For a quick audition, read **Still breathing?** then **Max ammo!** then **Oh, this one's going to hurt.** Listen for disbelief, triumph and sudden menace from the same woman.

For the mix, keep the natural voice centered and clear. Try a quiet duplicate pitched down four semitones, delayed 25 ms and mixed 16 dB below the lead. Send the last stressed vowel into a short dark hall with a 0.7 second decay. Leave the dry recordings clean. Bypass squad radio filtering and squelch when implementing this version. The game loads one shared announcer bank. To rebuild, place ElevenLabs v3 Brittney downloads in `.cache/audio/takes/<cue>.src`, run `tools/audio/voices.py` then `tools/audio/mix.py` with the audio Python environment and FFmpeg with Rubber Band. Run `node tools/audio/check.mjs` to render the game mix.

| Cue | Spoken text | Direction |
|---|---|---|
| first | Welcome back, little survivors. | Start almost in the player's ear. Smile slowly through survivors. |
| wave | Here they come! | Float here up high, then drop hard onto come. |
| wave2 | More hungry mouths. | Savor hungry. Let mouths trail off in a satisfied hiss. |
| wave3 | Again! | A sudden delighted command. Stretch the second syllable, cut it dead. |
| alert | Oh, this one's going to hurt. | A little laugh on Oh. Lose the smile completely before hurt. |
| clear | Still breathing? | Genuine surprise rising into a teasing question. |
| clear2 | How disappointing. | Start sweet. Sink through the middle syllables with a sigh. |
| clear3 | Enjoy the silence. | Soft invitation. Hold the first vowel of silence, then vanish. |
| ammo | Max ammo! | Bite down on Max. Open up into a big ringing AM, then fall on mo. |
| ammo2 | Ammo replenished! | Bright first word. Roll down into a low, decisive finish. |
| double | Double points! | Bounce the two syllables of double, pause a hair, then hammer points. |
| double2 | Twice the points! | Let twice hiss with greed. Jump up on points and stop short. |
| purge | One hit kills! | Three beats getting closer together. Growl lightly on kills. |
| purge2 | Purge! | Low chest attack. Bloom into a fierce sustained vowel, snap the ending shut. |
| repair | Barricades restored! | Grand ceremonial opening. Drop into a sly smile on restored. |
| repair2 | Windows sealed! | Make windows light and quick. Draw sealed down like a closing door. |

## Alternate squad version

**Direction for the squad cast**  
You just fought your way through a crowded room. Someone you care about is an arm’s length away. Talk to them. On a warning, let the danger interrupt whatever you were about to say. On a clear, let your shoulders drop before you speak. On a pickup, give the useful information first, then let your personality show. Keep the breath and the little changes of mind. No announcer voice, constant shouting, forced gravel or uniform rise at the end.

## Recording method

For a voice model, combine the cast description with the individual direction in the style field. Put only the dialogue in the spoken text field. Use one consistent original adult speaker per bank. For actors, read the situation first, then perform the line without reading the note aloud.

Record three takes per cue. Try an intimate read, a read over nearby gunfire, then one improvised emotional turn using the same words. Pick the clearest take in a live mix. Aim for 0.6–1.5 seconds for pickups and ordinary warnings, up to 2 seconds for openings and fifth-wave alerts. Shorten the pause before speeding up speech. Keep the start of the word intact.

The first cue opens the match. Wave variants rotate on ordinary rounds, alert plays every fifth round, and clear variants rotate at round end. The player hears their own role for rounds and the collector’s role for shared pickups. Purge enables one-hit kills. Repairs restore window boards. A new wave can be any round, so avoid specific round numbers or locations.

## Delivery

Export the selected 96 dry mono WAVs at 24 kHz using the filenames in recording-sheet.csv. Leave about 50 ms before speech and 100 ms after. No music, gunfire, radio EQ, reverb or squelch. The game mixer adds radio treatment. Keep raw masters separately. Each role needs 16 selected takes. The alternate lines are separate cues.

## The captain · lead · c010 · AR

Adult woman, low mezzo, warm grain, American English. You lead by making the next move sound possible. Start commands low and land hard on the verb. After a win let us hear how scared you were for everyone. Never bark every word.

| Cue | Spoken text | Direction |
|---|---|---|
| first | Stay close. Here we go. | Quiet check-in, then commit on go. |
| wave | Contact! Hold your ground. | Snap up on contact, settle low. |
| wave2 | Another wave. Eyes up. | A breath of fatigue, then sharp focus. |
| wave3 | They're coming through! | Interrupt yourself, punch through. |
| alert | That's a lot of them. Close ranks! | Surprise slips out, recover command. |
| clear | Clear. Everybody good? | Release the breath, genuinely ask. |
| clear2 | We held. Nice work. | Small disbelief, then pride. |
| clear3 | Last one's down. | Let down stretch and fall. |
| ammo | Max ammo. Stock up! | Strong first beat, brisk finish. |
| ammo2 | Ammo's full, squad. | Relief, glance around the team. |
| double | Double points. Push! | Build to a short decisive push. |
| double2 | Twice the points. Go! | Bright, seize the opportunity. |
| purge | Purge! One shot each! | Punch both key words separately. |
| purge2 | One hit kills. Make it count. | Measured first half, urgent finish. |
| repair | Barricades are back up. | Even reassurance, lift on back. |
| repair2 | Windows secured. Good. | Check the perimeter, soften on good. |

## The daredevil · spark · c011 · SG

Adult woman, bright forward mezzo, quick American English with a little rasp when excited. You enjoy getting away with things. Let a smile sneak up halfway through a line. The fifth wave should wipe it off your face. Avoid squealing.

| Cue | Spoken text | Direction |
|---|---|---|
| first | Bet I get the first one! | Tease a teammate, grin on first. |
| wave | Oh, here they come! | Start delighted, accelerate. |
| wave2 | More already?! | A startled upward leap, then laugh in the breath. |
| wave3 | Another wave? Let's dance! | Playful challenge, swagger on dance. |
| alert | Wait... that many?! | The grin vanishes. Let many crack. |
| clear | Ha! We got 'em! | One real burst of laughter, then words. |
| clear2 | Did you see that?! | Turn to a friend, seeking a reaction. |
| clear3 | Okay, that was close. | Breathy relief, slow down on close. |
| ammo | Max ammo! Yes! | Pop the call, celebrate after it. |
| ammo2 | Full ammo. My turn! | Smug, then eager. |
| double | Double points! Race you! | Fast challenge with a smile. |
| double2 | Twice the points?! Oh, I love this! | Tiny double take, then pure joy. |
| purge | Purge! Watch this! | Call out, then show off. |
| purge2 | One hit! That's all it takes! | Amazed at how easy it is. |
| repair | Boards are back up! | Upbeat, stress back. |
| repair2 | Windows fixed. Ta-da! | A tiny flourish, no singing. |

## The skeptic · scout · c012 · RL

Adult woman, smoky lower register, conversational American English. You make dry jokes to settle your nerves. Give the setup very little weight, then let the last word turn the joke. When danger is real, drop the joke immediately.

| Cue | Spoken text | Direction |
|---|---|---|
| first | So much for a quiet night. | Almost to yourself, rueful fall. |
| wave | Oh, good. More. | Fake optimism, flat punchline. |
| wave2 | We've got company. | Pitch dips on company, alert underneath. |
| wave3 | Hear that? They're back. | Listen in the gap, then warn. |
| alert | Too many. Way too many. | Real fear breaks through on way. |
| clear | Clear. For now. | Short relief, suspicious afterthought. |
| clear2 | Well, we're still here. | Surprised, faint crooked smile. |
| clear3 | That's the last one. I think. | Confident, then quietly reconsider. |
| ammo | Max ammo. Finally. | Relief through clenched teeth. |
| ammo2 | Full ammo. Missed you. | Affectionately address the weapon. |
| double | Double points. I'll take it. | Casual start, pleased finish. |
| double2 | Twice the points. Now we're talking. | Smile slowly opens the sound. |
| purge | Purge. One shot, one kill. | Two crisp, satisfied beats. |
| purge2 | One hit kills? Convenient. | Eyebrow up, amused drop. |
| repair | Barricades fixed. Again. | Brief sigh before again. |
| repair2 | Windows boarded. For now. | Dry warning with a soft finish. |

## The protector · support · c013 · MG

Adult woman, full rounded alto, gently Southern American English. You are looking straight at a teammate who nearly got hit. Warm sustained vowels, then a sudden firm edge when someone needs to move. Reassure one person at a time.

| Cue | Spoken text | Direction |
|---|---|---|
| first | With me, okay? Stay close. | Warm eye contact, gentle insistence. |
| wave | Here they come. I got you. | Urgent first half, steady the second. |
| wave2 | More coming! Stay together! | Project across the room, lean on together. |
| wave3 | Heads up, sweetheart! | Immediate protective reflex, no flirtation. |
| alert | Get close! There's too many! | A flash of panic, keep words clear. |
| clear | All clear. You hurt? | Exhale, then turn to check someone. |
| clear2 | We're safe. Take a breath. | Warm descending pitch, ease the pace. |
| clear3 | Everybody made it? | Ask with hope and a trace of worry. |
| ammo | Max ammo, everyone! | Share good news across the squad. |
| ammo2 | Ammo's full. You're set. | Firm reassurance to one person. |
| double | Double points! Go get 'em! | Cheer from behind cover. |
| double2 | Twice the points, honey! | Delighted discovery, warm ending. |
| purge | Purge! One hit'll do it! | Confident, clearly stress one. |
| purge2 | One shot each. Save your ammo. | Calm advice, clip the last phrase. |
| repair | Barricades fixed. We're good. | Tension drains out mid-line. |
| repair2 | Windows are boarded up! | Call across the room with relief. |

## The lookout · watch · c020 · SR

Adult woman, clear cool midrange, contemporary British English. You see danger half a second before the others. A small intake of breath leads into precise, quiet calls. Let the pitch jump on the single most important word. Keep the voice supported, never whispered.

| Cue | Spoken text | Direction |
|---|---|---|
| first | Movement. Stay sharp. | Quiet observation, crisp command. |
| wave | Contact. Several more. | Count silently in the pause. |
| wave2 | New wave. Same drill. | Firm rhythm, a hint of confidence. |
| wave3 | They're moving in. | Pick up speed into in. |
| alert | Large group! Brace yourselves! | Break the usual quiet, sharp alarm. |
| clear | Clear. No movement. | Listen for an instant between phrases. |
| clear2 | Last target down. | Precise, restrained satisfaction. |
| clear3 | Quiet again. | Surprise yourself with a soft smile. |
| ammo | Max ammo confirmed. | Lift ammo, release confirmed. |
| ammo2 | Full reserves. | A small pleased breath, firm finish. |
| double | Double points. Take the shot. | Cut cleanly between report and order. |
| double2 | Twice the points per kill. | Emphasize twice, finish quietly. |
| purge | Purge active. One hit. | Compact, decisive, lower the last note. |
| purge2 | One shot will do. | Cool confidence, tiny smile. |
| repair | Barricades restored. | Relax the jaw on restored. |
| repair2 | Windows secure. | Two distinct beats, then silence. |

## The improviser · relay · c022 · SMG

Adult woman, light textured midrange, conversational American English. Thoughts arrive while you speak. Let the first phrase tumble out, take a tiny beat, then land the useful information cleanly. You get proud when a plan works. Avoid a synthetic assistant cadence.

| Cue | Spoken text | Direction |
|---|---|---|
| first | You hear me? Good. Let's move! | Check the channel, brighten on good. |
| wave | Got movement! Here they come! | Rush the discovery, land the warning. |
| wave2 | New wave. Oh, here we go! | A quick surprised pitch turn on oh. |
| wave3 | They're back! Heads up! | Speak before the thought is finished. |
| alert | Hang on... that's a whole swarm! | Catch your breath, then urgent and clear. |
| clear | Wave clear! We did it! | Relieved first, delighted second. |
| clear2 | We're clear. Still with me? | Shift from report to personal check-in. |
| clear3 | Nothing moving. Nice. | Listen, then allow a tiny grin. |
| ammo | Max ammo! Check your gear. | Bright announcement, brisk practical finish. |
| ammo2 | Full ammo, all of us! | Discover the team benefit mid-sentence. |
| double | Double points! Right now! | Stress the time window, punch now. |
| double2 | Points just doubled! | Delighted realization, land doubled. |
| purge | Purge is up! One hit! | Fast pickup, separate the last two words. |
| purge2 | One hit kills! Go, go! | Clear information, two quick pushes. |
| repair | Boards are up! It worked! | Surprise turns into pride. |
| repair2 | Every window's fixed! | Lift on every, settle on fixed. |


## Installed Ringmistress session

ElevenLabs v3, Brittney (esy0r39YPLQjOczyOib8), one take per event. The importer speeds up delivery by 17 percent without raising pitch. The mixer layers a low double, a dark hall and one quiet reflection. The 32 kHz mono MP3 contains 16 one-shot cues on the Voice slider. The game rotates variants across the entire team.

| Cue | Generation input |
|---|---|
| first | [sinister, smiling] Welcome back, little survivors. |
| wave | [excited] Here they come! |
| wave2 | [menacing] More hungry mouths. |
| wave3 | [shouts] Again! |
| alert | [mocking] Oh, this one's going to hurt. |
| clear | [teasing] Still breathing? |
| clear2 | [disappointed] How disappointing. |
| clear3 | [whispers] Enjoy the silence. |
| ammo | [gleeful] Max ammo! |
| ammo2 | [triumphant] Ammo replenished! |
| double | [excited] Double points! |
| double2 | [playful] Twice the points! |
| purge | [fierce] One hit kills! |
| purge2 | [shouts] Purge! |
| repair | [triumphant] Barricades restored! |
| repair2 | [confident] Windows sealed! |
