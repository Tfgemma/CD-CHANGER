import { CSSProperties, FC, ReactNode, useEffect, useRef, useState } from "react";
import { Disc, useStore } from "./store";
import { Saver } from "./Saver";
import { paletteFromHsl, useAlbumPalette } from "./palette";
import { useDiscImage, useHalftone } from "./prerender";
import { HeartIcon, NextIcon, PauseIcon, PlayIcon, PrevIcon, RepeatIcon, ShuffleIcon } from "./icons";
import { playClick, playHinge, playPeel, playSlap, playSwap, setSoundsEnabled, unlockAudio } from "./sounds";
import { DeskThing } from "@deskthing/client";

/* ================= helpers ================= */

const useNow = (ms: number) => {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
};

const splitArtist = (raw?: string | null): [string, string | null] => {
  if (!raw) return ["", null];
  const parts = raw.split(/\s+[—–]\s+/);
  if (parts.length < 2) return [raw.trim(), null];
  return [parts[0].trim(), parts.slice(1).join(" — ").trim() || null];
};

/** The playing CD floats in front; older ones sink back into the changer */
const placement = (d: number): CSSProperties => {
  if (d === 0) return { transform: "translate3d(0,0,0) rotateY(0deg)", opacity: 1, zIndex: 10 };
  if (d < 0) {
    const n = -d;
    return {
      transform: `translate3d(${-9 * n}vh, ${-3 * n}vh, ${-34 * n}vh) rotateY(${12 * n}deg)`,
      opacity: n > 2 ? 0 : 0.42 / n,
      zIndex: 10 - n,
    };
  }
  // CDs after the current one (after going back) wait off to the right
  return { transform: `translate3d(${70 + d * 10}vh, 0, -10vh) rotateY(-40deg)`, opacity: 0, zIndex: 9 };
};

const SOURCE_NAMES: Record<string, string> = {
  spotify: "spotify",
  local: "local audio",
  audio: "local audio",
};
const sourceName = (src?: string | null) => (src ? SOURCE_NAMES[src.toLowerCase()] ?? src.toLowerCase() : "");

/* ================= the 3D CD ================= */
const THEMES = ["glass", "crystal", "mono"];
/** Black-and-white look: silver sticker, white glow */
const MONO_PALETTE = paletteFromHsl([0, 0, 0.5]);


const CaseLines: FC<{ strong?: boolean }> = ({ strong }) => (
  <svg className={`case-lines ${strong ? "strong" : ""}`} viewBox="0 0 100 100" preserveAspectRatio="none">
    <rect x="1.2" y="1.2" width="97.6" height="97.6" rx="3" />
    <rect x="3" y="3" width="94" height="94" rx="2.2" className="thin" />
    <rect x="8.5" y="7" width="85" height="86" rx="5" className="thin" />
    <path d="M1.2 27 h4 v16 h-4 M1.2 57 h4 v16 h-4" />
    <path d="M13 16 v-5 h5 M89 16 v-5 h-5 M13 84 v5 h5 M89 84 v5 h-5" />
    <path d="M51 7 v3 M51 90 v3 M8.5 50 h3 M90.5 50 h3" />
  </svg>
);

/** Four-point star glint, like light catching on crystal */
const Glint: FC<{ className?: string }> = ({ className }) => (
  <svg className={`glint ${className ?? ""}`} viewBox="-10 -10 20 20" aria-hidden>
    <path d="M0-10C.5-2 2-.5 10 0 2 .5.5 2 0 10-.5 2-2 .5-10 0-2-.5-.5-2 0-10Z" />
  </svg>
);

type Holo = { a: string; b: string; c: string };

