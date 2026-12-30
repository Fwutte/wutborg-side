# Wutborg Sprint

Original kart artwork created for Wutborg in Blender 4.3.2. No third-party
models, textures, fonts or remote runtime services are used by this asset.

- `wutborg-sprint.blend`: editable source with named chassis and wheel groups.
- `wutborg-sprint.glb`: game-ready export, including all eight material roles.
- `../../../scripts/build-kart-model.py`: reproducible Blender build/export script.

Rebuild from the repository root:

```sh
blender --background --factory-startup --python scripts/build-kart-model.py
```

The helpers in the build script accept the game's coordinates: X right, Y up,
Z forward. The exporter converts Blender's coordinates to glTF's Y-up system.
The four `Wheel_FL`, `Wheel_FR`, `Wheel_RL`, `Wheel_RR` nodes have independent
steering/spin frames. Tyre radius is 0.342 scene units. The `Chassis` node contains
the body and four driver pivots (PilotBody, PilotHead, PilotLeft and PilotRight). Each part is merged by material. The renderer attaches the head and arms to the torso and adds eight distinct helmet crests.

`Paint` and `Accent` are recolored for each existing driver at runtime. Other
materials are `Carbon`, `Alloy`, `Rubber`, `Visor`, `Lamps` and `TailLamps`.
The game puts the race number on the bonnet and the driver name and number on
the rear wing. The two planes follow the slopes defined by the build script.
The six tail lights brighten under braking. The GLB has no external dependencies or texture downloads. Each instantiated
kart owns cloned geometry/materials so course cleanup leaves the template intact.
If loading fails or times out after eight seconds, the existing procedural 3D
kart remains available; the existing Canvas fallback handles unavailable WebGL.

Serve the repository and open `scripts/kart-racer-model-preview.html` for a
rotatable close-up with all eight driver colors. The browser test at
`scripts/kart-racer.browser-test.html?scenario=blender` checks model loading,
colors, axes, wheel rotation, scene ownership and the existing menu draw budget.

## Wutborg rocket

The rocket has its own editable Blender model, GLB and transparent item icon.
The GLB points along local +Z, with the engine outlet at Z = -1.29.
The game attaches its animated exhaust only when fired. The rearward launch
uses the same asset even though homing is disabled.

Rebuild the mesh and GLB with Blender 4.3 from the repository root.

```sh
blender -b -t 2 --factory-startup --python-exit-code 1 -P scripts/build-kart-rocket.py
node scripts/kart-racer-rocket.test.mjs
```

The test checks both shot directions, resource sharing, switching back to a
pulse and orientation across the nine tracks. The 256px icon is a separate
transparent render of the same model with its engine active.

## Rødlyn · Max

Build the original chassis, wheels and turbines from the repository root with Blender 4.3.

```sh
blender -b -t 2 --factory-startup --python-exit-code 1 -P scripts/build-kart-rodlyn.py
```

The loader pairs `rodlyn.glb` with Max, falling back to the Sprint pilot if needed. Each
instance gets its own materials and wheel pivots. The two rear `Fan_L` and
`Fan_R` nodes spin about local Z. Keep their centres aligned with the boost
outlets in `addKartEffects`. Run the browser test at
`scripts/kart-racer.browser-test.html?scenario=blender` to check all eight
drivers, wheel rotation and the 16,000 triangle budget for a distant opponent including Max.

## Max · racing mechanic

Rebuild the editable driver and both levels of detail from the repository root.

```sh
blender -b -t 2 --factory-startup --python-exit-code 1 -P scripts/build-kart-max.py
node scripts/kart-racer-pulse.test.mjs
```

The `max.glb` model keeps vertex colours and six moving parts. The suit and
arms share the Sprint rig conventions. The eyes blink in head space and the
scarf moves in torso space. Only the centre pulse orb rises to clear the hair.
The menu uses the transparent head render `max.png`.

Each pivot has a matching set of `Far_` meshes. Three.js switches detail per
camera at 13 world units with 10% hysteresis. Rødlyn and Max together use
27,526 triangles up close and 15,592 at distance. The browser test exercises
both levels and verifies that the other seven drivers retain their own rigs.

## Månesegl · Luna

Build the chassis from the repository root with Blender 4.3.

```sh
blender -b -t 2 --factory-startup --python-exit-code 1 -P scripts/build-kart-maanesegl.py
```

The game pairs the chassis with the separate lynx driver in `luna.glb`. The separate
`Sail_L` and `Sail_R` hinges rotate about Z when boosting or braking, with a
fixed position for reduced motion. The `MoonDrive` material connects the
illuminated rims, wing edges and thrusters. Keep both exhausts aligned with
`addKartEffects` at X ±0.511, Y 0.383 and Z −1.526 in game coordinates.

Månesegl and Rødlyn use the same Blender mesh helpers in `scripts/kart_mesh.py`.
Build each in a fresh Blender process. Run the `blender` browser scenario above
to verify wheel alignment, pilot selection and the 16,000 triangle budget.

## Luna · lynx pilot

Rebuild the driver from the repository root with Blender 4.3.

```sh
blender -b -t 2 --factory-startup --python-exit-code 1 -P scripts/build-kart-luna.py
```

`LunaEarL`, `LunaEarR` and `LunaEyes` are attached to the head at runtime.
The ears lean back under boost and respond independently to steering. The
rear crescent keeps its full silhouette even on the distance model.
`luna.png` is a transparent portrait of the head for the driver selector.

