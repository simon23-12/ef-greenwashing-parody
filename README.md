# The Great EF Greenwashing Parody

A satirical exhibition of eco-illusions and corporate greenwashing, made by the EF.

The page is static: `index.html` shows the wall image as background and renders every exhibit listed in `works.json`.

## Adding the students' work

The exhibits come from a wall in LMG Tools (`/galerie`). When the wall is complete:

```bash
node scripts/import.mjs "<wall link or id>"
```

This downloads every file into `works/` and rewrites `works.json`. Only first names are kept, because this repo is public; pass `--full-names` to keep the names as written on the wall.