/** Holographic "liked" sticker in the album's colors, slapped onto the lid */
const Sticker: FC<{ holo: Holo; fresh: boolean }> = ({ holo, fresh }) => (
  <div
    className={`sticker ${fresh ? "slap" : ""}`}
    style={{ "--ha": holo.a, "--hb": holo.b, "--hc": holo.c } as unknown as CSSProperties}
  >
    <div className="foil" />
    <div className="shine" />
    <svg className="sticker-heart" viewBox="0 0 24 24">
      <path d="M12 20.3s-7.8-4.6-9.2-9.6C1.9 7.3 4 4.2 7.3 4.2c2 0 3.5 1.1 4.7 2.8 1.2-1.7 2.7-2.8 4.7-2.8 3.3 0 5.4 3.1 4.5 6.5-1.4 5-9.2 9.6-9.2 9.6z" />
    </svg>
    <span className="sticker-text">liked</span>
  </div>
);

const CD3D: FC<{ art?: string | null; spinning: boolean; liked?: boolean; holo?: Holo; freshLike?: boolean; mono?: boolean }> = ({
  art,
  spinning,
  liked,
  holo,
  freshLike,
  mono,
}) => {
  const discImg = useDiscImage(art, mono);
  return (
  <div className="cd3d">
    {/* back tray */}
    <div className="plate back">
      <CaseLines />
      <div className="spindle" />
    </div>

    {/* case edges, so it has real thickness */}
    <div className="edge top" />
    <div className="edge bottom" />
    <div className="edge left" />
    <div className="edge right" />

    {/* the disc: silver rim behind, then the pre-rendered printed face */}
    <div className="disc-body">
      <div className="disc-rim r1" />
      <div className="disc-rim r2" />
      {discImg ? (
        <img className={`disc-img ${spinning ? "spinning" : ""}`} src={discImg} alt="" draggable={false} />
      ) : (
        <div className="disc-img placeholder" />
      )}
      <div className="disc-sheen" />
    </div>

    {/* front lid: clear crystal with glints, and the sticker if you liked it */}
    <div className="plate front">
      <CaseLines strong />
      <div className="lid-glare" />
      <Glint className="g1" />
      <Glint className="g2" />
      <Glint className="g3" />
      {liked && holo && <Sticker holo={holo} fresh={!!freshLike} />}
    </div>
  </div>
  );
};

const CDSlot: FC<{ disc: Disc; d: number; playing: boolean; liked: boolean; freshLike: boolean; mono: boolean }> = ({
  disc,
  d,
  playing,
  liked,
  freshLike,
  mono,
}) => {
  const [mounted, setMounted] = useState(false);
  const albumPal = useAlbumPalette(disc.song.thumbnail, disc.song.color?.value);
  const pal = mono ? MONO_PALETTE : albumPal;
  useEffect(() => {
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setMounted(true)));
    return () => cancelAnimationFrame(id);
  }, []);
  // new CDs fly in from the right
  const style = mounted
    ? placement(d)
    : { transform: "translate3d(80vh, 4vh, 10vh) rotateY(-55deg)", opacity: 0, zIndex: 10 };
  return (
    <div className={`slot ${d === 0 && mounted ? "current" : ""}`} style={style}>
      <CD3D
        art={disc.song.thumbnail}
        spinning={playing}
        liked={liked}
        holo={{ a: pal.holoA, b: pal.holoB, c: pal.holoC }}
        freshLike={freshLike}
        mono={mono}
      />
    </div>
  );
};

/* ================= glass UI pieces ================= */

const Glass: FC<{ className?: string; children?: ReactNode; style?: CSSProperties }> = ({
  className,
  children,
  style,
}) => (
  <div className={`glass ${className ?? ""}`} style={style}>
    {children}
  </div>
);

const SignalBars: FC<{ active: boolean }> = ({ active }) => (
  <div className={`bars ${active ? "active" : ""}`} id="level-bars">
    {Array.from({ length: 9 }).map((_, i) => (
      <i key={i} style={{ animationDelay: `${(i * 137) % 900}ms`, height: `${30 + i * 8}%` }} />
    ))}
  </div>
);

/**
 * React to music: the server sends the PC's output level (0..1) ~25×/s.
 * We auto-gain it, smooth it and write straight to the DOM (no re-renders):
 * the glow behind the CD breathes and the bars become a real level meter.
 */