Luna and Maximus use `scripts/driver_mesh.py` for coloured mesh generation and
export. Each build produces both levels of detail on the same animation pivots.
The vehicle and driver load separately, so a failed download only replaces the
missing component with the corresponding part of Sprint.

## Rosenfalk · Freja

Rebuild the air racer with Blender 4.3 from the repository root.

```sh
blender -b -t 2 --factory-startup --python-exit-code 1 -P scripts/build-kart-rosenfalk.py
blender -b -t 2 --factory-startup --python-exit-code 1 -P scripts/build-kart-freja.py
```

Freja's goggles, bill and winged star belong to `PilotHead`. The two additional
pivots `FrejaEyes` and `FrejaFeathers` handle blinks and the motion of the
three long feathers in turns, on jumps and under boost. The front `Propeller` and rear `Impeller`
rotate around their local Z axes in opposite directions. The engine speed
follows the kart speed. Reduced motion stops both rotors and keeps the
`Afterburner` colour cue. Align the single boost flame in `boostJet` with
the nozzle at (0, 0.458, −1.555) in game coordinates. The `blender` browser
scenario checks the pivots and the combined 16,000 triangle budget at distance.

## Tordentyr · Otto

Rebuild the muscle car with Blender 4.3 from the repository root.

```sh
blender -b -t 2 --factory-startup --python-exit-code 1 -P scripts/build-kart-tordentyr.py
blender -b -t 2 --factory-startup --python-exit-code 1 -P scripts/build-kart-otto.py
```

The chassis and Otto have separate pairs of horns. His shorter forelock
(`OttoMane`) moves less in the wind and bobs on impact. `OttoEyes` blinks
independently of Freja. Both drivers use the shared eye and glove builders
in `driver_mesh.py` and have two detail levels for all six moving parts.
The browser test checks the kart and driver together against budgets of
16,000 distant and 28,000 close triangles.
The centre `Flywheel` rotates about local Z with kart speed unless reduced
motion is enabled. The `Dynamo` material links the intake, flywheel bezel
and exhaust rings. The twin blue jets in `boostJet` start at (±0.52, 0.378,
−1.581) in game coordinates. Run the `blender` browser scenario to check
the pivot, outlet placement and 16,000 triangle budget at distance including the driver.

## Jadevinge · Nova

Rebuild the dragonfly kart from the repository root with Blender 4.3.

```sh
blender -b -t 2 --factory-startup --python-exit-code 1 -P scripts/build-kart-jadevinge.py
```

The upper pair (`CrownL`, `CrownR`) and lower
pair (`PetalL`, `PetalR`) pivot at the wing roots. `tintOpal` shades each
`Opal` panel by distance from its hinge. Steering banks the panels, boost
sweeps them back and flight spreads them in place of the generic glider.
Reduced motion keeps the wings at rest. `Lucent` controls the jewel and
engine lighting. Match the jets to (±0.465, 0.361, −1.565) in game coordinates.
The `blender` scenario checks wing movement, exhausts and the combined
16,000 triangle budget.

## Isbryder · Bjørn and Solhale · Alma

Build each model in a fresh Blender 4.3 process.

```sh
blender -b -t 2 --factory-startup --python-exit-code 1 -P scripts/build-kart-isbryder.py
blender -b -t 2 --factory-startup --python-exit-code 1 -P scripts/build-kart-solhale.py
```

The common seat, steering wheel and axles
in `kart_mesh.py` keep the contact points aligned with Sprint.

- Isbryder turns `SpotL` and `SpotR` together around local Y. The grille
  and headlight rings use `PolarLight`. Frost jets start at (±0.687, 0.414, −1.544).
- Solhale tilts `FinL` and `FinR` out around local Z with speed and boost.
  `Sunrise` lights the fins and rear sun. Sunset jets start at (±0.514, 0.385, −1.568).

Motion stops while paused. Reduced motion keeps the pivots at rest while
preserving boost lighting. The `blender` browser scenario checks both rigs,
the jet alignment and the 16,000 triangle budget per kart including its pilot.

## Skybrud · Storm

Build the kart and thunder dragon independently with Blender 4.3.

```sh
blender -b -t 2 --factory-startup --python-exit-code 1 -P scripts/build-kart-skybrud.py
blender -b -t 2 --factory-startup --python-exit-code 1 -P scripts/build-kart-storm.py
```

The two rear wings (`FoilL`, `FoilR`) rise on opposite local Z rotations.
The six-blade `Rotor` spins inside the stationary nozzle. `Plasma` controls
the light strips and turbine. A single jet starts at (0, 0.49, −1.569).
Reduced motion keeps the wings and rotor still while retaining the lights.

`StormEyes` and `StormCrest` attach to `PilotHead` independently for blinking
and wind response. All six pilot pivots have close and distant geometry.
The `blender` scenario checks both detail budgets and the active wing rig.
The menu portrait `storm.png` is a transparent render of the assembled head.


## Nova, Bjørn and Alma

Build the final three drivers independently with Blender 4.3.

```sh
blender -b -t 2 --factory-startup --python-exit-code 1 -P scripts/build-kart-nova.py
blender -b -t 2 --factory-startup --python-exit-code 1 -P scripts/build-kart-bjorn.py
blender -b -t 2 --factory-startup --python-exit-code 1 -P scripts/build-kart-alma.py
```

Nova's gills flex with speed and steering. Bjørn's pom-pom moves with
steering, jumps and impacts. Alma's forelock sweeps back under boost.
Each driver has a separate blink pivot, near and far meshes, and a
transparent portrait rendered from the model. The `blender` browser
scenario measures the kart and driver against the detail budgets at
both distances.
