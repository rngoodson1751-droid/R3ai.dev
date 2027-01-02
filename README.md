# r3ai.dev

Robert Goodson's personal site: an **At work** section, an **At home** section, and one blog underneath both.

## How it works

- `content/posts/` holds the blog posts, one text file each.
- `content/projects.json` lists the project and game cards shown on each section page.
- `static/` is copied to the site unchanged. Games and images go here.
- `src/styles.css` is the design. `src/site.js` runs the live sky background (lit by the real time of day over the lake), the liquid glass drops and puzzle cube on the home page, and the request form.
- `src/sw.js` is the service worker. It makes the site installable and keeps visited pages and saved games working offline.
- `src/demos/` holds the demos and the small tools that sit inside posts.
- `worker/index.js` is the only server code. It saves post requests, counts page views and answers questions on `/ask/`.
- `build.mjs` turns all of that into the finished site in `dist/`.
- `dist/` is what Cloudflare serves.

## Add a post

1. Create a file in `content/posts/` named `YYYY-MM-DD-short-title.md`.
2. Start it with this header, then write the post underneath in Markdown:

```
---
title: The post title
date: 2026-10-04
section: work
topics: Using AI, Office work
summary: One or two sentences shown in the post lists.
---
```

`section` is `work` or `home`. `topics` is optional and drives the filter buttons on the blog page. Pick from: Using AI, Office work, Transit tools, Games, Sailing, Family, This site. To add a new topic, add it to the `TOPICS` list near the top of `build.mjs`. Add `draft: true` to keep a post off the site.

3. Run `node build.mjs` (Node 18 or newer, nothing to install).
4. Commit everything, including `dist/`, and push. Cloudflare publishes it.

## Extras you can put in a post

- A "Try this yourself" box with a copy button: put the prompt in a fenced block that starts with three backticks and the word `prompt`.
- A page of its own shown inside the post, such as the fire escape plan in `static/fire-plan/`: add a line that says `{{embed /fire-plan/ A short title for the frame}}`. It also adds an "Open it full screen" link.
- The scoring calculator, or any other small tool: add `widget: portsmouth` to the header and a line that says `{{portsmouth}}` where it should appear. The code is `src/demos/portsmouth.js`.

## Add a game or page

Put the files in `static/`, for example `static/games/my-game/index.html`, and add a card for it in `content/projects.json`. Any card with a link that starts with `/games/` also shows on the games page at `/games/`. Give it a picture with `"image": "/shots/my-game.jpg"` and put a 16:9 screenshot in `static/shots/`.

### River and the Nightjar

This game is split into small files instead of one big page, all under `static/games/river-and-the-nightjar/`.

- `index.html` is the page, its styles and the menus.
- `js/main.js` runs the game: the frame loop, the camera, walking, and the helpers the chapters are written with.
- `js/kit.js` builds every shape and painted texture. There are no image or sound files.
- `js/ui.js` is the dialogue cards, menus, keepsake book and reading voice. `js/input.js` is keyboard, controller and touch. `js/audio.js` writes the music.
- `js/story.js` holds the chapter list and the 22 keepsakes.
- `js/chapters/` has one file per chapter (`c00.js` is the prologue, `c10.js` the epilogue), plus `common.js` and `city.js` for pieces they share.

To open a chapter directly while working on it, add `?c=4` to the address (0 to 10). Adding `&auto=1` skips through the dialogue.

### Speed Shocker

River's armor game (30 December 2026), in `static/games/speed-shocker/`. Plain ES modules with three.js r160 from jsdelivr, no build step.

