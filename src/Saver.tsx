import { FC, useEffect, useRef, useState } from "react";
import type { SongData11 } from "@deskthing/types";
import { useCutoutArt, useEngravedDisc } from "./prerender";
import { playHinge, playSwap } from "./sounds";

/**
 * Full-screen screensaver.
 *   closed → the crystal case sits closed: the album art is pressed between the
 *            clear lid and the case's CD mold, with the engraved CD under it
 *   open   → the lid swings open a little and stays ajar
 *   out    → the CD slides out to the right and spins, leaving the art in the mold
 * When the song changes the CD slides back in, the new art fades in, and it
 * slides out again.
 */
type Phase = "closed" | "open" | "art" | "out" | "back";

const Glint: FC<{ className: string }> = ({ className }) => (
  <svg className={`ss-glint ${className}`} viewBox="-10 -10 20 20" aria-hidden>
    <path d="M0-10C.5-2 2-.5 10 0 2 .5.5 2 0 10-.5 2-2 .5-10 0-2-.5-.5-2 0-10Z" />
  </svg>
);

/** The same thin lines as the changer's case (rails, corners, hub marks) */
const CaseLines: FC<{ strong?: boolean }> = ({ strong }) => (
  <svg className={`case-lines ${strong ? "strong" : ""}`} viewBox="0 0 100 100" preserveAspectRatio="none">
    <rect x="1.2" y="1.2" width="97.6" height="97.6" rx="3" />
    <rect x="3" y="3" width="94" height="94" rx="2.2" className="thin" />
    <path d="M1.2 27 h4 v16 h-4 M1.2 57 h4 v16 h-4" />
    <path d="M13 16 v-5 h5 M89 16 v-5 h-5 M13 84 v5 h5 M89 84 v5 h-5" />
  </svg>
);

/** The clear plastic CD seat molded into the tray: the round recess, its ridges
 *  and the hub rosette that holds the disc */
const CdMold: FC = () => (
  <svg className="ss-mold" viewBox="0 0 100 100" aria-hidden>
    <defs>
      <radialGradient id="mold-floor" cx="50%" cy="50%" r="50%">
        <stop offset="0" stopColor="#fff" stopOpacity="0.05" />
        <stop offset="0.85" stopColor="#fff" stopOpacity="0.03" />
        <stop offset="0.97" stopColor="#fff" stopOpacity="0.16" />
        <stop offset="1" stopColor="#fff" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="mold-lip" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#fff" stopOpacity="0.95" />
        <stop offset="0.45" stopColor="#fff" stopOpacity="0.25" />
        <stop offset="0.55" stopColor="#fff" stopOpacity="0.2" />
        <stop offset="1" stopColor="#fff" stopOpacity="0.8" />
      </linearGradient>
    </defs>
    {/* the round recess with its glossy lip */}
    <circle cx="50" cy="50" r="46" fill="url(#mold-floor)" />
    <circle cx="50" cy="50" r="46" className="m-lip" stroke="url(#mold-lip)" />
    <circle cx="50.5" cy="50.6" r="45" className="m-thin" />
    {/* the raised hub and its ridges */}
    <circle cx="50" cy="50" r="20" className="m-thin" />
    <circle cx="50" cy="50" r="15" className="m-ridge" stroke="url(#mold-lip)" />
    <circle cx="50.4" cy="50.5" r="13.6" className="m-thin" />
    <circle cx="50" cy="50" r="7.4" className="m-hub" stroke="url(#mold-lip)" />
    {[0, 90, 180, 270].map((a) => (
      <circle
        key={a}
        cx={50 + 10.6 * Math.cos(((a + 45) * Math.PI) / 180)}
        cy={50 + 10.6 * Math.sin(((a + 45) * Math.PI) / 180)}
        r="1.5"
        className="m-hole"
      />
    ))}
    {Array.from({ length: 12 }, (_, i) => {
      const a = (i * 30 * Math.PI) / 180;
      return <line key={i} x1={50 + 7.6 * Math.cos(a)} y1={50 + 7.6 * Math.sin(a)} x2={50 + 9.2 * Math.cos(a)} y2={50 + 9.2 * Math.sin(a)} className="m-tooth" />;
    })}
  </svg>
);

const splitArtist = (raw?: string | null) => (raw ? raw.split(/\s+[—–]\s+/)[0].trim() : "");

