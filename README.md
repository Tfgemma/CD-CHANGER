# CD Changer

A 3D crystal CD changer for [DeskThing](https://deskthing.app). Every song you play on your computer drops into the changer as its own CD, printed with the album art, while the background turns into a halftone print in the album's colors.

Made for the Echo Show 5 (960 × 480) and other DeskThing screens of the same shape.

![CD Changer, liquid glass theme](docs/theme-glass.jpg)

## What it does

- **A real changer.** Each new song slides in as a new disc and the older ones sink back into the stack. The disc spins while music plays.
- **Holographic like sticker.** Press like and a foil sticker in the album's colors gets slapped onto that CD's case. It stays on that disc, even if your music app can't save likes.
- **CD booklet.** Tap the case to pull out the cover at full size with the song details. Tap anywhere to close it.
- **Screensaver.** After a while without touches, the case opens a little, the album photo drops in as the insert, and a laser-engraved copy of the CD slides out and spins next to it, with the cover etched in frosted white and the song engraved around the edge.
- **Reacts to your music (Windows).** A glow in the album's color breathes behind the CD and the level bars follow what's playing on your PC.
- **Sounds.** Soft clicks, a motor whir when CDs swap, a slap for the sticker. All generated live, no audio files.
- **Three themes:** Liquid glass, Crystal noir (dark crystal with a neon title in the album's color) and Monochrome (black and white).

| | |
|---|---|
| ![Crystal noir theme](docs/theme-crystal.jpg) | ![Monochrome theme](docs/theme-mono.jpg) |
| ![Holographic like sticker](docs/like-sticker.jpg) | ![CD booklet](docs/booklet.jpg) |

![Screensaver: the case opens and the laser-engraved CD slides out](docs/screensaver.jpg)

## Install

You need DeskThing 0.11.9 or newer on your computer.

**From GitHub (gets updates):** in DeskThing, add a community app and paste this link: `https://github.com/Tfgemma/CD-CHANGER`

**From a file:** download `cdchanger-v*.zip` from the [latest release](../../releases/latest), then in DeskThing go to **Downloads → Upload App** and pick the zip.

Then open the CD Changer on your DeskThing device. The music comes from DeskThing's music source (Local Audio, Spotify and so on), so set that up first in DeskThing's music settings.

## Settings

In DeskThing, open the CD Changer's settings:

| Setting | What it does |
|---|---|
| Theme | Liquid glass, Crystal noir or Monochrome |
| Screensaver | Start it after 30 s, 1, 2 or 5 minutes, or never |
| 24-hour clock | 21:30 instead of 9:30 pm |
| Sounds | Button clicks, changer whir, sticker slap |
| React to music | Glow and level bars that follow your music (Windows only) |

## Good to know

- **React to music works on Windows only.** It reads Windows' own speaker level meter (the bar in the volume mixer) through a small PowerShell helper that starts with the app. Nothing is recorded or sent anywhere: only a single loudness number, about 25 times a second, goes from your PC to your DeskThing screen. On Mac and Linux the rest of the app works normally; switch the setting off there.
- **Likes:** the like button also asks your music app to like the song when the source supports it. The sticker is saved on the device either way.
- **Performance:** the heavy visuals (printed discs, halftone, laser etching) are drawn once per song and shown as images, so it runs smoothly on slower screens like the Echo Show.

## Build it yourself

```bash
npm install
npm run build        # packages dist/cdchanger-v<version>.zip
```

To try the interface in a normal browser with sample songs (no DeskThing needed):

```bash
npx vite --config preview/vite.config.ts
```

Add `?theme=crystal`, `?theme=mono` or `?paused=1` to the address to see the other looks.

The project uses React, Vite and zustand with the DeskThing client and server SDKs.

| Folder | What's inside |
|---|---|
| `src/` | The screen: changer, panels, sticker, booklet, screensaver, sounds |
| `server/` | Runs in DeskThing on your PC: settings and the Windows level meter |
| `shared/` | Settings types used by both |
| `preview/` | Browser preview with sample songs |

## License

MIT, see [LICENSE](LICENSE). Made by Emmanuel López.
