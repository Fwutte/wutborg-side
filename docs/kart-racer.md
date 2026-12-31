# Wutborg Kart

## Skyggebil

The item ID stays `decoy`. This is a race item, independent of the recorded
time-trial ghost. It grants 1.45 seconds of boost and a single interception
for six seconds. That interception can stop a targeted rocket on approach,
a direct rocket or pulse hit, or another driver's oil. The first block
breaks the copy. If it returns untouched, it grants 1.25 seconds of boost.
A longer active boost always wins. The item cannot consume a second copy
while the first is active. The visual double never collects items or
participates in the rankings.

The replica uses the kart and pilot geometry captured before power-ups
attach. It builds one indexed surface on first activation and reuses it
until the race scene is disposed. The replica follows the kart's local
frame including jumps and banking. The simulation owns the timer and the
block so both cameras agree. Run `node scripts/kart-racer-arcade.test.cjs`
for the item rules, `node scripts/kart-racer-shadow.test.mjs` for the
eight models and the browser multiplayer scenario for seat feedback.

## Coins and magnet

Coins have a diameter of 1.24 scene units. The W and lightning faces share
two instanced draws for all coins on the circuit. The magnet attracts
coins within 260 track units for five seconds. This covers the offset coin
rows from the middle lane. Normal collection still requires a distance
under 29. Both require a kart height below 32.
A magnetic pickup starts the five-second respawn clock immediately. The
first driver reserves the coin, which follows the moving kart until it
arrives, even if the field expires in flight. The ten-coin cap still applies.

Run `node scripts/kart-racer-coins.test.mjs` to check geometry, flight,
pickup ownership and scoring.

## Course profiles and aquarium

Revision 24 separates times and ghosts from the previous profiles. The
nine circuits have new climbs, descents and banking. Eight alternate
routes gain height only after the lanes separate and return to deck level
before merging. Solskinsbugten keeps its two harbour routes and adds a
turbo pad with brief protection on the approach to the water jump.

Ravrevet descends into a glass aquarium. The water shaders, fish, rays
and bubble streams share the scenery clock. Fog, sunlight and distance
culling follow each split-screen camera separately. Skysejlet crosses
cloud banks and Polskiftet passes through induction coils. Each of these
three courses has three gates. Pass through them in the forward direction
for 1.15 seconds of boost, once per gate per lap. Wind rings require active
gliding. Holding the brake descends out of the rings.

Run `node scripts/kart-racer-depth.test.mjs` to check the profiles, road
queries, gate rewards and scene geometry. Use the flight and scenery tests
for landings and split-screen coverage.

## Flight and landing

There are 20 main ramps across the nine circuits. The simulation and the
Three.js runway share a curved profile, with the station at the takeoff lip.
A centre-line run at approximately 700 units/s gives about 2.8 seconds
airborne on the large jumps and 2.2 seconds on regular ones. Approach speed
changes launch velocity. Steering can move the kart across the road in flight.
With neutral steering the flight path follows the bend and retains the lane.

Bugthoppet uses a shorter trajectory to fit the far side of the water gap.
Skysejlet has a stronger updraft and braking still brings the glider down.
An airborne drift press starts a trick immediately. Release locks the move for this jump.
Reduced motion keeps the lens fixed and disables animated deck lighting,
slipstream filaments and touchdown particles.

Run `node scripts/kart-racer-flight.test.mjs` to check all decks, slow,
fast and boosted landings, air steering, tricks and glide braking.

## Mobile steering

Hold the lower-left thumbstick and drag horizontally. Each touch starts at
neutral, with a 3 px dead zone. Steering increases progressively up to full
lock at 31% of the dial width. Slide back through neutral to countersteer.
The stick keeps tracking outside the dial, independently of gas, drift and
items. Lifting, losing capture, pausing or rotating the phone centres it.

## Puls · Three shots

Puls occupies one item slot. A pickup supplies three shots and each button
press or successful rear block consumes one. The reserve moves forward only
after the last orb is spent. The same rules apply to both local players and
AI drivers. A reserve Puls stays in the inventory until it becomes active.

