# DM00c visual direction

Aim for 1993 DOOM: first-person 3D rooms with pixelated repeating textures, sector-like light levels, directional billboard enemies, foreground weapon sprites and readable high-contrast silhouettes. No flat coloured cubes as final art. Use nearest filtering, sRGB textures, opaque wall surfaces, alpha-tested sprites, no smoothing of sprite pixels. Keep HUD separate from the scene and readable at 720p; no flashing required for feedback.

DM01a: authored industrial room with textured walls, floor, ceiling, doorway, recessed lights, crates and a clear exit. DM01b: enemy billboard and weapon art. DM01c: screenshot review, resize and accessibility checks.

Asset provider contract: semantic IDs independent of filenames, dimensions and sprite offsets, default Freedoom provider and optional local IWAD provider. Import via file picker, validate header/directory bounds and size limits, decode PLAYPAL, flats, patch columns, PNAMES and TEXTURE1/2; no network upload, no commercial assets in CI, screenshots or deployment. Reject malformed files and fall back safely. Implement and test importer separately before exposing it. No claim of official endorsement.
