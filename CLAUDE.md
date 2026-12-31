# r3ai.dev

Robert Goodson's personal site. Read `README.md` for how content, the build and publishing work.

## Working on the site

- Edit `src/`, `content/`, `static/`, `build.mjs` or `worker/`. Never edit `dist/` by hand: run `node build.mjs` and commit the rebuilt `dist/` with the change.
- Pushing to `main` publishes. Cloudflare deploys the Worker `r3ai-dev` from this repo within a minute or two.
- The service worker (`src/sw.js`) is network-first, so published changes show up right away. If you change what it caches, bump the `PAGES` cache name.
- The service worker must never handle Google Maps (`maps.googleapis.com`, `maps.gstatic.com`). Its cache-first rule for scripts from other sites once saved the Maps loader, and the stale copy made Google refuse the Call Center map with `NotLoadingAPIFromGoogleMapsError` (23 December 2026).
- Everything under `/api/` needs `run_worker_first` too (31 December 2026): the static 404 page was answering `/api/requests`, `/api/hit` and `/api/ask` before the Worker saw them.
- No dependencies and no framework. Keep it that way unless Robert asks otherwise.
- Every unlisted `/work/<name>/` page needs its path in `run_worker_first` in `wrangler.jsonc`, or the static 404 page answers before the Worker sees the key (found 20 November 2026; Clarus van was missing).
- Everything pushed must be mobile ready. This is Robert's standing rule (10 October 2026). Before pushing, check every new or changed page, post, game or tool at phone width (about 390 px wide, and sideways for games), and give anything interactive touch controls. A game that needs a keyboard or controller is not finished. The rule applies to work from 10 October 2026 forward. Pages and games already on the site before then do not need to be gone back over unless Robert asks.
- To test with the request form working, run `npx wrangler dev --local` after `npx wrangler d1 execute r3ai-requests --local --file worker/schema.sql`. Ask the site needs Cloudflare's AI service, which has no local version, so test it on the live site.

## Things Robert may ask for

- "Any new post requests?" Query the D1 database `r3ai-requests` (table `requests`, `status = 'new'`) through the Cloudflare connector.
- "Approve request N" or "mark it posted". Update `status`, `public_title` and `post_url` as described in `README.md`. Write `public_title` yourself as a short neutral topic. Never copy the visitor's wording, name or email into it.
- "Which posts are people reading?" or "What are people asking?" Query the `hits` and `asks` tables in the same database (queries are in `README.md`).
- A new post. Add `topics` to its header, and after building run `node tools/og.mjs <slug>` so it gets a link preview picture.
- Photos for project cards. `projectCards()` in `build.mjs` already supports an `image` on each project. Pictures are only switched on for the games page (`pictures: true`); turn them on for the section pages once every card there has one.

## The bus tracker (unlisted)