- `js/split.js` is two players on one screen, `js/team.js` the six heroes who join River, `js/reef.js` the Sunken City, `js/love.js` the Power of Love, `js/sass.js` C.L.A.R.U.S.'s extra remarks and `js/folk.js` the string band that plays the music.
- `js/main.js` is boot, flight, camera, HUD and the loop. `js/suit.js` loads the armor and moves it, and `js/face.js` is the photo behind the mask, kept only in the player's browser. `js/world.js` places the islands, `js/terrain.js` and `js/props.js` build them, `js/sky.js` paints the sky.
- `js/missions.js` is the story and missions 1 to 8. `js/blast.js` is the blasters, Mega Shock, Gloomies and mission 9.
- `js/gadgets.js` is the suit's ten systems (31 December 2026): Shock Scan, Seekers, Shock Shield, Thunder Fists, the dodge roll, self-repair, the target marks and the list the Suit Lab shows. The plate by plate assembly, Shock Core and Thunder Fists' shapes are in `js/suit.js`; the Suit Lab screen is in `js/main.js`.
- The multiverse (31 December 2026): `js/realms.js` swaps worlds (sky, light, fog, walls) and hides the isles, which stay loaded. `js/city.js` builds New York, Universe 7 and `js/asgard.js` builds Asgard. `js/foes.js` has the enemies and bosses. `js/quests.js` has the five missions; each step has `init()` for its plain data, `sim()` that only the leading player runs, and `view()` that both run. `worlds/1.jpg` to `5.jpg` are the mission pictures.
- Playing together: `js/coop.js`, over the same `js/wire.js` link and `PadRoom` as the phone controller, in rooms named `team-` plus the code. Two players. The one who starts the team runs the mission (enemies, health, progress) and sends it with each update; the other sends hits as numbered events that repeat until confirmed. If the leader drops out, the other carries on alone. Bosses and swarms are tougher with two.
- `pad/` is the phone controller page, `js/wire.js` and `js/phone.js` connect it, and `worker/pad/room.js` passes messages between the two. Test it with `npx wrangler dev --local`.
- `suits/` holds the two heroes: for each suit a mesh (`-hq.bin` for computers, `-lq.bin` for phones; a JSON header and packed numbers, gzipped) and three pictures: colour (`c`), roughness and metal (`o`) and surface detail with the glow mask in blue (`n`). To change a suit, edit `tools/speed-shocker/armor/` (`parts.py` and `extras.py` for Talos, `ss_parts.py` and `ss_extras.py` for Speed Shocker) and run, inside that folder, `GAME=1 DST=<suits folder> python build.py talos`, then the same with `GAME=2`, and again for `ss 1` and `ss 2`. It needs Python with `bpy`, `numpy`, `scipy`, `opencv-python-headless`. Without `GAME` it saves a Blender file that `look.py` can photograph.
- `tools/speed-shocker/film/` films the trailer inside the real game: `film.js` directs the shots, `film.py` records them, `score.py` writes the music and sound effects, `vo.py` records the narrator, `titles.py` draws the titles. Setting `SS.film` to a function hands it the camera.
- `voice/` holds every spoken line as an MP3 named by a hash of its text. After changing any spoken line, run `python3 tools/speed-shocker/voicegen.py static/games/speed-shocker <model folder>`. Lines in `js/quests.js` are written `K('...')` for C.L.A.R.U.S., `D('...')` for Dee and `N('...')` for Sigrun. It needs `pip install kokoro-onnx soundfile`, ffmpeg, and from the kokoro-onnx GitHub release `model-files-v1.0` the files `kokoro-v1.0.fp16.onnx` saved as `k.onnx` and `voices-v1.0.bin` saved as `v.bin`. Kokoro is Apache 2.0.

## Other pages

- `/chefs-choice/` is Chef's Choice, a dinner picker with 100 recipes. The recipes live in `tools/chefs-choice/meals-1.mjs` to `meals-4.mjs`. After changing them, run `node tools/chefs-choice/build.mjs`, which rewrites `static/chefs-choice/index.html`, then `node build.mjs`.

- `/office-planner/` is the upstairs office planner (22 December 2026), a public copy of Robert's Claude artifact in `static/office-planner/`. `index.html` is the page, `assets.js` holds the artwork, wood and window pictures as data, and `photos/` holds the seven ray-traced views, which are fixed pictures of the Glass studios layout. It uses three.js r128 from cdnjs. The public copy leaves out the employer's name, phone numbers, email addresses and job titles. Keep them out if it is ever updated from the artifact.