The camera follows three floating orbs, then a pair and finally one centred orb.
Holding defence moves the next orb behind the kart. Projectiles leave their
visible seats and approach the original straight, bouncing path. The launch arc,
ribbon and contact waves are visual effects. Collision timing stays in the
fixed-step simulation. Reduced motion keeps the orbs still and omits the trails
and flashes. The existing time-trial layout and ghost keys are unchanged.

Run `node scripts/kart-racer-pulse.test.mjs` to check the inventory, flight,
interception, shared 3D assets, reordering and placement on all nine tracks.

## Revision 20 · Turbo pads

All 120 pads use a 7.05 × 5.4 deck in 3D world units. The game projects
the deck onto the road and checks the kart centre against its clipped corners.
Only the visible deck triggers a boost. The glow around it is decorative.

Gold arrows give 1.3 seconds of turbo. Blue Havnekajen pads give 3.4 seconds
of the stronger boost. Each crossing starts the timer once. Entering a second
pad refreshes the boost without shortening a longer active timer. Item, trick,
start and drift boosts keep their existing durations. Revision 20 separates
times and ghosts from laps recorded with the smaller pads.

Run `node scripts/kart-racer-boost.test.mjs` to check deck clearance, contact
at the edges, airborne passes, timer expiry and reduced motion on all nine tracks.

## Revision 19 · Course length, pace and race display

Each lap is 50% longer than revision 17, including the scenery and rocket
releases that shared its geometry. All nine centre lines use 3,072 samples.
The track width and kart dimensions stay the same. Each main route has ten
item rows, twelve coin runs and twelve turbo pads, plus separate fork rewards.

Base top speed and acceleration increase by 25% for every driver. The new
unassisted speeds are 348–389 km/h, rounded for the driver menu. At a constant
top speed a lap takes 20% longer. The Sport times below use the three-lap
benchmark for Max in `npm run test:kart-ai`, divided by three.

| Course | Length | Sport lap |
| --- | ---: | ---: |
| Kløversløjfen | 7.35 km | 69.9 s |
| Solskinsbugten | 8.14 km | 78.5 s |
| Midnatskronen | 8.86 km | 82.3 s |
| Vulkanpasset | 6.96 km | 68.1 s |
| Frosttinderne | 7.48 km | 71.5 s |
| Junglestien | 7.04 km | 65.6 s |
| Ravrevet | 7.79 km | 75.2 s |
| Skysejlet | 8.00 km | 80.1 s |
| Polskiftet | 8.64 km | 80.9 s |

The solo and split-screen race displays omit speed and revs. Engine audio,
gear changes, slipstream effects and the motion settings still work. New
records and ghosts use revision 19 keys to keep older times separate.

## Course scenery

The WebGL renderer builds a separate panorama and set of props for each of
the nine courses. The three expedition courses use their zone as their visual
theme. Each view selects its sky and culls distant scenery independently.
The original scenery release used revision 17 for race times and ghosts.

Run `node scripts/kart-racer-scenery.test.mjs` with Node 24 to check the
footprints of the instanced scenery against the main roads and branch paths,
plus reef visibility when switching between two seats. This covers both
compact and desktop detail settings. For visual checks use
`scripts/kart-racer.browser-test.html?scenario=preview&track=0&at=0.035`
with a zero-based track index and the starting fraction of the lap.

## Revision 17 · Longer circuits and faster karts

The live source is `kart-racer.html` with the scripts in `js/`. Revision 17
keeps the archived Kart 16 preview separate. All nine circuits use new control
points and scales, with 2,048 samples per circuit, three laps and twelve gates
per lap. A lap is 49–61% longer than the corresponding revision 15 lap, measured
along the centre line before rounding. Each main route has eight item rows, ten
runs of coins and ten turbo pads. Forks keep their own rewards.

