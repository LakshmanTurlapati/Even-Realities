# Stargazer

Stargazer is an Even Realities G2 app that turns the glasses display into a live sky guide. It renders stars, constellations, planets, the Sun, and the Moon on the 576 x 288 glasses canvas and adds a finder for tonight targets.

## What It Does

1. Shows a live star field that follows heading and head pitch.
2. Calibrates compass heading from the phone and glasses sensors.
3. Draws planets, the Sun, the Moon, constellation lines, and a selected target guide.
4. Lists tonight highlights and rise or set context in the phone view.

## Even Hub Fit

The app follows the current Even Hub docs for a phone WebView app that sends a fixed glasses canvas through the SDK. The display design keeps to the G2 limits of 576 x 288 pixels, 4 bit greyscale, simple silhouettes, and limited image containers.

Official docs: [Even Hub docs](https://hub.evenrealities.com/docs)

## Icon

The app icon uses a 24 x 24 native pixel grid with a simple glasses silhouette, star marker, and finder cue. It is greyscale only so it can map cleanly to the G2 green display style and the Even Hub store review rules.

Source icon: `public/stargazer_pixel_icon.svg`

Native PNG icon: `public/stargazer_pixel_icon_24.png`

Store foreground: `public/stargazer_pixel_foreground_24.png`

Store background: `public/stargazer_pixel_background_24.png`

Regenerate the icon with:

```bash
npm run icon
```

## Setup

Use Node.js 18 or newer.

```bash
npm install
```

## Development

Start the local app:

```bash
npm run dev
```

Run the simulator after the local app is running:

```bash
npm run simulate
```

## Verification

Run the test suite:

```bash
npm test
```

Build the app:

```bash
npm run build
```

## Packaging

Create an Even Hub package:

```bash
npm run pack
```

Upload the generated package through the Even Hub developer portal.

## Manifest Notes

`app.json` declares the Stargazer package, the 202601 edition, English language support, and the location permission used for sky placement.

## License

Private