- `/start/` is the Start here page. Its five posts are the `START` list in `build.mjs`.
- `/demos/` lists four working demos with made-up data: the dispatch board, the procurement wizard, the live bus map and the bus stop sign. Their code is in `src/demos/`. The map and the sign share one made-up bus system in `src/demos/sim.js`.
- `/ask/` is Ask the site. The Worker finds the posts that best match the question and has a Cloudflare Workers AI model answer from those posts only. It runs on the free daily allowance, so when that runs out it says so and stops until the next day. Limits are at the top of `worker/index.js`: eight questions an hour per visitor and 100 a day in total.
- The blog search box reads `search.json`, which the build makes from the posts.

## Visitor counts

Every page view adds one to a count for that page and day in the `hits` table of the `r3ai-requests` database. No cookies, and nothing about the visitor is stored. Visitors whose browser asks not to be tracked are skipped. To see the most-read pages of the last 30 days:

```
npx wrangler d1 execute r3ai-requests --remote --command "SELECT path, SUM(n) AS views FROM hits WHERE day >= date('now', '-30 days') GROUP BY path ORDER BY views DESC LIMIT 20"
```

Questions typed into `/ask/` are saved in the `asks` table.

## Link preview pictures

The picture that shows when a page is texted or posted lives in `static/og/`, one per page and post. After adding a post, make its picture with:

```
npm install --no-save playwright
node build.mjs && node tools/og.mjs && node build.mjs
```

A post without a picture uses `static/og/default.jpg`, so this step is optional.

## Post requests

Visitors can ask for a post at `/request/`. Each request is saved to the Cloudflare D1 database `r3ai-requests`, in the `requests` table (layout in `worker/schema.sql`). Requests are never shown on the site. To read them, open the database in the Cloudflare dashboard under Storage and Databases, or run:

```
npx wrangler d1 execute r3ai-requests --remote --command "SELECT * FROM requests ORDER BY id DESC"
```

A request stays private until it is approved. To show one in the "What readers have asked for" list on `/request/`, give it a short title in your own words and a status:

```
UPDATE requests SET status = 'asked', public_title = 'How the dispatch board picks a cover driver' WHERE id = 3;
```

`status` can be `asked` (on the list), `writing` or `posted`. For `posted`, also set `post_url` to the post's address, such as `/blog/driver-dispatch-board/`. Only `public_title` is ever shown. The visitor's message, name and email never leave the database. Use `declined` to keep one private for good.

The form allows five requests an hour from one visitor and 200 a day in total, and it ignores anything that fills in the hidden spam-trap box.

## Unlisted pages

An unlisted page is online but not on the site: no card, no sitemap entry, nothing in search, and search engines are told to skip it. It opens only for someone who has its exact link. The first one is the transit lobby display.

- The page is one file in `worker/private/`, such as `worker/private/lobby-display.html`. It is not copied into `dist/`.
- `worker/index.js` serves it at `/work/<name>/<key>/`. The `UNLISTED` list at the top holds the SHA-256 of the key, not the key, so the link cannot be read out of this repository. Any other address under that name shows the usual "page not found".
- The project also has an entry in `content/projects.json` with `"unlisted": true`, which keeps it off every page.

### Wendy's ChatGPT guide

A personal ChatGPT prompt guide for Wendy Robinson, the Public Works Director, written by Clarus and added on 31 October 2026 so she can read it on her phone. It is `worker/private/wendy-guide.html`, served read only at `/work/wendy-guide/<key>/` through the `UNLISTED` list. It keeps Clarus's own look and British spelling. Replace the file to update it; keep its address and key, since the link goes to Wendy.

### The bus tracker

The lobby display is a live bus tracker. Its page is `worker/private/lobby-display.html`; everything behind it is in `worker/transit/`.

