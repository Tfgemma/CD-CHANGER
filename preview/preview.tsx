import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";
import "@fontsource/space-mono/400.css";
import "@fontsource/space-mono/400-italic.css";
import "@fontsource/space-mono/700.css";
import "@fontsource/orbitron/700.css";
import "../src/index.css";
import { createRoot } from "react-dom/client";
import App from "../src/App";
import { useStore } from "../src/store";

// Original placeholder covers (generated shapes, not real album art)
const cover = (stops: string[], kind: number) => {
  const c = document.createElement("canvas"); c.width = c.height = 500;
  const g = c.getContext("2d")!;
  const grd = g.createLinearGradient(0, 0, 500, 500);
  stops.forEach((s, i) => grd.addColorStop(i / (stops.length - 1), s));
  g.fillStyle = grd; g.fillRect(0, 0, 500, 500);
  g.strokeStyle = "rgba(255,255,255,0.5)"; g.fillStyle = "rgba(255,255,255,0.25)"; g.lineWidth = 8;
  if (kind === 0) for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(250, 250, 40 + i * 35, 0, 7); g.stroke(); }
  if (kind === 1) for (let i = 0; i < 9; i++) { g.fillRect(0, i * 60, 500, 22); }
  if (kind === 2) { g.beginPath(); g.moveTo(250, 60); g.lineTo(440, 420); g.lineTo(60, 420); g.closePath(); g.fill(); }
  if (kind === 3) for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) { g.beginPath(); g.arc(50 + i * 100, 50 + j * 100, 30, 0, 7); g.fill(); }
  if (kind === 4) {
    g.fillStyle = "#050505"; g.fillRect(0, 0, 500, 500);
    for (let i = 0; i < 60; i++) {
      const a = i * 0.55, r = 20 + i * 3.6;
      const gr = g.createRadialGradient(250 + Math.cos(a) * r * 0.3, 250 + Math.sin(a) * r * 0.3, 2, 250, 250, r + 40);
      gr.addColorStop(0, `rgba(${200 + (i % 3) * 18},${10 + (i % 5) * 6},${20 + (i % 4) * 8},0.10)`);
      gr.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = gr; g.beginPath(); g.ellipse(250, 250, r + 40, (r + 40) * 0.82, a, 0, 7); g.fill();
    }
  }
  return c.toDataURL("image/png");
};
const songs = [
  { name: "Velvet Static", artist: "Sample Artist — Placeholder EP", c: cover(["#000", "#000"], 4) },
  { name: "Glass Ocean", artist: "Demo Band", c: cover(["#9ff0ff", "#1a8fc9", "#08205a"], 1) },
  { name: "Lime Signal", artist: "Test Group", c: cover(["#e9ff7a", "#38c172", "#0b3d2e"], 2) },
  { name: "Ultraviolet Dreamscape Transmission (Extended Mix)", artist: "Placeholder Collective", c: cover(["#ffb3f2", "#8a3ffc", "#1b0b46"], 3) },
];
const mk = (i: number, playing = true) => ({
  version: 2, track_name: songs[i].name, artist: songs[i].artist, album: null, playlist: null, playlist_id: null,
  shuffle_state: i % 2 === 0, repeat_state: "off", is_playing: q.get("paused") ? false : playing, source: "local", abilities: [],
  track_duration: null, track_progress: 0, volume: 50, thumbnail: songs[i].c, device: null, device_id: null,
  id: "s" + i, liked: i === 1,
} as any);

const q = new URLSearchParams(location.search);
const n = Number(q.get("n") ?? 3); // how many discs already played
const empty = q.get("empty") === "1";
const discs = empty ? [] : Array.from({ length: n }).map((_, i) => ({ key: "s" + i, song: mk(i) }));
useStore.setState({
  initialized: true, init: async () => {},
  settings: { clock24h: { value: false }, screensaver: { value: q.get("ss") || "0" }, theme: { value: q.get("theme") || "glass" } } as any,
  discs, current: discs.length - 1, song: discs[discs.length - 1]?.song,
});
// ---- interactive preview: the buttons work locally (no DeskThing here) ----
const setSong = (song: any) => {
  const st = useStore.getState();
  const discs = st.discs.slice();
  if (discs[st.current]) discs[st.current] = { ...discs[st.current], song };
  useStore.setState({ song, discs });
};
let extra = songs.length;
const addSong = (name: string, artist: string, c: string) => {
  const st = useStore.getState();
  const s = { ...mk(0), track_name: name, artist, thumbnail: c, id: "u" + extra++, liked: false, is_playing: true };
  const next = [...st.discs.slice(0, st.current + 1), { key: s.id, song: s }];
  useStore.setState({ discs: next, current: next.length - 1, song: s });
};
useStore.setState({
  playPause: () => { const s = useStore.getState().song; if (s) setSong({ ...s, is_playing: !s.is_playing }); },
  toggleShuffle: () => { const s = useStore.getState().song; if (s) setSong({ ...s, shuffle_state: !s.shuffle_state }); },
  cycleRepeat: () => { const s = useStore.getState().song; if (s) setSong({ ...s, repeat_state: s.repeat_state === "off" ? "all" : "off" }); },
  toggleLike: () => { const s = useStore.getState().song; if (s) setSong({ ...s, liked: !s.liked }); },
  previous: () => {
    const st = useStore.getState();
    if (st.current > 0) useStore.setState({ current: st.current - 1, song: { ...st.discs[st.current - 1].song, is_playing: true } });
  },
  next: () => {
    const st = useStore.getState();
    if (st.current < st.discs.length - 1) {
      useStore.setState({ current: st.current + 1, song: { ...st.discs[st.current + 1].song, is_playing: true } });
      return;
    }
    // loop through the sample CDs
    const i = st.discs.length % songs.length;
    const base = mk(i);
    const s = { ...base, id: base.id + "-" + st.discs.length };
    const next = [...st.discs, { key: s.id, song: s }].slice(-12);
    useStore.setState({ discs: next, current: next.length - 1, song: s });
  },
} as any);
window.addEventListener("message", (e) => {
  const d = e.data;
  if (d && d.type === "add-song" && typeof d.cover === "string") addSong(String(d.name || "Untitled"), String(d.artist || ""), d.cover);
  if (d && d.type === "next") useStore.getState().next();
  if (d && d.type === "saver") window.dispatchEvent(new Event("cdc-saver"));
  if (d && d.type === "theme" && typeof d.theme === "string") {
    const st = useStore.getState();
    useStore.setState({ settings: { ...(st.settings as any), theme: { value: d.theme } } as any });
  }
});

// fake music for "react to music": a 120 bpm kick with a little wobble, only while playing
{
  let t = 0;
  setInterval(() => {
    t += 0.04;
    const st = useStore.getState();
    if (!st.song?.is_playing) return;
    const beat = (t * 2) % 1; // 120 bpm
    const kick = Math.exp(-beat * 7);
    const off = Math.exp(-(((t * 2 + 0.5) % 1) * 9)) * 0.35;
    const v = Math.min(1, 0.18 + kick * 0.7 + off + Math.random() * 0.12) * 0.6;
    (window as any).__cdcLevel?.(v);
  }, 40);
}

(window as any).nextSong = () => {
  const st = useStore.getState();
  const i = st.discs.length;
  const s = mk(i);
  const next = [...st.discs, { key: s.id, song: s }];
  useStore.setState({ discs: next, current: next.length - 1, song: s });
};
createRoot(document.getElementById("root")!).render(<App />);