- It lives in `worker/private/lobby-display.html` and `worker/transit/`; `README.md` has the map under "The bus tracker". Its look is Robert's clear glass (29 December 2026): the map fills the screen; the logo, LC TRANSIT in capitals, clock and temperature share one tile at the bottom left, the same width as the bus times on the right; alerts are a slim bar over the map only; the panels are very see-through with only a trace of frost. Daylight glass while the sun is up, night glass after dark (`setLook`; `?look=day` or `?look=night` holds one). He took the weather panel off the right side so the five cards could be as large as possible: do not add anything back there. On phones the title bar stays at the top.
- The lobby screen's QR code opens Google Maps directions by public transport from 1155 Ryan Street with the destination left blank (Robert's choice). It is baked into the page as an SVG; the address it holds is in the comment above it.
- After changing it, check 1920 by 1080 with `?lobby=1&demo=10:20` in both looks, about 1366 and 1024 wide, 390 wide and a phone sideways. No route or stop name should be cut off.
- "Post an alert" or "add a notice": insert a row in `transit_alerts` through the Cloudflare connector, with Spanish wording in `title_es` and `body_es`, and an `ends_at` (UTC) unless Robert says it is open-ended. "Take the alert down": delete the row.
- Its map is Google Maps (2 December 2026, Robert's choice), not Leaflet or OpenStreetMap, using `GOOGLE_MAPS_BROWSER_KEY` written into the page by the Worker.
- Buses go by the last part of Zonar's fleet number: `0609-47` is Bus 47, on the page and in conversation.
- "Bus N is on Route R today": insert into `transit_overrides` (`bus` can be the short number, such as `47`).
- "New GTFS": unzip it, run `node tools/gtfs.mjs <folder>`, run `node tools/transit-test.mjs`, then commit.
- After changing anything in `worker/transit/`, run `node tools/transit-test.mjs`.
- A bus gets a route only after passing three of that route's own stops in order; until then it is grey with no route. That wait at the start of the day is intended. Do not bring back route guesses from the line a bus is following: the drive in from the facility along Broad Street fooled them (6 October 2026).
- Each route runs 11 trips a day with a lunch break: nothing leaves at 12:45 pm. Buses keep their routes through it, so they should not go grey after the 1:45 pm departure.
- The tracker follows the buses every minute on weekdays through a Cloudflare schedule (`triggers` in `wrangler.jsonc`, `tick` in `worker/transit/live.js`), whether or not the page is open. If buses are grey with no route long after leaving the terminal, check that the schedule is still running: `SELECT t FROM transit_state WHERE k = 'tick'` should be under two minutes old.
- Positions come from Zonar and Geotab, each bus using whichever heard from it last. "Why isn't bus N showing?": open `<page address>/live?debug=1` first.
- Paratransit vans (Geotab names 609-002 to 609-008) are not buses and must never reach the lobby display. Their positions go only to the Para-Transit app through `live?vans=1`, which requires the `PARA_FEED_KEY` secret header. Never relax that check.
- The Zonar and Geotab logins are Worker secrets. Never write them into a file, a commit or a command.
- Stop passages (since 30 October 2026): every refresh, `worker/transit/log.js` records when each matched bus passed each stop into `transit_passages` (route, trip, stop, time, delay; no positions, nothing about riders). The Lake Charles Digital Twin uses it to check modelled run times. "How late was Route 2 this morning?" is a query on that table. A failure there is logged and never stops the tracker.

## City Navigator (unlisted, temporary)

- A rider guide for Robert's leadership class bus exercise: `worker/private/get-around.html`, with its `UNLISTED` entry in `worker/index.js`. `README.md` has the details under "City Navigator". Robert named it City Navigator; its address stays `/work/get-around/`. Its look is bright frosted glass for reading in full sun (near-black on near-white, large type), more solid than the tracker's clear glass. Keep that contrast in any change. It opens on a start screen (a live sentence about the next bus, the five routes, a Where to? search, three ways in) over a full-screen map; the tabs appear after that. On a phone the panel is a sheet with three heights. Robert asked for this landing on 11 October 2026 and wants it to feel like a new Apple interface: keep it uncluttered.
- Its link went out to the class by email and QR code on 11 October 2026. Never change its address or key.
- After changing it, check it at phone size (about 402 by 690, which is an iPhone 17 Pro in Chrome) with location on and off, on a weekday time and on a day with no service.
- It switches off at `until` in its `UNLISTED` entry. Its `live` address must keep refusing `?vans=1` and `?debug=1`.

## Call Center (City staff only)

- The Public Works call center's transit page: `worker/private/call-center.html` at `/work/call-center/`, with `worker/callcenter/access.js`. `README.md` has the details under "Call Center". Robert asked for it on 16 October 2026: live bus locations, time to next stop, late or on time, and Google search with step-by-step directions are what matter most. Keep those first.
- Only `@cityoflc.us` emails get in, through Cloudflare Access (one-time code by email, 15-day sessions). The Worker checks the Access token itself and refuses everything until `CALL_CENTER_ACCESS_TEAM` and `CALL_CENTER_ACCESS_AUD` are set. Never add a way around that check.
- Map and search are Google only (Robert's choice): no OpenStreetMap, and no built-in list of places. Its `live` address must keep refusing `?vans=1` and `?debug=1`.
- "Stop N has a bench and shelter": upsert into `transit_stop_features` (each feature 1, 0 or NULL for not checked) through the Cloudflare connector, with `updated_by` set to Robert's request and `updated_at` to now. Editors on the page are the addresses in `CALL_CENTER_EDITORS`.
- After changing it, check it at about 1440 wide, 1024 wide and 390 wide, with `?demo=10:20`.

## Limiting Factor (unlisted)

- A tool Robert is developing for local governments: staff log what holds a service back, and it ranks the limits by monthly cost and age. It lives in `worker/private/limiting-factor.html` and `worker/limits/api.js`; `README.md` has the map under "Limiting Factor". It keeps its own blues, greens and clear glass (from before the October 2026 Liquid Glass restyle) with its own type (Overpass and IBM Plex), in light and dark.
- The data is in the `lf_*` tables of `r3ai-requests`. It holds the Transit Division's real services, steps and roles, which Robert and his staff edit on the page; do not overwrite them from here without asking. Rows with `example = 1` are made-up samples. Never write a real person's name into a report.
- After changing it, test with `npx wrangler dev --local` (the AI summary only works on the live site).

## Wendy's ChatGPT guide (unlisted)

- `worker/private/wendy-guide.html` at `/work/wendy-guide/<key>/`, a personal guide for Public Works Director Wendy Robinson written by Clarus (31 October 2026). It keeps Clarus's look and British spelling; the citywide guide for all employees is separate and in American English. Never change its address or key once Robert sends it.

## Bethany's card (unlisted)

- `worker/private/bethany-card.html` at `/work/bethany-card/<key>/`: a 3D business card for Bethany Doty that a stealth jet delivers (3 November 2026). It keeps its own bone and navy look. Never change its address or key once Robert sends it.
- `worker/private/bethany-doty.html` at `/work/bethany-doty/<key>/`: the everyday digital business cards for Robert and Bethany (4 November 2026: Robert's added at his request). A Robert / Bethany / Both switch at the top (radio buttons, works without JavaScript); `?c=robert` or `?c=bethany` opens one card, no `c` shows both. Each card has Save (a vCard baked into the link), Email, Share and a QR code of its own `?c=` address; Both have Call (each person's cell); both share the office line (337) 491-1253. The card faces copy Robert's real City business card (white stock, City seal taken from the tracker page, CITY OF LAKE CHARLES / ONE Lake Charles header, Transit Department block, Tinos as Times New Roman, indigo #2f2a6b); Bethany's is the same layout. Keep them matching his paper card. The QR codes are baked into the page, so changing the key means making new ones. Never change its address or key once shared.

## Clarus van demo (unlisted)

- `worker/private/clarus-van.html` at `/work/clarus-van/<key>/` (4 November 2026): a 3D Transit 350 paratransit van with a black Clarus puck on every smart system, product cards and a build-your-own total. It keeps its own dark studio look. Products, prices and citations live in `PRODUCTS` in the script; everything about pricing and savings is labelled illustrative because Clarus is a concept. Check it at 1280 wide and 390 wide after changes. Never change its address or key once Robert shares it.

## Council briefing (unlisted)

- `worker/private/council-briefing.html` at `/work/council-briefing/<key>/` (20 November 2026): the LC Transit Mission Control presentation Robert shows on his office TV to Councilman Matt Young (projects since April, AI translation pilot, Via Microtransit). It is a copy of Robert's Claude artifact of the same presentation; keep its own dark navy and yellow look and 1920 by 1080 stage. Keys and swipes change sections; phones in portrait get a turn-sideways hint. Never change its address or key once Robert shares it.

## Via council briefing (unlisted)

- `worker/private/via-council.html` at `/work/via-council/<key>/` (25 November 2026): a short, Via-only version of the council briefing for Councilman Craig Marks (District F) and Councilman Tommy Bilbo (District C) (meeting 30 November 2026). Copy of Robert's Claude artifact of the same name; same look and controls as the council briefing. Never change its address or key once Robert shares it.

## Via briefing for Fondel and Vezinot (unlisted)

- `worker/private/via-council-fv.html` at `/work/via-council-fv/<key>/` (3 December 2026): the Via council briefing retold for Councilman Donald Fondel and Councilman Matthew Vezinot. Robert asked for it short, with few numbers and nothing that opens a debate about current transit performance (no NTD figures, cost per trip, today's frequency or district coverage). Same look and controls as the Via council briefing. Never change its address or key once Robert shares it.

## Sophie's Unicorn Cloud Race (unlisted game)

- `static/games/sophie-unicorn-cloud-race/index.html` at `/games/sophie-unicorn-cloud-race/` (16 November 2026): a unicorn race over clouds designed by Sophie, Bethany Doty's daughter (about 5), with Robert and Clarus. Robert chose a plain unlisted address, no login. Keep it off `content/projects.json`, the games page and the sitemap, and keep its `noindex` tag. It keeps its own pastel look (lavender, cotton-candy pink, sky blue, mint, sunshine yellow). Keep it easy for a five-year-old: tap to jump, a bird rescues any fall, nothing that ends the race early.
- Three levels, all open from the start (16 November 2026): 1 Cloud Race; 2 Rainbow Road Delivery, modelled on the Rainbow Bike Delivery world in River's Galactic Playground (gloomy houses to cheer up with rainbow bubbles, rainbow jump pads, puddles, Grumbleboom the storm cloud at the end); 3 Mermaid Rainbow Reef, a swimming level (tap or hold to swim up, let go to float down, no way to get stuck or lose). The chosen unicorn's colours become the mermaid's hair and tail, and the title screen has a mermaid skin choice. Level data and builders are `LEVELS`, `buildClouds`, `buildRoad` and `buildSea` in the page.
- Level 4, Cupcake Kingdom (16 November 2026), is 3D: the `M3` block in the page, using three.js r128 from cdnjs (the same file as the LC Transit Simulator), loaded only when the level starts, with a friendly message if it cannot load. Three lanes: tap the left or right third of the screen to change lanes, the middle to jump (arrow keys and Space on a keyboard). Cupcakes to collect, magic stars for speed, gumdrops that bounce you then giggle, potions with surprises, a cake castle at the end. The camera starts in front of the unicorn for the countdown, swings behind on GO and comes round to the front at the finish; it sits further back on upright phones.

## River's Galactic Playground: Flash's Monster Truck Smash

- The twelfth world (24 November 2026): River asked for a monster truck called Flash that smashes cars, Dino Robots and giant stinky cheese mountains covered in pizza, with graphics better than every other level. It is its own page, `static/games/rivers-galactic-playground/flash/`, reached by the red gate at (-11.5, 20.8) in Starship Plaza (`monster` in `oh` and `ko` in the playground page; `travel("monster")` sends the browser to `flash/`).
- Edit the source in `tools/flash-monster-truck/` (`game.js`, `shell.html`), never the built page. Rebuild with `FLASH_DEPS=/tmp/fl/node_modules node tools/flash-monster-truck/build.mjs` after `npm i three@0.170.0 esbuild` in `/tmp/fl`. `?debug` on the page exposes `window.__flash` for testing (`sim`, `go`, `look`).
- Stars go into the playground's own save (`river-galactic-playground-star-squad-v1`, `stars.monster`), so the plaza counts 36. Missions: 30 cars, 5 Dino Robots, 3 cheese mountains. Nobody loses: rivals rubber band and ease off near the end.
- Flash drives forward by himself. Steering, jump and Lightning Boost work on an Xbox controller, keyboard and touch buttons, in landscape and portrait.

## Ghost Tracker (game for River)

- `static/games/ghost-tracker/` at `/games/ghost-tracker/` (28 to 29 November 2026): the phone camera becomes a ghost tracker housed in a metal device. Ghosts stay put in the room using the motion sensor (drag to look where there is none), a radar, arrow and beeps lead to them, and holding Capture sucks them into the phone. Collection saves to `ghost-tracker-v1` in the browser.
- The ghosts are 3D (three.js r170 kept in `vendor/`, loaded by `ghosts3d.js`); the flat canvas drawings in `index.html` are only the fallback when WebGL or the module fails. They are original designs in a classic ghost-movie spirit (see-through, human faces, glowing eyes, torn robes) plus Bloop, a goofy blue slime ghost. Robert asked for scary, movie-style ghosts; never copy or closely imitate the film's actual characters (no Slimer or Stay Puft lookalikes, even recoloured).
- iPhones cannot make a web page full screen, so FULL shows Add to Home Screen steps there; `manifest.webmanifest` opens it full screen from the icon. Camera needs Safari, Chrome or Edge with JavaScript on; a camera failure shows a Try again screen, never a silent stand-in.
- The camera picture is drawn by the 3D pipeline in `ghosts3d.js` (the `<video>` is hidden once it takes over): glow (bloom) on the ghosts only, a heat shimmer and cold colour drain around them, lens fringing on hits and captures, film grain, and ghost brightness matched to the room's light. Each ghost has a spatial voice (WebAudio HRTF panner) placed where it floats. Scary ghosts sometimes lunge at the camera (`lunge` state, scream, shake, flash) and reappear behind you; Bloop splats blue slime on the lens instead (`splats`).
- The boss is River's Marshmallow Man (29 November 2026), modelled on the figure River built from nine marshmallows, toothpicks and purple marker: cube marshmallows with his dot patterns, the head with two dot eyes and a big smile, toothpick joints. Keep him to River's design (no sailor hat, collar or other features of any film character). He arrives after every 4 ordinary captures (`sinceBoss` in the save; `?boss=1` brings him at once), stands 6.5 m away and about 2.4 times ghost size, marches with footstep thuds and screen shake, throws marshmallows that splat on the lens, and needs a 5 second hold. The beam pulls him apart one marshmallow at a time (`pieces`, `FLY`), head last. He is never random (`w:0`).
- Poo Poo Head (1 December 2026) is River's mean ghost, named and asked for by River: an original grumpy brown swirl with a curled tip, glowing red eyes, angry brows, a jagged frown and a green stink cloud (`buildPoo` in `ghosts3d.js`, `drawPoo2D` and `mean:true` in the page). He rushes the camera more often than the others and blows a raspberry, and his hit is a STINK ATTACK of green fog on the lens instead of a flash. Robert first asked for a ghost based on a film villain's portrait; that was declined, so keep Poo Poo Head an original design and never give him any film character's features.
- Captures (5 December 2026): River asked for ghosts to sputter out and mention him. While being sucked in a ghost flickers, jitters and throws sparks with a crackling `sputter()` sound, then says its last words aloud (`LAST_WORDS`, spoken by the browser's speech voice, unlocked on the Power On tap) and shows them on the banner, such as "I'll get you next time, River!". River asked for a trap the same day: River's ghost trap (`buildTrap` and `animateTrap` in `ghosts3d.js`) is an original chrome canister engraved RIVER'S GHOST TRAP with an iris lid that twists open, glowing rings, status lights and a column of light. Do not restyle it as any film's trap (no striped box with doors and a foot pedal). TRAP throws it onto the floor about 2 m ahead (it stays put in the room; RECALL brings it back), and holding Capture throws it automatically if it is not out. With the trap out, ghosts and the Marshmallow Man's pieces are pulled down into it (`dest`), the beam rises out of it when it is in view (`bo`), and the lid snaps shut with a clank, a rattle and blinking green lights on each capture. If Robert later sends a photo of the trap he and River built at home, rebuild it to match.
- Test it served over HTTP (modules do not load from file://), with Chromium's fake camera and SwiftShader; `window.__ghost` exposes `ghosts`, `spawn`, `TYPES` and `world` for tests.

## Speed Shocker (game for River)

- `static/games/speed-shocker/` at `/games/speed-shocker/` (30 December 2026); `README.md` has the file map. The armor is River and Clarus's design: keep the colours and both suits as drawn (the helmet's red and blue sides are swapped between the two sheets on purpose). Credit stays "Suits designed by River and Clarus".
- Nobody can lose, nothing hurts River, and Guide always flies him to the goal. Keep it that way.
- No white flashes (Robert reported them on the first version). Never resize the canvas after drawing a frame, never fill the screen with an additive glow (fade it near the camera), and keep the flash guard in the film pass.
- Phone controls are two floating sticks, Fly on the left and Steer on the right, laid out like an Xbox controller, with Blast, Boost, Smash and Guide around the right one (Robert's choice). Test in portrait and landscape.
- C.L.A.R.U.S. is a warm, composed British woman with dry wit, from Clarus's own brief. Her lines are recorded MP3s; a changed line needs a new recording or it falls back to the device's voice. Do not say the voice is ChatGPT's Vale or matches it.
- The left stick is a throttle (Robert's choice, 30 December 2026): any push flies him forward, laid out flat, after a short running start; straight back brakes; letting go hovers. The right stick does the aiming, so keep it precise.
- Full screen buttons are on the title screen and in the top bar. iPhones do not allow it for web pages, so there the button shows Add to Home Screen steps, and `manifest.webmanifest` opens it full screen from the icon.
- Phone controller (31 December 2026): `/games/speed-shocker/pad/` turns a phone into an Xbox-style pad for the game on a computer or TV. `js/wire.js` is the shared link (WebRTC over the home Wi-Fi, with the WebSocket as backup), `js/phone.js` is the game's side (QR code, code, and a stand-in gamepad for `input.js`), and `worker/pad/room.js` is the `PadRoom` Durable Object that introduces the two. It stores nothing. The code stays the same on each computer so a phone's Home Screen icon keeps working; do not add a manifest to the pad page, or an iPhone's icon would lose the code.
- Controller buttons, phone and real Xbox alike: LS fly (click, or push past the edge on a phone, to boost), RS steer, RT blast, LT boost, RB and X smash, A up, B down, Y guide, LB dodge roll, View and RS click helmet view, Menu pause, D-pad up Scan, left Seekers, down Shield, right Thunder Fists. Keyboard: 1 to 4 for the gadgets, Q to roll.
- The suit's ten systems (31 December 2026) answer an infographic of film armor technology Robert sent. Each is Speed Shocker's own version with its own name. Keep it that way: the chest power is a lightning bolt from River's logo, never a round reactor, and no film names.
- Multiverse and co-op (31 December 2026, Robert's request): missions like the ones a team of comic heroes would face, realistic, on Earth in big cities or far away in places like Asgard, close enough in spirit for River to make the link but never copying. Asgard comes from the Eddas (stave halls, the hall roofed with golden shields, Bifrost, Yggdrasil, Hrym, a valkyrie's name for Sigrun), not from any film or comic. Riftlings, the Iron Walker and the Unweaver are original. Shop signs are invented. Add new worlds as their own file plus an entry in `PLACES`.
- Robert is designing his own suit of armor to play beside River. When it arrives, add it as a third mark in `js/suit.js` and let `coop.js` pass it through (`m` in each update; `wear()` picks the suit). Until then the second player wears Mark 1 or Mark 2 with a Teammate tag. No real names in the tag.
- No chat between players, and codes are random. Keep both.
- After changing missions or co-op, test all five missions alone and at least one with two browsers, once with a direct link and once with `RTCPeerConnection` removed.
- `window.SS` exposes the game for tests; `#low` in the address uses the lightest graphics.

## River's Santa Tracker (unlisted)

- `worker/private/santa-tracker.html` at `/home/santa-tracker/<key>/` (24 December 2026), with replies from `worker/santa/chat.js`. The only unlisted page under `/home/`; its path is in `run_worker_first`. Built for River (reads aloud, big buttons): a globe with Santa's live place, timed news from Santa, Rudolph, Tinsel and Snoop, Santa's living room clean-up jobs, good vibes for the reindeer, and a radio to Santa and Rudolph.
- The trip is the `S` (stops) and `N` (notes to River) lists in the page, in UTC, and works out its year by itself. From 11:45 pm to 6:00 am Central the page shows only a "go back to sleep" screen, so it never says Santa has come before the presents are out. Keep that.
- Preview any time with `?at=19:30` (Central; before 9:00 means Christmas morning). Previews save separately from the real night.
- Replies use Workers AI with rules for a young child: never promise a gift, never threaten the Nice List, send anything that sounds like danger to Mom or Dad. If the AI fails or breaks a rule, the page uses its own written replies (`BACK`). Messages are kept only in that device's browser.
- Sound: `wake()` marks the page as media so an iPhone's silent switch does not mute it (reported silent on 24 December 2026), and must run inside a tap. Voices are MP3s from Workers AI (`sayIt` in `chat.js`), capped at 5,500 letters a day on the page because the free allowance is shared with the replies; past that, or on failure, it uses the phone's own speech.
- Santa's voice must be cheerful and at normal speed, never deep or slowed (Robert found the first one creepy), and Santa's lines never mention tiptoeing in, watching, or children asleep. Every scripted line is plain, classic Christmas talk (Robert disliked quirky lines such as a toy going crunch under Santa's boots); keep new ones that way. News comes from Santa and Rudolph only, since Tinsel and Snoop stay at River's house. Santa's default voice is Draco (Aura 2), which says "Ho, ho, ho!" as three clean laughs, so the page rewrites any ho ho ho that way. `?voices=1` lets a grown-up pick another voice for that device.
- Load the sleigh (24 December 2026): River's game on the tracker page (the `GM` block and `#gm` overlay). Presents fall into the snow; a tap throws one in on a perfect arc, a flick is helped onto the sleigh (`aim`, 75% help), a miss just lands back in the snow. 12 a round, each new round a little faster. Nobody loses; keep it that way. Notes with `k:'game'` in `N` invite him to play.
- Rudolph is shown as his glowing red light, on purpose. Do not draw him as any film's character.

## Design rules

- Concept: "Glass on the lake" (25 October 2026). Robert gave full creative permission and asked for something extraordinary, built on Apple's current Liquid Glass. There is no brand colour. The whole site is lit by the real sky over the lake he sails on, right now.
- The sky: `SKY` in `src/site.js` works out the sun's height and direction over the lake (30.22 N, 93.22 W, America/Chicago) and picks a palette for night, twilight, sunrise or sunset, golden hour or day, in light and dark versions (`LIGHT`, `DARK`). The wallpaper shader (`SKY_GLSL`, drawn on `#silk`) adds a sun glow where the sun is and stars at night in dark mode. `?sky=18:40` previews any time, and the sky pill on the home page opens a slider that relights the site. `SKY` also sets the CSS colours `--sky`, `--sky2` and `--sun`.
- The sky reaches the interface only lightly and always mixed with ink: the "R Cubed" headline (`.sky-ink`), section titles, the current nav item, primary button glows, link underlines, the sun dot and selection. Keep text contrast safe in every palette.
- The home hero: three drops of liquid glass, Robert, Rachelle and River (`drops` in `site.js`, canvas `#drops`). They are a WebGL metaball field that refracts the same sky with a thick-lens bend, a slight colour split at the rim, a reflection, a specular highlight facing the sun, a shadow and a caustic. They drift, can be dragged or flicked with mouse or touch, merge like mercury when pushed together, and jump when tapped. A touch that starts on a drop stops the page scrolling; anywhere else scrolls as normal. Without WebGL, three still CSS bubbles show instead.
- The cube is a working 3 by 3 puzzle in its own section under the hero. Its markup is generated by `cubeHtml()` in `build.mjs`, the turning logic is the `cube` block in `src/site.js`, and tile colours are `.n0` to `.n5` in `src/styles.css`: white, graphite, orange, yellow, pink and violet.
- Glass comes in two strengths. Floating controls (`.glass`: the top bar, the phone tab bar, glass buttons) are the clearest glass (`--clear`), and in Chromium they also refract the page through the SVG filter `#lg` in the page template (`.lens` on `<html>`). Content sits on frosted `.sheet` surfaces (`--frost`). Both get the specular rim drawn by their `::before`; do not use `::before` on those elements for anything else. Clickable sheets and cards catch a pointer glint on `::after`.
- The bars have an iOS scroll edge (`body::before` and, on phones, `body::after`) that blurs content sliding under them.
- Colours come from the tokens at the top of `src/styles.css`, with `light-dark()` for the two themes. `--tide` is the solid ink fill for primary buttons and pressed chips; `--blue` and `--green` are neutral aliases kept so older rules still work. Check both themes, several times of day (`?sky=`) and a phone width before publishing.
- Type is San Francisco on Apple devices and Inter elsewhere (`--display`, `--body`), heavy headings with tight tracking. Content is left aligned.
- The unlisted tools (bus tracker, City Navigator, Call Center, Limiting Factor) keep their own looks.
- Respect `prefers-reduced-motion` and `prefers-reduced-transparency`, and keep every page usable without JavaScript.
- Site copy uses no em dashes.