- `network.json` is the routes, stops, route lines and timetable, made from the GTFS feed. When the feed changes, unzip it and run `node tools/gtfs.mjs path/to/folder`, then commit.
- `live.js` answers `<page address>/live` every ten seconds with the buses in service, alerts and weather. Positions come from the City's two vehicle trackers, whichever have their login set as Worker secrets (Cloudflare dashboard, the Worker's Settings, Variables and Secrets): Zonar (`ZONAR_CUSTOMER`, `ZONAR_USERNAME`, `ZONAR_PASSWORD`) and Geotab (`GEOTAB_DATABASE`, `GEOTAB_USERNAME`, `GEOTAB_PASSWORD`, plus `GEOTAB_SERVER` if sign-in is not at my.geotab.com). With both, each bus uses whichever tracker heard from it last. With neither, `sim.js` supplies made-up buses 901 to 905 and the page shows a "Simulated data" label. Never put a tracker login in this repository.
- Geotab devices are tied to buses by name. A name carrying the fleet number (`0609-47`) always counts. Other names (`Bus 47`) count only when the tracker's Geotab login can see 30 vehicles or fewer, which is the case once it is limited to the Transit group. To name them outright, add a variable `GEOTAB_BUSES` such as `{"47":"Gillig 47","42":"TR-042"}`.
- Buses are named the way staff name them: Zonar's fleet number `0609-47` shows everywhere as Bus 47 (`busNo` in the page).
- `matcher.js` works out which route each bus is on. The trackers report a bus number and a position, never a route, so a bus is given a route only after it has passed three of that route's own stops in order (stops no other route serves). Until then it shows grey with no route, and arrival times come from the timetable. The drive in from the facility counts for nothing, the count starts again at the terminal, one bus holds a route at a time, and a detour is flagged only for a bus that already has its route and has been off its line for a minute. A bus keeps its route through the lunch break (no trip leaves at 12:45 pm), whether it waits at the terminal, is switched off or goes back to the facility, and shows grey while it drives there and back. Cloudflare runs the tracker every minute on weekdays (`triggers` in `wrangler.jsonc`), so buses are followed all day even when nobody has the page open. `fleet.js` drops buses that are off, silent or parked at the facility. The settings are at the top of each file. `node tools/transit-test.mjs` checks all of this against simulated days and against the real pull-out of 6 October 2026 (`tools/fixtures/`), and should print "All scenarios passed".
- Paratransit vans (Geotab only, named `609-002` to `609-008`: a single-digit unit after `00`) are never treated as buses, so they stay off the lobby display even if Zonar is down. Their positions are served at `<page address>/live?vans=1` only to a request carrying the secret `PARA_FEED_KEY` in an `x-para-feed` header; the Para-Transit app (para.r3ai.dev) calls it over a private service binding. Set `PARA_FEED_KEY` as a Worker secret here and the same value on the `paratransit-app` Worker. Without it the address answers "not found".
- The map is Google Maps (Maps JavaScript API) since 2 December 2026, replacing Leaflet and OpenStreetMap tiles. The Worker writes `GOOGLE_MAPS_BROWSER_KEY` (the call center's key, limited to the Maps JavaScript API and `https://r3ai.dev/*`) into the page in place of `__MAPS_KEY__`. Route lines, direction arrows (all routes when zoomed in, or the chosen one), stops and pop-ups are Google's; buses and "you are here" are small HTML markers that glide between positions. If Google does not load, the map area says so and the route cards and countdowns keep working.
- `<page address>/live?debug=1` lists every bus, what each tracker last said about it, which one is being used, and why the bus is or is not on the map. It is the first place to look when a bus is missing.

On desktops, laptops and the lobby TV the five route cards share the sidebar's height, so all five always show without scrolling; each card is a size container whose type scales with its height, and `fitText` shrinks a long name rather than cutting it off.

The look is clear glass over a full-screen map, in two versions: daylight glass while the sun is up over Lake Charles and night glass when it is down (`sunUp` and `setLook`; the CSS colours are the tokens at the top of the styles, and `mapStyle` colours Google's map to match). `mapPad` centres the routes in the part of the map the panels leave clear. The panels stop short of the ticker so Google's logo and copyright line stay visible; keep that gap. The ticker has no blur on purpose, because it never stops moving.

Page settings go on the end of the link: `?lobby=1` for the lobby TV (no buttons; adds the QR code that opens Google Maps with public transport directions from 1155 Ryan Street, destination blank), `?demo=10:20` to see it at that time of day with simulated buses and a sample alert (this works whether or not Zonar is connected), `?lang=es` for Spanish, `?look=day` or `?look=night` to hold one look.

Alerts and notices are rows in the `transit_alerts` table of the `r3ai-requests` database (layout in `worker/schema.sql`). An `alert` shows in the banner across the top; a `notice` shows in the ticker, title and body. Times are UTC.

```
INSERT INTO transit_alerts (kind, title, body, title_es, body_es, routes, ends_at)
VALUES ('alert', 'Route 3 detour on Mill Street', 'Mill Street is closed at Bank Street. Buses are using Broad Street.', 'Desvío de la Ruta 3 en Mill Street', 'Mill Street está cerrada en Bank Street. Los autobuses usan Broad Street.', '3', '2026-10-09 23:00:00');
DELETE FROM transit_alerts WHERE id = 1;
```

If the matcher has a bus on the wrong route, or cannot tell, dispatch can say so for the day (`day` is YYYYMMDD; `bus` is the bus number, either the short form staff use, `47`, or Zonar's full `0609-47`):

```
INSERT OR REPLACE INTO transit_overrides (bus, day, route) VALUES ('47', '20261005', '2');
```

### City Navigator (temporary)

City Navigator is a rider guide made for one leadership class exercise (October 2026), in which about 15 people get around Lake Charles using only the buses. Its page is `worker/private/get-around.html` (the address keeps the first name, `/work/get-around/`). It uses the same live buses and timetable as the bus tracker, in its own bright frosted-glass look built to be read outdoors in full sun: near-black text on near-white glass, heavy type and large tap targets.

- **Layout.** On a phone the map fills the screen. A glass header floats at the top (City logo, name and the weather) and a sheet sits at the bottom. The sheet has three heights: peek (just its top), mid (about half the screen) and full. Drag its handle, or tap the handle to tuck it away and bring it back. On a wide screen, or a phone held sideways, the sheet is a panel floating at the right of the map. The phone layout's test is the `@media (max-width:900px) and (min-height:521px),(max-width:639px)` rule in the styles and `phoneMQ` in the script: keep the two the same.
- **Start screen.** The page opens on a start screen, not a tab. It gives one sentence that answers "when is my bus?" (the next departure from the downtown terminal, or, once the phone has shared its location, the next bus at the stop nearest you, with that stop ringed on the map), the five routes as buttons, a **Where to?** search, and three ways in: Near me, Places, How to ride. `homeTick()` writes the sentence every second. On opening, the routes draw themselves outward from the terminal once (`drawIn()`); people who ask their phone for less motion get the finished map straight away.
- **Where to?** opens one search over every place and every bus stop, for both ends of a trip (`openPick()`, `renderPick()`). It matches names, streets, stop numbers, kinds of place and what is there; `ALSO` near the picker code adds words people type that place names lack (dmv, grocery, er). Choosing a place plans the trip at once. The last four choices are kept on the phone as Recent. "Choose a spot on the map" tucks the sheet away and takes the next tap on the map.
- **Searching beyond the list.** From three letters on, Where to? also asks `<page address>/api?q=` (`worker/navigator/search.js`). With the Worker secret `GOOGLE_MAPS_KEY` set (added 13 October 2026), it searches Google Places (Text Search, "Places API (New)") within Lake Charles. If Google is not set up or fails, it asks Photon and Nominatim (OpenStreetMap) at once and uses the first answer. Google answers are never cached (Google's terms); OpenStreetMap answers are cached for a day. The list credits its source. To check the setup, open `<page address>/api?q=pharmacy`: `"source":"google"` means Google answered; a `"google"` field holds Google's reason when it did not. The key must allow Places API (New) and must not have a website (HTTP referrer) restriction, since the call comes from the server. Each result shows its walk from the nearest stop and is marked when far from a route.
- Four tabs once past the start screen, with a home button beside them: **Trip** (a trip planner: walk to a stop, one bus or two with a change at a stop both routes serve, walk to the door, from the timetable adjusted by live delays), **Buses** (stops near you with their next buses, and each route's live bus), **Places** (places a person without a car needs: government offices, clinics and hospitals, groceries, jobs and libraries, help services, and a Kids & family group of free or low-cost parks, library story times and museums open on weekdays, each with its cost, hours and nearest stop) and **Help** (fares and how to ride, phone numbers and links, and trip notes kept on the phone for the class debrief).
- **The map.** Stops are hidden while the whole network is on screen and appear once the map is zoomed in (`STOP_ZOOM`), or for one route when it is picked. The terminal is always marked. The street map is the standard OpenStreetMap one with its colours turned down in the styles (`.leaflet-tile-pane`), so the route colours stand out. Once location is allowed, the blue dot follows the phone.
- The phone's Back button returns to the start screen, or closes the search, instead of leaving the page (`tab()` and `openDialog()`).
- There is no fare pass on the page. Robert took the Pay fare button and bus pass screen out on 12 October 2026 because a comped-fare QR code would not be available; riders pay the posted fare, which the Help tab and trip results describe.
- The weather in the header comes from the same forecast the lobby display uses, sent with the live data. Tap it for the detail.
- The places, fares and phone numbers were researched in October 2026 and are written into the page. To change them, edit the page.
- Its `live` address gives bus positions only. `?vans=1` and `?debug=1` answer "not found" there, so it never shows paratransit vans or the tracker's debug listing.
- The link switches itself off at `until` in `UNLISTED` (end of Friday 16 October 2026). Change or remove that date to keep it longer. `?demo=10:20` works as on the tracker for practice.
- Keep the glass blur at about 16px. Some browsers stop drawing a stronger blur on a large panel, and the panels are kept mostly opaque so the text reads either way.

### Call Center (City staff only)

The Public Works call center's transit page, at `/work/call-center/`. Transit calls are transferred to the call center, so this page puts what a call taker needs on one screen, in this order of importance: where every bus is, how long to its next stop, whether it is late, and step-by-step directions from where the caller is to where they want to go. Its page is `worker/private/call-center.html`; it uses the same live buses and timetable as the bus tracker (`worker/transit/`) and City Navigator's trip planner.

- **Who can open it.** Cloudflare Access signs people in with a one-time code sent to their email, and only `@cityoflc.us` addresses get in. The Worker checks Access's signed token itself as well (`worker/callcenter/access.js`), so the page stays shut even if the Access application is switched off or set up wrong. It needs two Worker variables: `CALL_CENTER_ACCESS_TEAM` (the team domain, such as `r3ai.cloudflareaccess.com`) and `CALL_CENTER_ACCESS_AUD` (the Application Audience Tag from the Access application). Until both are set, the page answers "Sign-in is not set up yet". `CALL_CENTER_EMAILS` (optional, comma separated) lets in extra addresses, for testing. There is no key in the address: the sign-in is the lock.
- **Setting up Access** (Cloudflare dashboard, Zero Trust): Access, Applications, Add an application, Self-hosted. Domain `r3ai.dev`, path `work/call-center`. Session duration: 15 days, typed as `360h` if the list has no 15-day choice, so staff enter a new code every 15 days. Identity provider: One-time PIN. Policy: Allow, Include, Emails ending in `@cityoflc.us`. Then copy the Application Audience (AUD) Tag into `CALL_CENTER_ACCESS_AUD`.
- **Bus board.** On a desk or tablet the five cards share the column's height so every route is always in view; each card is a size container and drops its least important lines first (the bottom line, then the progress bar). One card per route: the bus number, the stop it last passed, its next stop with minutes to it, and On time, N min late (amber, red from 10 minutes) or early. On time means 2 minutes early to 3 minutes late, as on the tracker. A route with no tracked bus says so and shows timetable times. Buses moving with no route yet (pulling out, lunch, going back to the facility) are listed under the cards.
- **Map.** Google Maps (Maps JavaScript API), with the five routes, stops once zoomed in, live buses and the planned trip. The browser needs its own key: set `GOOGLE_MAPS_BROWSER_KEY`, limited to the Maps JavaScript API and to the website `https://r3ai.dev/*`. Until it is set, the server's `GOOGLE_MAPS_KEY` is used, which must then also allow the Maps JavaScript API. If the map cannot load, the board and directions still work.
- **Search.** Both trip boxes and the Stop tab search bus stops (by name or number) from the timetable, and everything else through Google only, never OpenStreetMap (`googleSearch` in `worker/navigator/search.js`, at `<page>/api?q=`, using `GOOGLE_MAPS_KEY`). It asks Google's address autocomplete (home addresses, even half typed) and its place search (businesses and named places) together; an autocomplete answer gets its position from `<page>/api?id=` when picked. Both are part of Places API (New). There is no built-in list of places. Each result shows the walk from its nearest stop and is flagged when far from a route.
- **Directions.** City Navigator's planner (walk, one bus or two with a change, walk), with times moved for the live bus when the trip is today. "Leave at" takes a day and a time. Each option's steps can be copied as plain text with **Copy directions**, to read out or paste into an email or text. The Stop tab gives the next buses at a stop, or the closest stops to an address with theirs. The Info tab has fares, rules, phone numbers, posted notices and the weekdays with no service, read from the timetable.
- **Weather radar.** The **Radar** button on the map lays the National Weather Service NEXRAD mosaic over it, as tiles from the Iowa Environmental Mesonet (Iowa State University, free, no key). It loops through the last 50 minutes in 5-minute frames, then holds on the newest; a small panel shows how old the frame is, a colour scale, a pause button and a See-through to Solid slider for how strongly the radar is drawn. On or off and the slider setting are remembered on each computer. Nothing goes through the Worker.
- **Stop details.** The map's stop card and the Stop tab show what is at each stop, as symbols: sign pole, bench, shelter, wheelchair accessible, lighting, trash can, bike rack, and a short note for call takers. A feature is shown when it is there, crossed out when it is known not to be, and left off until someone checks. The timetable has none of this, so Transit staff record it: people whose addresses are in the Worker variable `CALL_CENTER_EDITORS` (comma separated) get an **Edit details** button. It is kept in the `transit_stop_features` table of `r3ai-requests` (`worker/callcenter/stops.js`, layout in `worker/schema.sql`), and can also be filled in through the Cloudflare connector, or from a spreadsheet of the stop inventory.
- **Google Maps check.** Under the City planner's options, a folded **Google Maps check** shows Google's own bus directions for the same trip (Routes API, `worker/callcenter/transit.js`, at `<page>/api?from=lat,lon&to=lat,lon&t=<ms>`, using `GOOGLE_MAPS_KEY`, which must allow "Routes API"). Its walks are measured along real streets. It comes after the City's options and never replaces them; if Google does not answer it is simply left off.
- **Street View.** Each stop card (on the map and in the Stop tab) has a **Street View** button: Google's nearest outdoor street photo within 50 m, turned to face the stop, shown in place of the map with the photo's date. It runs on the map's own browser key and Maps JavaScript API, so it needs no other setting. Close it (top right) to go back to the map.
- **Weather and air quality.** The header shows the temperature and forecast at the terminal from the National Weather Service (the same feed as the lobby display) and the US EPA air quality index from Google's Air Quality API (`airQuality` in `worker/transit/live.js`, asked at most every 30 minutes with `GOOGLE_MAPS_KEY`, which must allow "Air Quality API"). Hover for tonight's forecast. Severe and extreme National Weather Service warnings join the alert banner. Phones narrower than 430 px leave the weather out of the header.
- `?demo=10:20` runs it at that time today on simulated buses, for training. Its `live` address refuses `?vans=1` and `?debug=1`, like City Navigator's.

### Limiting Factor

Limiting Factor is a working first version of a tool for finding what holds a service back. Staff log what got in the way of a step and roughly how many hours it costs a month; the page ranks those limits by cost and by how long they have been open, and writes a one-page brief for whoever controls the budget. Its page is `worker/private/limiting-factor.html`. It keeps its own blues, greens and clear glass with its own type, and has a Theme button (Auto, Light, Dark) in the header.

- `worker/limits/api.js` answers `<page address>/api`. A plain read returns everything the page shows; a POST makes one change (a report, an import, a service, a status, the hourly rate) and returns the fresh data. The page asks again every 20 seconds, so two people see each other's entries.
- The data is in the `lf_services`, `lf_reports`, `lf_status` and `lf_settings` tables of the `r3ai-requests` database (layout in `worker/schema.sql`). Reports store the role a person picked, never a name. The services, their steps, the roles and the hourly rate are all edited on the page itself (Services and Data tabs), not in this repository.
- Several estimates of the same limit use the middle value, so one problem reported by five people is not counted five times. Imported records (the CSV box on the Data tab) replace estimates for that limit.
- "Summarize themes with AI" uses Cloudflare Workers AI on the free allowance, at most 40 summaries a day. The model sees only the report text.
- Anyone holding the link can add and change records. Keep names, health details and anything else personal out of it.

To make a new link for any of these pages (and switch the old one off), pick a new key and put its hash in `UNLISTED`, using the page's own name in the address:

```
KEY=$(openssl rand -hex 12); echo "https://r3ai.dev/work/lobby-display/$KEY/"; printf '%s' "$KEY" | sha256sum
```

To publish the page properly later, move the file to `static/`, remove `"unlisted": true` from its project and give the card a link.

The link is a shared key, not a login: anyone it is forwarded to can open the page. This repository is public, so the page's source can also be read on GitHub by someone who looks for it. For sign-in by email address, put Cloudflare Access in front of `/work/lobby-display/*`.

## Cloudflare settings

`wrangler.jsonc` tells Cloudflare to serve `./dist`, run `worker/index.js` for `/api/requests` and the unlisted pages, and connect the requests database. The built site is committed, so no build command is needed. If you would rather have Cloudflare build it, set the build command to `node build.mjs`.


## Bethany's card (unlisted)

A 3D business card for Assistant Transit Manager Bethany Doty that a stealth jet flies in and drops, towing a banner (3 November 2026). It is `worker/private/bethany-card.html`, served read only at `/work/bethany-card/<key>/` through the `UNLISTED` list. Replace the file to update it; keep its address and key once Robert shares the link.

The everyday digital cards, without the jet, are `worker/private/bethany-doty.html` at `/work/bethany-doty/<key>/`: Robert's and Bethany's, with a Robert / Bethany / Both switch (`?c=robert`, `?c=bethany`, or no `c` for both). Each has Save (a vCard), Email, Share and a QR code of its own `?c=` address; Robert's adds Call.

## Clarus van demo (unlisted)

A sales demo for Clarus (4 November 2026): a white Transit 350 High Roof paratransit van, Unit 609-011, built in three.js with studio lighting, that visitors can turn all the way around, sit in the driver's seat, walk the cabin and watch the rear wheelchair lift deploy. Black Clarus pucks (Robert's Clarus logo) mark 18 systems; tapping one "scans" it and opens a card with what Clarus does there, the rules it helps with, and illustrative pricing. Visitors add modules to a build that totals equipment, monthly service, compliance coverage and payback. It is `worker/private/clarus-van.html`, served read only at `/work/clarus-van/<key>/` through the `UNLISTED` list. The City logo on the doors is the one from the tracker page; both logos are embedded in the file. three.js loads from jsDelivr. The products, prices and rule citations are the `PRODUCTS` list near the top of the script. Keep its address and key once Robert shares the link.


### Council briefing (unlisted)

The LC Transit Mission Control presentation for Councilman Matt Young (20 November 2026), copied from Robert's Claude artifact. It is `worker/private/council-briefing.html`, served read only at `/work/council-briefing/<key>/` through the `UNLISTED` list, with `noindex` in the page and the header. It scales a 1920 by 1080 stage to any screen: arrow keys or swipes change sections, N shows speaker notes, T starts the timer, F goes full screen. It is not linked from anywhere on the site.

### River's Santa Tracker (unlisted)

A Christmas Eve page for River (24 December 2026): `worker/private/santa-tracker.html`, served at `/home/santa-tracker/<key>/` through the `UNLISTED` list, with Santa's and Rudolph's replies in `worker/santa/chat.js`. `CLAUDE.md` has the details.