const useMusicLevel = (enabled: boolean) => {
  useEffect(() => {
    if (!enabled) return;
    const screen = document.querySelector(".screen") as HTMLElement | null;
    const glow = document.querySelector(".pulse") as HTMLElement | null;
    let target = 0;
    let level = 0;
    let peak = 0.08;
    let lastData = 0;
    let raf = 0;
    let lastFrame = 0;
    const history: number[] = Array(9).fill(0);
    let lastShift = 0;
    let lastGlow = -1;
    let wasLive = false;

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (now - lastFrame < 50) return; // 20 fps is plenty for a glow
      lastFrame = now;
      const live = Date.now() - lastData < 2000;
      if (!live) target = 0;
      level += (target - level) * (target > level ? 0.55 : 0.12);
      // only touch the page when something visibly changed
      if (glow && Math.abs(level - lastGlow) > 0.02) {
        lastGlow = level;
        glow.style.opacity = (0.12 + level * 0.88).toFixed(2);
      }
      if (now - lastShift > 90) {
        lastShift = now;
        history.shift();
        history.push(level);
      }
      const bars = document.querySelectorAll<HTMLElement>("#level-bars i");
      bars.forEach((b, i) => {
        const v = Math.max(0.08, Math.min(1, history[i] * (0.75 + ((i * 7) % 5) * 0.08))).toFixed(2);
        if (b.dataset.v !== v) {
          b.dataset.v = v;
          b.style.transform = `scaleY(${v})`;
        }
      });
      if (live !== wasLive) {
        wasLive = live;
        screen?.classList.toggle("audio-live", live);
      }
      if (!live && level < 0.01) {
        cancelAnimationFrame(raf);
        raf = 0;
        bars.forEach((b) => {
          b.style.transform = "";
          delete b.dataset.v;
        });
        if (glow) glow.style.opacity = "";
        lastGlow = -1;
      }
    };

    const onLevel = (v: number) => {
      // follow loud and quiet songs alike: compare to a slowly falling recent peak
      peak = Math.max(v, peak * 0.996, 0.05);
      target = Math.min(1, Math.pow(v / peak, 1.4));
      lastData = Date.now();
      if (!raf) raf = requestAnimationFrame(frame);
    };

    const off = (DeskThing as unknown as { on: (t: string, cb: (d: { payload?: number }) => void) => () => void }).on(
      "audio",
      (d) => {
        if (typeof d?.payload === "number") onLevel(d.payload);
      }
    );
    // the phone preview feeds fake levels through this
    (window as unknown as { __cdcLevel?: (v: number) => void }).__cdcLevel = onLevel;
    return () => {
      if (typeof off === "function") off();
      cancelAnimationFrame(raf);
      screen?.classList.remove("audio-live");
    };
  }, [enabled]);
};

const Checker: FC<{ cols: number; rows: number; className?: string }> = ({ cols, rows, className }) => (
  <div className={`checker ${className ?? ""}`} style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
    {Array.from({ length: cols * rows }).map((_, i) => {
      const r = Math.floor(i / cols);
      const c = i % cols;
      const on = (r + c) % 2 === 0;
      // fade the pattern out toward the edges, like the poster
      const fade = Math.max(0, 1 - Math.abs(c - cols / 2) / (cols / 1.6));
      return <i key={i} style={{ opacity: on ? 0.15 + fade * 0.75 : 0 }} />;
    })}
  </div>
);

/** Thick liquid-glass tubes connecting the panels (drawn in a 960×480 space) */
const PLAYER_TUBES = [
    // from the CD into the track panel
    "M 400 150 H 418 Q 432 150 432 136 V 94 Q 432 80 446 80 H 452",
    // track panel down the right side into the transport
    "M 930 110 H 944 Q 955 110 955 124 V 296 Q 955 310 944 310 H 930",
    // transport down into the signal panel
    "M 556 368 V 392",
    // left edge pipe rising up the screen
    "M 14 480 V 120 Q 14 98 36 98 H 44",
];

const Tubes: FC<{ paths: string[] }> = ({ paths }) => {
  return (
    <svg className="tubes" viewBox="0 0 960 480" preserveAspectRatio="xMidYMid slice">
      {paths.map((d, i) => (
        <g key={i}>
          <path d={d} className="tube-shadow" />
          <path d={d} className="tube-body" />
          <path d={d} className="tube-core" />
          <path d={d} className="tube-hi" />
        </g>
      ))}
    </svg>
  );
};