| Circuit | Lap distance | Sport lap before | Sport lap now |
| --- | ---: | ---: | ---: |
| Kløversløjfen | 4.90 km | 46.8 s | 58.4 s |
| Solskinsbugten | 5.43 km | 54.3 s | 62.8 s |
| Midnatskronen | 5.91 km | 56.8 s | 68.8 s |
| Vulkanpasset | 4.64 km | 43.8 s | 57.3 s |
| Frosttinderne | 4.99 km | 47.3 s | 61.3 s |
| Junglestien | 4.69 km | 45.6 s | 55.5 s |
| Ravrevet | 5.20 km | 49.6 s | 61.4 s |
| Skysejlet | 5.33 km | 54.3 s | 67.2 s |
| Polskiftet | 5.76 km | 53.2 s | 67.0 s |

Each time is the three-lap Sport benchmark for Max in `npm run test:kart-ai`
divided by three. Distances use the same conversion as the speedometer,
0.52 km/h per simulation unit per second. The earlier menu used the 3D model
scale of 0.032 instead. Compare physical course lengths using the samples.

Base top speed rises by about 25% to 278–311 km/h. Acceleration, grip, braking,
turbo, projectile speed and rival anticipation were tuned together. Record and
ghost keys use revision 17. Existing preferences still apply.

The renderer shares pickup geometry across each scene, keeps the environment
map across races, and positions the sky and filters obstructing item boxes per
camera. The launch camera respects reduced motion. The mobile and desktop
menus retain a visible start button when the settings panel needs scrolling.

Use `npm run test:kart` for geometry, pace, controls and 27 eight-driver races.
Use `npm run test:kart-racing` and `npm run test:kart-arcade` for the vehicle,
ghost and item systems. Browser checks are under `scripts/kart-racer.browser-test.html`.

## Earlier versions


The game at kart-racer.html uses local Three.js and procedural scenery. No new packages or remote assets are required.

## Drift & Dyst: arcade racing (October 27)

Version 7 develops the driving/item loop around short, readable decisions. The
reference for those decisions was Nintendo's official driving-technique guide:
https://www.nintendo.com/jp/ichikara/aabpa/index_en.html. Wutborg retains its own
drivers, artwork and six courses. This is a single-player browser interpretation,
not a claim of feature or feel parity with Mario Kart; split-screen, online play,
gliding and wall-driving physics are outside this update.

- Two item slots with automatic reserve promotion. Golden double boxes award two
  items after the same roulette. A full inventory leaves the box for another kart.
  Using an item while the reserve roulette runs does not duplicate its award.
- Item supply considers both rank and distance behind the leader. Leaders receive
  defensive/ordinary weapons; distant chasers get more turbo and protection.
  Lightning is excluded from the first 12 seconds and from supply for 18 seconds
  after a use. Rivals receive the same item system and no adaptive speed bonus.
- Trippelturbo has three separate uses. Trykbølge clears nearby projectiles and
  spins nearby opponents on the same road height. Boosting reduces grass drag,
  allowing deliberate cuts through the existing run-off areas.
- Hold V, gamepad LB or the BESKYT touch button with Oliespor, Puls or Raket to
  trail the item behind the kart. It can intercept one projectile, consume the
  item and promote the reserve. Side/front hits still reach the kart. Incoming
  targeted rockets get a warning. C or brake plus item fires projectiles backward;
  AI braking does not inadvertently reverse its shots. Pause/recovery clears defence.
- Established drifts survive braking while enough speed remains. Three spark
  levels have their own sound cues. Tap drift in the air for a side roll (0.8 seconds).
  Hold for 0.3 seconds to switch to a backflip (1.2 seconds total), or 0.7
  seconds for a twisting backflip (1.65 seconds total). A full meter means
  the kart is ready to land. A clean trick earns 1.1 seconds of boost at
  racing speed. An unfinished trick forces a 0.8-second spin. Carrying drift
  from the ground through touchdown gives the smaller 0.45-second boost.
  Every course now has at least two ramps, and rivals can perform tricks.
- Start turbo uses the visible 2 cue; early holding briefly stalls the engine.
  With auto-accelerate, use the drift button for the same timing challenge.
- Time trial begins with exactly three turbo uses, no reserve or item pickups.
  Records and ghosts use revision 7; earlier records remain in storage.
