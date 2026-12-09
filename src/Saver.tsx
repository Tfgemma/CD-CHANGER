import { FC, useEffect, useRef, useState } from "react";
import type { SongData11 } from "@deskthing/types";
import { useEngravedDisc } from "./prerender";
import { playHinge, playSwap } from "./sounds";

/**
 * Full-screen screensaver.
 *   closed → the case sits closed with the engraved CD inside
 *   open   → the lid swings open a little and stays ajar
 *   art    → the full album photo drops into the case
 *   out    → the CD slides out to the right and spins
 * When the song changes it plays backwards (CD in, photo out) and runs again.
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
    later(2100, () => setPhase("art"));
    later(3300, () => {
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
    later(2500, () => {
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

  return (
    <div className={`ss ${active ? "on" : ""} ph-${phase} ${playing ? "playing" : ""}`} aria-hidden={!active}>
      <div className="ss-scene">
        {/* same 3D crystal case as the changer, tilted the same way */}
        <div className="ss-cd3d">
          {/* back tray, with the album photo dropping in as the insert */}
          <div className="plate back">
            <CaseLines />
          </div>
          <div className="ss-insert">
            {s?.thumbnail && <img key={shown.key} className="ss-art" src={s.thumbnail} alt="" draggable={false} />}
          </div>

          {/* case edges, so it has real thickness */}
          <div className="edge top" />
          <div className="edge bottom" />
          <div className="edge left" />
          <div className="edge right" />

          {/* the laser-engraved CD, with the silver rim for thickness; slides out to the right */}
          <div className="ss-disc3d">
            <div className="disc-rim r1" />
            <div className="disc-rim r2" />
            {disc ? <img className="ss-face" src={disc} alt="" draggable={false} /> : <div className="ss-face blank" />}
            <div className="ss-holo" />
            <div className="ss-spec" />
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
