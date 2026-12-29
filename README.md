<div align="center">

<img src="public/favicon.svg" width="64" alt="Mixora logo" />

# Mixora

**A calm colour-mixing studio.** Drop paint into a ceramic bowl, stir it into marbled swirls and watch it blend the way real pigment does. Then try it matte, glossy, metallic or pearl.

[![Live demo](https://img.shields.io/badge/Live_demo-Open_Mixora-C2552F?style=for-the-badge)](https://shafinahmedbd967-art.github.io/mixora-color-asmr/)

![React](https://img.shields.io/badge/React_18-20232A?logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-646CFF?logo=vite&logoColor=white)
![Canvas](https://img.shields.io/badge/Canvas_2D-E34F26?logo=html5&logoColor=white)
![Web Audio](https://img.shields.io/badge/Web_Audio_API-555)

</div>

<p align="center">
  <img src="docs/screenshots/studio.webp" alt="Mixora studio with five paints stirred into a glossy swirl" width="100%" />
</p>

## The idea

Watching colours fold into each other is quietly satisfying. Mixora turns that into something you can play with for five minutes between tasks: no goals unless you want one, soft sounds, and colour that behaves like the real thing. Blue and yellow make green here, not grey.

## Features

### Pour and stir
- **Tap** the bowl to let a drop of paint fall; it lands with a ripple and a soft *blop*.
- **Drag** to stir. A small fluid simulation folds the paints into marbled streaks; keep going and they blend evenly.
- **Swirl** sets up a slow whirlpool so you can just watch.
- 15 artist paints (Lemon Yellow, Vermilion, Ultramarine, Phthalo Blue, Viridian, Burnt Sienna, Titanium White…) plus **any colour you pick**. Up to five colours share the bowl.

### Colour that behaves like paint
Mixora can mix three ways, so you can see the difference:

| Model | How it works | Yellow + blue |
|---|---|---|
| **Paint** | Kubelka–Munk pigment model via [spectral.js](https://github.com/rvanwijnen/spectral.js): each colour becomes a reflectance curve over 38 wavelengths | green |
| **Light** | Additive mixing, like overlapping spotlights | close to white |
| **Digital** | Plain RGB averaging, what most apps do | dull grey-green |

The side panel shows the colour you would get if everything were blended: its name (from a list of 60 named colours, matched in OKLab), its hex code, the recipe as percentages, and how evenly blended the bowl is right now.

### Five finishes

<p align="center"><img src="docs/screenshots/finishes.webp" alt="The same swirl in matte, satin, glossy, metallic and pearl finishes" width="100%" /></p>

**Matte, Satin, Glossy, Metallic and Pearl.** Each finish is real-time shading. Surface normals come from the thickness of the paint, and the light follows your pointer. Flat paint always shows its true colour; only ridges and drops catch the light. Matte is chalky with a little grain. Glossy has sharp wet highlights and a window reflection. Metallic has deep shadows, tinted glints and sparkling flakes. Pearl has a slow rainbow shimmer.

### Three modes

| Mode | What you do |
|---|---|
| **Studio** | Free play: mix, compare models, save colours you like. |
| **Match a colour** | Mixora mixes a secret colour from two or three tubes. Recreate it; a score in OKLab tells you how close you are, and *Show the paints* gives a hint. No timer. |
| **Drift** | Hands off. Harmonious paints pour in by themselves while a slow swirl and a warm ambient chord play; the interface fades away. |

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/match.webp" alt="Match a colour mode" /></td>
    <td width="50%"><img src="docs/screenshots/drift-night.webp" alt="Drift mode at night" /></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/night-metallic.webp" alt="Night studio with a metallic finish" /></td>
    <td width="50%"><img src="docs/screenshots/light-model.webp" alt="Light mixing model" /></td>
  </tr>
</table>

### And also
- **Swatch book**: save a colour with its name and recipe; click to copy the hex.
- **Save image**: download the bowl as a PNG.
- **A colourful studio**: the colours in your bowl float softly behind the whole interface, in day and night themes.
- **ASMR sound, generated live** (no audio files): a soft *blop* when a drop lands, a thick wet squish while you stir that follows your speed, little air bubbles popping, the spoon clinking when you stir near the rim, and a chime when you match a colour.
- Works with touch, respects *reduce motion*, remembers your theme, finish and swatches.

<p align="center"><img src="docs/screenshots/mobile.webp" alt="Mixora on a phone" width="260" /></p>

## Keyboard

| Key | Action |
|---|---|
| `1`–`9` | Pick a paint |
| `S` | Swirl on / off |
| `C` | Clear the bowl |

## Run it

```bash
git clone https://github.com/shafinahmedbd967-art/mixora-color-asmr.git
cd mixora-color-asmr
npm install
npm run dev        # http://localhost:5173
```

`npm run build` creates the static site in `dist/`. Pushing to `main` runs `.github/workflows/deploy.yml`, which type-checks, builds and publishes to GitHub Pages.

## How it works

```
src/
├── App.tsx               # modes, side panel, swatch book, match logic
├── components/
│   ├── Bowl.tsx          # canvas, pointer input (tap = pour, drag = stir), render loop
│   └── Tubes.tsx         # the paint tubes
└── lib/
    ├── sim.ts            # the paint simulation and the finishes
    ├── color.ts          # paint / light / digital mixing, OKLab, colour names
    ├── paints.ts         # tube colours and Drift palettes
    └── sound.ts          # generated drips, stirring, chime, ambient pad
```

- **Simulation:** a 128 × 128 grid holds the amount of each paint per cell plus a velocity field. Stirring adds velocity along the drag; each frame the velocity is made incompressible with a pressure solve (Gauss–Seidel with over-relaxation), then paint is carried along it with semi-Lagrangian advection. That is why stirring folds the colours into thin streaks instead of pushing them to the edge.
- **Fast pigment mixing:** the Kubelka–Munk maths is too slow to run per pixel, so each cell's recipe is rounded to 1/24 steps and looked up in a cache. A bowl usually needs only a few hundred real mixes.
- **Shading:** paint thickness acts as a height map; its slope gives a normal for diffuse and specular light. Each finish changes the shininess, highlight colour and extra effects (grain, flakes, iridescence).

## Credits

- Pigment mixing: [spectral.js](https://github.com/rvanwijnen/spectral.js) by Ronald van Wijnen (MIT)
- Icons: [Lucide](https://lucide.dev) (ISC)
- Fonts: Young Serif and Manrope (SIL Open Font License)

## Author

**Shafin Ahmed** · CSE, Daffodil International University
[Portfolio](https://shafinahmedbd967-art.github.io) · [GitHub](https://github.com/shafinahmedbd967-art) · [LinkedIn](https://www.linkedin.com/in/shafin-ahmed-cse2305184/)