- A closer, lower chase camera gives the player and nearby rivals more screen
  space. Resizing also resets a paused camera. The HUD shows reserve, stock,
  defence and trick/boost feedback. Results count boosts, tricks, blocks and
  overtakes. A short original synthesized race melody accelerates on the final
  lap, follows simulation time, and uses the existing sound switch.

Validation: `npm run test:kart-arcade` covers inventory order, double-box awards,
in-flight roulette changes, three-use stock, physical defence, side hits, backward
shots, elevation separation, shockwaves, comeback supply, lightning cooldown,
start timing with/without auto-accelerate, brake drifting, timed tricks, off-road
turbo, time-trial stock and held defence controls. The browser's `?scenario=arcade`
exercises those controls, HUD and 3D effects together. `?scenario=arcade-view`
provides a paused, constructed racing scene for visual inspection. All browser
QA suppresses score submissions and persistence.

The complete validation suite passed, including 18 eight-driver races over all
six courses and difficulties. Arcade has 18 targeted behavior checks. Browser QA
passed 26 arcade checks, 52 full Grand Prix checks and 33 refinement/ghost checks.
The rebuilt desktop menu used 280 draw calls against its existing 300-call
budget. The constructed race view was inspected at 1280 × 720 and 390 × 844.
These browser checks do not establish physical phone or controller performance.

## Blender car artwork (October 26)

The eight drivers now share an original Wutborg Sprint model built and exported
in Blender. It adds a tapered nose and splitter, sculpted sidepods with air
intakes, a rear diffuser and wing, six-spoke alloy wheels, wider rear tyres,
an open cockpit with roll hoop, and a suited driver with a wraparound visor.
Each driver keeps their paint and accent colors. Existing steering, wheel travel,
body motion, boost flames and shield effects animate the new model.

The editable `.blend`, local `.glb` and asset notes are in `assets/kart/blender/`.
Rebuild with `scripts/build-kart-model.py` in Blender. One GLB is loaded before
the first scene with an eight-second timeout; on failure the procedural kart
continues to work. Scene instances own their GPU resources independently of the
template. The model preview at `scripts/kart-racer-model-preview.html` supports
dragging and eight driver swatches. Physics and record versions remain at 6.

Validation: the complete `npm run validate` suite passed. The Blender browser
scenario passed 104 checks with 11,068 triangles per model and 255 menu draw
calls. The full six-race Grand Prix passed 52 browser checks (258 menu draw calls
after rebuilding the cup), including GPU cleanup. Handling passed all 17 browser
checks at 390 × 844. The close-up was visually checked at 1280 × 720 and 390 × 844;
these checks do not establish physical phone performance.

## Play

- Six courses: Kløversløjfen, Solskinsbugten, Midnatskronen, Vulkanpasset, Frosttinderne and Junglestien.
- Eight drivers, three difficulties, single race, six-race Grand Prix and time trial. Cup ties use the latest finishing order.
- The new courses add launch ramps, moving obstacles and narrow turbo side routes. Holding drift when landing gives a boost. Airborne karts can clear obstacles.
- Frosttinderne has reduced grip between 16% and 72% of the lap. Steer early; drifting also has less grip here.
- Volcano craters, snowy crystals, jungle temples and weather distinguish the landscapes. The Canvas fallback also draws ramps, obstacles and side routes.
- Keyboard: arrows/WASD to drive, Shift/X to drift, Space/Z for items, C to hold rear view, R to recover and Escape to pause. The thumbstick and touch buttons provide the same actions; gamepad Y holds rear view.
- Gamepad mappings remain available, but this update was not tested with a physical controller.

## Follow-up review: time trial and control fixes

Time trial now records the best completed run without recovery as a personal ghost for the same course revision and driver. It samples position, heading, road/jump height and furthest progress at 10 Hz, interpolates playback between samples and renders one translucent kart without shadows. The ghost never joins the physical field or takes pickups. The HUD compares elapsed time at the same progress on the recorded run; the reference uses first crossings so reversing does not corrupt the comparison. Pause freezes both playback and the clock. Item controls are hidden in time trial.

