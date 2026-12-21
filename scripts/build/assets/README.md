# Image sources

SVG sources of the raster images in `public/`. Regenerate with `rsvg-convert` (librsvg, `brew install librsvg`), from this folder:

```sh
rsvg-convert -w 1200 -h 630 og.svg -o ../../../public/og.png
rsvg-convert -w 180 -h 180 icon.svg -o ../../../public/apple-touch-icon.png
rsvg-convert -w 192 -h 192 icon.svg -o ../../../public/icon-192.png
rsvg-convert -w 512 -h 512 icon.svg -o ../../../public/icon-512.png
```

`public/favicon.svg` is served as is (no source here). `icon.svg` is full-bleed with the glyph inside the central 60%, so the
same files work as maskable icons. The forms in `og.svg` are the `hrad` pattern from `src/domain/vzory.ts`.
