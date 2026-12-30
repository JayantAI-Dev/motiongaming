# Runner model scripts

How `models/` was made from the two Gemini runner drawings (not used by the game at run time).

- `joints.py`: joint positions picked on each drawing (pixels).
- `build.py male|female`: run with Blender's Python (`pip install bpy pillow numpy`); traces the outline into tubes, fuses them (voxel remesh), projects UVs from the front, adds the skeleton and skin weights, exports `male.glb` / `female.glb`.
- `tex.py male|female`: front, painted back, bib-free front and recolour mask textures.

Paths inside point at a scratch folder (`/tmp/rig`) and the uploaded drawings; change them before running again.
- `build2.py male` with `SCULPT=/path/to/sculpt.glb` (v46): uses a sculpted mesh made from the same drawing (Hunyuan3D, sent by Jayant) instead of the traced tubes. It is fitted to the drawing's silhouette, decimated to ~15k faces, painted with the same front/back textures (the head's sides and back take the painted hair), skinned with Blender bone-heat weights on a helper skeleton along the limbs, then bound to the same straight-up bones.