The four most recently updated driver/course ghosts are cached locally under `ghosts` in the existing save. Recordings are limited to ten minutes and 6,002 frames; malformed replays are rejected while records and preferences remain available. Faster clean runs replace their own ghost. Recovery runs still show normal results, but do not overwrite a clean ghost. On a storage quota error the oldest cached replays are removed until records/preferences can be saved. Existing record keys remain version 6.

Gamepad Start launches the selected race, pauses/resumes and continues/retries from results. B recovers during racing. Held Start cannot repeatedly toggle after reset, and held buttons do not activate when a controller connects. Mobile now has a separate recovery button. Pause/menu/restart clear pressed touch highlights and pending actions. Keyboard focus returns to driving after sound/fullscreen actions, repeated Escape keydowns are ignored, and recovery cannot move the kart during countdown. Kart collisions also compare total elevation plus jump height to prevent contact between separate heights.

## Racing update

Version 6 adds slipstream for both human and AI drivers. Follow an aligned, moving kart 60–300 simulation units ahead; after 1.3 seconds its wake provides up to 22 units of extra top speed and 30 units of acceleration. It fades over 0.5 seconds when the wake is lost. Opposite travel, off-road driving, spins, jumps and separated elevations cannot produce a tow. The AI includes earned slipstream speed in its existing corner/braking plan.

A nearby-car radar and side arrows show physical proximity, including lapped cars. The HUD names the next ranked rival and shows an approximate gap based on progress and current speed, not an official timing split. The rear camera switches immediately while C, gamepad Y or the touch button is held, and returns to chase view on release. Pause and restart clear held/view state; recovery clears the tow and resets the gearbox/camera.

The automatic gearbox provides five forward gears, reverse, neutral and engine RPM with shift hysteresis. This models audiovisual engine feedback; the existing continuous torque curve still drives the kart. Engine pitch and load now follow RPM and throttle, with a brief dip during shifts. Filtered tyre noise follows actual slip and surface, and stops in the air, menus or pause. Sound remains optional.

Completed laps show their time and difference against the best earlier/saved lap for five simulation seconds. Pause freezes this feedback. The best lap is visible during racing; the result lists all three lap splits. Result handling is idempotent so repeated display cannot award cup points twice.

Jump height now gates floor traps, shells, turbo pads and pickups; a high jump can clear traps without collecting objects on the ground. Coins use two animated instanced meshes for the entire course, retaining bobbing, spinning, collection and respawn while reducing draw calls. No new packages or external assets are required.

## Handling update

Version 5 replaces direct heading changes with a bicycle steering model and a separate momentum vector. Steering becomes less sensitive at speed, recenters quickly and responds faster to countersteering. Stationary karts cannot turn on the spot; steering reverses naturally when backing up. Acceleration tapers toward top speed, hills affect engine load and boost expiration sheds excess speed gradually.

Tyres have a limited lateral grip budget shared with acceleration and braking. Ice and grass reduce grip. Drifting lowers rear grip, allows countersteering and charges turbo only during a slide. Releasing drift restores grip progressively. Steering in the air changes the body orientation slightly while retaining the launch trajectory; landing boosts remain available.

Braking stops the kart before reverse engages after a 0.25-second hold. Gas brakes reverse motion before accelerating forwards. Gamepad sticks have a rescaled deadzone, triggers provide proportional throttle/brake and the D-pad can steer. Road-edge assistance acts only when the player is not actively steering or drifting.

Kart collisions apply mass-weighted impulses; barrier contacts remove outward velocity while preserving motion along the road. Wrong-way detection now includes backing up against the race direction. Recovery clears steering, yaw and slip state.

The 3D renderer interpolates physics poses between the fixed simulation steps. Body pitch and roll follow measured acceleration; wheels turn according to steering angle and accumulated travel. The chase camera blends heading with slide direction, looks into turns and resets after recovery.

## Implementation

The rival update uses a cached curvature plan and a grip/braking envelope covering the next 560 course units. Steering inverts the bicycle model, and the planned lane follows the inside of bends. Rivals choose passing lanes, predict moving obstacles, slow for imminent hazards and pursue pickups when the approach is safe. They plan take-off speed for curved landings and release charged drifts with a cooldown. Item tactics hold redundant boosts, reserve straight shots for aligned targets and avoid attacking protected opponents.

