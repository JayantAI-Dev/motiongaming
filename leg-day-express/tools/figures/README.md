# Runner model scripts

How `models/` was made from the two Gemini runner drawings (not used by the game at run time).

- `joints.py`: joint positions picked on each drawing (pixels).
- `build.py male|female`: run with Blender's Python (`pip install bpy pillow numpy`); traces the outline into tubes, fuses them (voxel remesh), projects UVs from the front, adds the skeleton and skin weights, exports `male.glb` / `female.glb`.
- `tex.py male|female`: front, painted back, bib-free front and recolour mask textures.

Paths inside point at a scratch folder (`/tmp/rig`) and the uploaded drawings; change them before running again.
