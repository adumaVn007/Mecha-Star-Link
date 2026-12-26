# MSL Forest HD — terrain resolution correction
- Source: the 12 already-approved forest source crops in MSL_Forest_Tiles.zip (336–338 pixels wide); no redraw or AI upscale.
- Existing 64×96 variants retained in assets/worldmap/forest/ for comparison and fallback.
- 12 new RGBA PNG files in assets/worldmap/forest-hd/, 256×384 master canvas, 64×96 logical sprite, 64×32 ground footprint.
- Source fit is uniform (no intentional stretching), registered to existing sprites; front soil face is clipped to canonical 2:1 diamond edge.
- index.html: HD path; dynamic source rectangles for three wind layers; same variant selection, destination coordinates, effects, hit-testing and rules.
- worldmap-desert-test.html / js/wm/wm-desert-test.js: default HD forest and toggle between old and HD. Desert selection and all 27 desert files are unchanged.
- Base commit: 3f827fa91529a4e779d61bf8c9e7559564b8bf15. Current map data is identical to the embedded V2.2 map.
- Validation: PNG dimensions/alpha, 39 loaded assets with matching HD canvas, native Canvas render at 400% around cell (25,484), syntax checks, actual forest draw-source clipping checked for 64×96 and 256×384, 300×600 map with 71 places/32,840 forest cells/9,549 sand cells/105 matching roads unchanged. Browser binary unavailable for full browser/mobile play test. 
- To apply manually: extract ZIP contents at repository root; preserve existing low-res forest folder and database.
