# Damascus

An Even Realities G2 smart glasses application.

## Platform

Built for the [Even Hub](https://hub.evenrealities.com/) plugin platform. Apps run in a phone WebView and render on the G2 glasses (576×288 monochrome display) via BLE using the EvenAppBridge SDK.

## Getting Started

### Prerequisites

- Node.js 18+
- Even Hub CLI: `npm i -g @nicemove/evenhub-cli`
- Even Hub Simulator: `npm i -g @nicemove/evenhub-simulator`

### Development

```bash
npm install
npm run dev
```

### Testing

**Simulator** — fastest iteration loop:

```bash
evenhub-simulator http://localhost:5173
```

**QR Sideload** — test on real glasses over LAN:

```bash
evenhub qr --url "http://<your-lan-ip>:5173"
```

### Packaging & Publishing

```bash
evenhub pack app.json dist -o damascus.ehpk
```

Upload the `.ehpk` to the Even Hub developer console to submit for review.

## Display Constraints

- **Resolution**: 576 × 288 pixels
- **Color**: Monochrome green, 4-bit greyscale
- **Containers**: Max 4 image + 8 other containers per page
- **Input**: Touchpad/ring — click, double-click, scroll up/down

## License

Private
