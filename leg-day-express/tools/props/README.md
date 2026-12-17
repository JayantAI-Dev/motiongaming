# Street props (CAD)

`models/props.glb` (scooter, auto-rickshaw, street lamp) is modelled in code with [build123d](https://github.com/gumyr/build123d), following the `render` Claude Code skill (github.com/mfranzon/render), then cut down for phones in Blender.

1. `street_props.py`: the models (metres; X right, Y forward, Z up). Each part is exported as a node named `<prop>_<material>` by `glb.py` (exact face normals, so fillets stay smooth).
2. `dec.py`: Blender (`pip install bpy`) decimates each node to a triangle budget and smooths by angle: `python dec.py props.glb props-d.glb '{"scooter_paint":340, ...}'` (budgets used are in the PR).
3. Copy the result to `models/props.glb`. `js/figure.js` loads it with the runners; `world.js` (scooters, lamps) and `obstacles.js` (auto) use the parts when present and fall back to the old box versions otherwise. `?props=0` shows the old ones.

Paths inside the scripts point at scratch folders; change them before running again.