/** When the screensaver was last woken up (a wake-up tap shouldn't press a button) */
let lastWake = 0;

/** True after `seconds` without any touch; a touch wakes it up */
const useIdle = (seconds: number) => {
  const [idle, setIdle] = useState(false);
  const idleRef = useRef(false);
  idleRef.current = idle;
  useEffect(() => {
    let timer = 0;
    const arm = () => {
      window.clearTimeout(timer);
      if (seconds) timer = window.setTimeout(() => setIdle(true), seconds * 1000);
    };
    if (!seconds) setIdle(false);
    arm();
    const wake = () => {
      if (idleRef.current) lastWake = Date.now();
      setIdle(false);
      arm();
    };
    // the phone preview can start the screensaver straight away
    const force = () => {
      window.clearTimeout(timer);
      setIdle(true);
    };
    window.addEventListener("cdc-saver", force);
    const events = ["pointerdown", "touchstart", "mousemove", "keydown"];
    events.forEach((e) => window.addEventListener(e, wake, { passive: true }));
    return () => {
      window.clearTimeout(timer);
      events.forEach((e) => window.removeEventListener(e, wake));
      window.removeEventListener("cdc-saver", force);
    };
  }, [seconds]);
  return idle;
};

/* ================= app ================= */


const App: FC = () => {
  const song = useStore((s) => s.song);
  const discs = useStore((s) => s.discs);
  const current = useStore((s) => s.current);
  const settings = useStore((s) => s.settings);
  const { playPause, next, previous, toggleShuffle, cycleRepeat, toggleLike } = useStore();

  // look: liquid glass (default), crystal noir or monochrome (chosen in DeskThing's settings)
  const themeSetting = String(settings?.theme?.value ?? "glass");
  const theme = THEMES.includes(themeSetting) ? themeSetting : "glass";
  const mono = theme === "mono";

  const albumPalette = useAlbumPalette(song?.thumbnail, song?.color?.value);
  const palette = mono ? MONO_PALETTE : albumPalette;
  const halftone = useHalftone(song?.thumbnail, mono ? "rgba(255,255,255,0.92)" : palette.accent);
  const h24 = settings?.clock24h?.value ?? false;
  const idle = useIdle(Number(settings?.screensaver?.value ?? 60));
  const now = new Date(useNow(5000));
  const hh = now.getHours();
  const time = `${h24 ? String(hh).padStart(2, "0") : hh % 12 || 12}:${String(now.getMinutes()).padStart(2, "0")}${h24 ? "" : hh >= 12 ? " pm" : " am"}`;

  const playing = !!song?.is_playing;
  const shuffleOn = !!song?.shuffle_state;
  const repeat = song?.repeat_state ?? "off";
  const isLiked = useStore((s) => s.isLiked);
  useStore((s) => s.likedKeys); // re-render when stickers change
  const liked = isLiked(discs[current]);
  const soundsOn = settings?.sounds?.value !== false;
  const reactiveOn = settings?.reactive?.value !== false;
  useEffect(() => setSoundsEnabled(soundsOn), [soundsOn]);
  useMusicLevel(reactiveOn);
  const [artist, albumFromArtist] = splitArtist(song?.artist);
  const album = song?.album || albumFromArtist;
  const discNo = String(Math.max(current + 1, 1)).padStart(2, "0");
  const currentKey = discs[current]?.key ?? "none";

  // the changer whirs whenever a different CD goes in (not on first load)
  const prevKey = useRef<string | null>(null);
  useEffect(() => {
    if (prevKey.current !== null && prevKey.current !== currentKey && currentKey !== "none") playSwap();
    prevKey.current = currentKey;
  }, [currentKey]);

  // the sticker only does its "slap" right after you press like
  const [freshKey, setFreshKey] = useState<string | null>(null);
  const onLike = () => {
    const wasLiked = liked;
    toggleLike();
    if (wasLiked) {
      playPeel();
      setFreshKey(null);
    } else {
      playSlap();
      setFreshKey(currentKey);
      window.setTimeout(() => setFreshKey(null), 1400);
    }
  };

  // tap the CD to open its booklet
  const [booklet, setBooklet] = useState(false);
  const openBooklet = () => {
    if (!song) return;
    setBooklet(true);
    playHinge(true);
  };
  const closeBooklet = () => {
    setBooklet(false);
    playHinge(false);
  };
  useEffect(() => {
    if (idle) setBooklet(false);
  }, [idle]);
  useEffect(() => {
    if (!booklet) return;
    const id = window.setTimeout(() => setBooklet(false), 25000);
    return () => window.clearTimeout(id);
  }, [booklet, currentKey]);

  const vars = (
    mono
      ? { "--ink": "#2c2c2e", "--deep": "#060606", "--dot": "rgba(255,255,255,0.5)", "--accent": "#f2f2f2", "--neon": "#ffffff", "--glow-a": "rgba(255,255,255,0.45)", "--glow-b": "rgba(255,255,255,0.18)" }
      : song?.thumbnail
        ? { "--ink": palette.duoA, "--deep": palette.duoB, "--dot": palette.dot, "--accent": palette.accent, "--neon": palette.neon, "--glow-a": palette.glowA, "--glow-b": palette.glowB }
        : { "--ink": "#2b35b8", "--deep": "#070a24", "--dot": "rgba(170,182,255,0.5)", "--accent": "#a9b6ff", "--neon": "#ffc8ef", "--glow-a": "rgba(255,110,215,0.55)", "--glow-b": "rgba(170,120,255,0.4)" }
  ) as unknown as CSSProperties;

  const visible = discs.map((disc, i) => ({ disc, d: i - current })).filter(({ d }) => d >= -3 && d <= 1);


  return (
    <div
      className={`screen theme-${theme} ${idle ? "idle" : ""}`}
      style={vars}
      onPointerDown={unlockAudio}
      onClickCapture={(e) => {
        // the tap that wakes the screensaver doesn't press a button
        if (Date.now() - lastWake < 700) {
          e.stopPropagation();
          e.preventDefault();
          return;
        }
        const btn = (e.target as HTMLElement).closest("button");
        if (btn && !btn.classList.contains("orb-like")) playClick();
      }}
    >
      {/* ---------- background: black, halftone duotone cover, grain ---------- */}
      <div className="bg">
        <div className="bg-ink" />
        {halftone && <img key={halftone.slice(-40)} className="bg-art" src={halftone} alt="" draggable={false} />}
        <div className="bg-vignette" />
      </div>

      <div className="view player on">
      <Tubes paths={PLAYER_TUBES} />

      {/* ---------- the changer ---------- */}
      <div className="stage" onClick={openBooklet} role="button" aria-label="Open the CD booklet">
        <div className="floor-shadow" />
        <div className="pulse" />
        <div className="scene">
          {visible.length === 0 ? (
            <div className="slot current">
              <CD3D art={null} spinning={false} mono={mono} />
            </div>
          ) : (
            visible.map(({ disc, d }) => (
              <CDSlot
                key={disc.key}
                disc={disc}
                d={d}
                playing={d === 0 && playing}
                liked={isLiked(disc)}
                freshLike={freshKey === disc.key}
                mono={mono}
              />
            ))
          )}
        </div>
      </div>

      {/* ---------- glass panels ---------- */}
      <Glass className="track" key={`t-${currentKey}`}>
        <div className="track-eyebrow mono">
          {song ? (
            <>
              <span className={`state-led ${playing ? "on" : ""}`} />
              {sourceName(song.source) || "music"}
              {!playing && <span className="tag">paused</span>}
            </>
          ) : (
            "waiting for music"
          )}
        </div>
        <h1 className="title">{song?.track_name || "Nothing playing"}</h1>
        <div className="artist mono">{artist ? artist.toLowerCase() : "play a song on your pc"}</div>
        {album && <div className="album mono">_{album.toLowerCase()}</div>}
        <Checker cols={10} rows={3} className="track-checker" />
      </Glass>

      <Glass className="deck">
        <button className="key" onClick={previous} aria-label="Previous">
          <PrevIcon size={44} color="currentColor" />
        </button>
        <button className="key play" onClick={playPause} aria-label={playing ? "Pause" : "Play"}>
          {playing ? <PauseIcon size={58} color="currentColor" /> : <PlayIcon size={58} color="currentColor" />}
        </button>
        <button className="key" onClick={next} aria-label="Next">
          <NextIcon size={44} color="currentColor" />
        </button>
      </Glass>

      <div className="glass signal">
        <span className={`dot-led ${playing ? "on" : ""}`} />
        <span className="mono label">
          {playing ? "spinning" : song ? "paused" : "idle"}
          <br />
          <span className="sub">{reactiveOn ? "music level" : "cd changer"}</span>
        </span>
        <SignalBars active={playing} />
      </div>

      <div className="toggles">
        <button className={`glass orb ${shuffleOn ? "on" : ""}`} onClick={toggleShuffle} aria-label="Shuffle" aria-pressed={shuffleOn}>
          <ShuffleIcon size={32} color="currentColor" />
        </button>
        <button className={`glass orb ${repeat !== "off" ? "on" : ""}`} onClick={cycleRepeat} aria-label={repeat === "track" ? "Repeat one" : "Repeat"} aria-pressed={repeat !== "off"}>
          <RepeatIcon size={32} one={repeat === "track"} color="currentColor" />
        </button>
        <button className={`glass orb orb-like ${liked ? "on" : ""}`} onClick={onLike} aria-label="Like" aria-pressed={liked}>
          <HeartIcon size={30} filled={liked} color="currentColor" />
        </button>
      </div>
      </div>

      <div className="hud-bl">
        <svg className="warn" viewBox="0 0 24 22" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M12 2 L22.5 20 H1.5 Z" strokeLinejoin="round" />
          <path d="M12 8.5 v5.5 M12 16.5 v1.2" strokeLinecap="round" />
        </svg>
        <div className="hud-bl-text">
          <span className="tech">CD CHANGER</span>
          <span className="mono">disc {discNo}</span>
          <span className="mono">{time}</span>
        </div>
      </div>

      {/* ---------- screensaver: the case opens, the engraved CD slides out ---------- */}
      <Saver
        active={idle}
        song={song}
        songKey={currentKey}
        tint={palette.accent}
        mono={mono}
        playing={playing}
        clock={time.replace(/ (am|pm)$/, "")}
        ampm={h24 ? "" : hh >= 12 ? "pm" : "am"}
        discNo={discNo}
      />

      {/* ---------- the CD booklet: tap the case to open, tap anywhere to close ---------- */}
      <div className={`booklet ${booklet ? "open" : ""}`} onClick={closeBooklet} aria-hidden={!booklet}>
        <div className="booklet-scrim" />
        <div className="booklet-cover">
          {song?.thumbnail ? (
            <img src={song.thumbnail} alt="" draggable={false} />
          ) : (
            <div className="booklet-blank" />
          )}
          <div className="lid-glare" />
          <Glint className="g1" />
          <Glint className="g2" />
          {liked && <Sticker holo={{ a: palette.holoA, b: palette.holoB, c: palette.holoC }} fresh={false} />}
        </div>
        <div className="glass booklet-notes">
          <div className="booklet-eyebrow mono">
            disc {discNo}
            {song?.source ? ` / ${sourceName(song.source)}` : ""}
          </div>
          <h2 className="booklet-title">{song?.track_name}</h2>
          {artist && <div className="booklet-artist mono">{artist.toLowerCase()}</div>}
          {album && <div className="booklet-album mono">_{album.toLowerCase()}</div>}
          <div className="booklet-rule" />
          <div className="booklet-meta mono">
            <span>{playing ? "spinning" : "paused"}</span>
            <span>{liked ? "liked" : "not liked yet"}</span>
          </div>
          <div className="booklet-hint mono">tap anywhere to close</div>
        </div>
      </div>

    </div>
  );
};

export default App;
