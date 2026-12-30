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

The loader pairs `rodlyn.glb` with the four pilot pivots from Sprint. Each
instance gets its own materials and wheel pivots. The two rear `Fan_L` and
`Fan_R` nodes spin about local Z. Keep their centres aligned with the boost
outlets in `addKartEffects`. Run the browser test at
`scripts/kart-racer.browser-test.html?scenario=blender` to check all eight
drivers, wheel rotation and the 16,000 triangle budget including Max.