export const Saver: FC<{
  active: boolean;
  song: SongData11 | undefined;
  songKey?: string;
  tint: string;
  mono: boolean;
  playing: boolean;
  clock: string;
  ampm: string;
  discNo: string;
}> = ({ active, song, tint, mono, playing, clock, ampm, discNo }) => {
  // A song only counts as "changed" when its title or artist changes, and only
  // once that has held for 1.5 s: music apps often send a song's details in
  // several bursts (title first, then artist, album, id), which used to replay
  // the animation over and over.
  const rawKey = `${(song?.track_name || "").trim().toLowerCase()}|${splitArtist(song?.artist).toLowerCase()}`;
  const [songKey, setSongKey] = useState(rawKey);
  useEffect(() => {
    if (rawKey === songKey) return;
    if (!active) {
      setSongKey(rawKey);
      return;
    }
    const t = window.setTimeout(() => setSongKey(rawKey), 1500);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rawKey, active]);

  const [phase, setPhase] = useState<Phase>("closed");
  // what the saver is showing (it only switches songs between animations)
  const [shown, setShown] = useState<{ key: string; song: SongData11 | undefined; tint: string }>({
    key: songKey,
    song,
    tint,
  });
  const timers = useRef<number[]>([]);
  const later = (ms: number, fn: () => void) => timers.current.push(window.setTimeout(fn, ms));
  const clear = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  };

  // entering / leaving the screensaver
  useEffect(() => {
    clear();
    if (!active) {
      setPhase("closed");
      setShown({ key: songKey, song, tint });
      return;
    }
    setShown({ key: songKey, song, tint });
    setPhase("closed");
    later(900, () => {
      setPhase("open");
      playHinge(true);
    });
    later(2300, () => {
      setPhase("out");
      playSwap();
    });
    return clear;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  // song changed while the screensaver is up: CD back in, new photo, CD out
  useEffect(() => {
    if (!active || songKey === shown.key) {
      if (!active) setShown({ key: songKey, song, tint });
      return;
    }
    clear();
    setPhase("back");
    later(1200, () => {
      setShown({ key: songKey, song, tint });
      setPhase("art");
    });
    later(2300, () => {
      setPhase("out");
      playSwap();
    });
    return clear;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [songKey, active]);

  // keep the shown song's details fresh (play state, cover arriving late)
  useEffect(() => {
    if (songKey === shown.key && (song !== shown.song || tint !== shown.tint)) setShown({ key: songKey, song, tint });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [song, tint]);

  const s = shown.song;
  const title = s?.track_name || "Nothing playing";
  const artist = splitArtist(s?.artist);
  // the engraved CD is heavy to draw, so only draw it while the screensaver is up
  // (never during the changer's own animations)
  const disc = useEngravedDisc(
    active ? s?.thumbnail : undefined,
    shown.tint,
    [title, artist].filter(Boolean).join("  ✦  ") || "cd changer",
    `cd changer  ✦  laser etched  ✦  disc ${discNo}`,
    mono,
    active
  );
  const cutout = useCutoutArt(active ? s?.thumbnail : undefined, mono, active);

  return (
    <div className={`ss ${active ? "on" : ""} ph-${phase} ${playing ? "playing" : ""}`} aria-hidden={!active}>
      <div className="ss-scene">
        {/* same 3D crystal case as the changer, tilted the same way */}
        <div className="ss-cd3d">
          {/* clear back tray with the molded CD seat */}
          <div className="plate back">
            <CaseLines />
          </div>
          <CdMold />

          {/* case edges, so it has real thickness */}
          <div className="edge top" />
          <div className="edge bottom" />
          <div className="edge left" />
          <div className="edge right" />

          {/* the laser-engraved CD, sitting in the mold; slides out to the right */}
          <div className="ss-disc3d">
            <div className="disc-rim r1" />
            <div className="disc-rim r2" />
            {disc ? <img className="ss-face" src={disc} alt="" draggable={false} /> : <div className="ss-face blank" />}
            <div className="ss-holo" />
            <div className="ss-spec" />
          </div>

          {/* the album art, pressed between the lid and the mold */}
          <div className="ss-press" key={cutout?.length ?? 0}>
            {cutout && (
              <>
                {/* its shadow falls on the mold at the back of the case */}
                <img className="ss-cut shadow" src={cutout} alt="" draggable={false} />
                {/* stacked copies give it real thickness, like pressed flowers */}
                {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
                  <img key={i} className={`ss-cut layer l${i}`} src={cutout} alt="" draggable={false} />
                ))}
                <img className="ss-cut top" src={cutout} alt="" draggable={false} />
                <div className="ss-cut-sheen" style={{ WebkitMaskImage: `url(${cutout})`, maskImage: `url(${cutout})` }} />
              </>
            )}
          </div>

          {/* front lid, hinged on the left: opens a little and stays ajar */}
          <div className="plate front ss-lid3d">
            <CaseLines strong />
            <div className="lid-glare" />
            <Glint className="g1" />
            <Glint className="g2" />
          </div>
        </div>
      </div>

      <div className="ss-caption">
        <div className="ss-clock">
          {clock}
          {ampm && <small>{ampm}</small>}
        </div>
        <div className="ss-song">
          <b>{title}</b>
          {artist && <span>{artist}</span>}
        </div>
      </div>
    </div>
  );
};