Hyggelig uses 88% base top speed with conservative cornering. Sport uses 106% and Expert 117%, with small fixed differences between rivals. Sport and Expert get a launch boost; their item cooldowns are 1.25 and 0.7 seconds. These profiles are fixed throughout a race. The player's physics and time-trial car remain unchanged.

js/kart-racer-data.js owns spline geometry, surface regions, ramps and obstacles. Physics, AI, rendering and the minimap share the same 1,024 samples. Side routes follow the road projection and do not bypass the twelve lap checkpoints. Their narrow safe area rewards accurate steering; leaving it incurs the normal off-road penalty.

js/kart-racer.js runs fixed 60 Hz physics and separately simulates jump height. js/kart-racer-3d.js renders course mechanics and particles; js/kart-racer-world.js batches landscape geometry. Weather and particle counts are capped. Mobile retains its reduced pixel ratio and shadow settings.

Settings stay under wutborg.kart.v2. Personal records now use track-id:v6:difficulty (or time), since slipstream and jump interactions change race times. Earlier records remain in storage. Highscore submissions identify version 6.

## Validation

npm run test:kart covers 45 checks, including eighteen complete races with all eight drivers (six courses × three difficulties). In addition to lap integrity, items, storage and geometry, it checks steering at rest and in reverse, high-speed steering, proportional inputs, the reverse delay, smooth boost expiration, countersteering, ice traction, airborne momentum, glancing barriers, collision momentum/energy, controller reconnects and equivalent physics under 30/60/144 Hz render schedules. Controller behavior is simulated; a physical controller and physical phones still require hands-on testing.

npm run test:expansions tests launching, landing boosts, obstacle clearance, side routes and ice alongside Mario and Borgstorm extensions.

npm run test:kart-ai runs 14 checks for rival profiles, starts, ice anticipation, passing, obstacle prediction, safe pickups, ramp setup, item tactics and drift release. It compares the new AI against the previous controller using the same physics, driver, pickups and moving hazards over three laps on each of the six tracks. The deterministic benchmark measured 20.0% shorter total race time for Sport; Expert was another 4.9% quicker overall and finished faster on every course. These are controlled simulations, not a prediction of a human player's win rate.

npm run test:kart-racing runs 21 checks for slipstream, radar, gears/RPM, lap comparisons, airborne interactions, rear view, command edges/reconnects, collision height, ghost interpolation/capture/validation/isolation and storage quota handling. The browser scenario `?scenario=racing` passed 27 integration checks including the Web Audio graph, rear camera, HUD, coin hiding/respawn and frozen lap feedback. `?scenario=refinement` passed 33 checks for focus restoration, held Escape, touch/gamepad recovery, gamepad race launch/retry, full time-trial recording/playback, ghost timing, pause and GPU resource cleanup. `?scenario=ghost-view` exposes that same recorded run for visual inspection. Portrait 390 × 844 and landscape 844 × 390 screenshots verified the time-trial HUD and recovery/rear-view buttons. Browser QA disables score submissions and persistence.

Serve the repository and open scripts/game-expansion.browser-test.html for isolated visual scenes without saved results. The existing scripts/kart-racer.browser-test.html covers the full six-race cup; ?scenario=preview&track=0&stop=10 supports course indices 0–5, an optional &at=0.46 starting fraction and &difficulty=expert (or normal/relaxed). The rival update's live Expert preview ran for 12 seconds on Frosttinderne without runtime errors. Browser screenshots verify local rendering; they do not establish performance on physical phones.

The six-race browser integration test exercises race completion, totals, final standings, restart, rendering budget and GPU resource cleanup.

The October 7 handling check (`scripts/kart-racer.browser-test.html?scenario=handling`) passed all 17 browser checks. Version 6 also passed the expanded full Grand Prix integration run: 52 checks, including all six races, three lap splits per result, duplicate-point protection and GPU cleanup. The same desktop menu now uses 261 draw calls, down from the previously measured 322; the existing budget of fewer than 300 passes. Browser checks do not establish physical controller or phone performance.
