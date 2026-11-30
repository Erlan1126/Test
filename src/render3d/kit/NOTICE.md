# 3D models

The `.glb` files here are free, public-domain art (CC0 1.0: free for commercial use, no
credit required; we credit anyway):

- `building_*`, `skyscraper_*`: Kenney, City Kit (Commercial) 2.1, https://kenney.nl/assets/city-kit-commercial
  (optimized copies from the npm package `@netforge/asset-library-files` 0.2.0, whose NOTICE
  records each pack's CC0 licence)
- `tree_*`, `bush*`, `flower_*`, `rock_*`, `stump`, `fence`: Kenney Nature Kit / Quaternius, CC0 1.0,
  via `@netforge/asset-library-files`
- `sedan`, `taxi`, `suv`, `van`, `police_car`, `hatchback_sports`, `delivery_van`, `sedan_sports`,
  `suv_luxury`, `truck`, `truck_flat`, `delivery_flat`, `garbage_truck`, `ambulance`, `firetruck`:
  Kenney Car Kit, https://kenney.nl/assets/car-kit, CC0 1.0, via `@netforge/asset-library-files` 0.2.0
  (that package holds no other City Kit (Commercial) models than the eight buildings and three
  skyscrapers above, and no Suburban or Roads kit)
- `mini_*`: Kenney Mini Characters, https://kenney.nl/assets/mini-characters, CC0 1.0. Stored
  frozen in their standing pose, without the skeleton and animations the game never used
  (`scripts/kit-bake-people.mjs`; the rigged originals came in commit dcfbcc0)
- `tt_*`: the toytown-gl model kit (`@toytown/models` 0.2.0, https://github.com/bpowerie25/Toytown),
  CC0 1.0 (see its models/LICENSES.md)

Some are meshopt-compressed (`npx @gltf-transform/cli meshopt`), which changes only how they
are stored. `scripts/kit-embed.py` embeds them into `src/render3d/kitdata.ts` (with the
pictures several models share stored once).
