/* eslint-disable @typescript-eslint/no-explicit-any */
import { DeskThing } from "@deskthing/client";
import {
  AUDIO_REQUESTS,
  DEVICE_CLIENT,
  SongData11,
  SongEvent,
} from "@deskthing/types";
import { create } from "zustand";
import type { WatchSettings } from "@shared/settings";

export type Disc = { key: string; song: SongData11 };

/** Main artist only ("Artist — Album" → "Artist"), trimmed and lowercased */
const artistOf = (s: SongData11) => (s.artist ?? "").split(/\s+[—–]\s+/)[0].trim().toLowerCase();
const titleOf = (s: SongData11) => (s.track_name ?? "").trim().toLowerCase();

/** A CD's identity: its title and main artist (ids and albums often arrive late or change) */
const keyOf = (s: SongData11) => `${titleOf(s)}|${artistOf(s)}`;


type Store = {
  song: SongData11 | undefined;
  /** Every CD that has played, oldest first */
  discs: Disc[];
  /** Index of the CD currently in the player */
  current: number;
  settings: WatchSettings | undefined;
  progress: number; // ms, interpolated locally between updates
  progressStamp: number; // Date.now() when progress was last synced
  initialized: boolean;
  /** Discs you liked here (kept on the Echo, so the sticker stays even if the music app can't like) */
  likedKeys: Record<string, true>;
  isLiked: (disc?: Disc) => boolean;
  init: () => Promise<void>;
  playPause: () => void;
  next: () => void;
  previous: () => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  toggleLike: () => void;
};

const LIKED_KEY = "cdc-liked";
function loadLiked(): Record<string, true> {
  try {
    return JSON.parse(localStorage.getItem(LIKED_KEY) || "{}") || {};
  } catch {
    return {};
  }
}
function saveLiked(v: Record<string, true>) {
  try {
    // keep the most recent 500 so it never grows forever
    const keys = Object.keys(v).slice(-500);
    localStorage.setItem(LIKED_KEY, JSON.stringify(Object.fromEntries(keys.map((k) => [k, true]))));
  } catch {
    /* storage can be unavailable; the sticker just won't survive a reload */
  }
}

const action = (id: string, value?: string) =>
  DeskThing.triggerAction({ id, source: "server", ...(value ? { value } : {}) });

export const useStore = create<Store>((set, get) => ({
  song: undefined,
  discs: [],
  current: -1,
  settings: undefined,
  progress: 0,
  progressStamp: Date.now(),
  initialized: false,
  likedKeys: loadLiked(),
  isLiked: (disc) => !!disc && (!!get().likedKeys[keyOf(disc.song)] || !!disc.song.liked),


  init: async () => {
    if (get().initialized) return;
    set({ initialized: true });

    // Plain DeskThing behaviour: every music update is shown as it arrives.
    // A new title/artist puts in a new CD; anything else updates the CD playing.
    const applySong = (incoming: SongData11) => {
      if (!incoming.track_name) return;
      const { discs, current } = get();
      const here = discs[current];
      const key = keyOf(incoming);
      const base = { song: incoming, progress: incoming.track_progress ?? 0, progressStamp: Date.now() };

      if (here && keyOf(here.song) === key) {
        const next = discs.slice();
        next[current] = { key: here.key, song: incoming };
        set({ ...base, discs: next });
        return;
      }
      // went back to the previous CD (e.g. pressed previous)
      if (current > 0 && keyOf(discs[current - 1].song) === key) {
        const next = discs.slice();
        next[current - 1] = { key: discs[current - 1].key, song: incoming };
        set({ ...base, discs: next, current: current - 1 });
        return;
      }
      const MAX = 12;
      let next = [...discs.slice(0, current + 1), { key: `${key}#${Date.now()}`, song: incoming }];
      if (next.length > MAX) next = next.slice(next.length - MAX);
      set({ ...base, discs: next, current: next.length - 1 });
    };

    DeskThing.on(DEVICE_CLIENT.MUSIC, (data) => {
      if (data.payload) applySong(data.payload as SongData11);
    });
    DeskThing.on(DEVICE_CLIENT.SETTINGS, (data) => {
      if (data.payload) set({ settings: data.payload as unknown as WatchSettings });
    });

    const [song, settings] = await Promise.all([
      DeskThing.getMusic(),
      DeskThing.getSettings(),
    ]);
    if (song) applySong(song as SongData11);
    if (settings) set({ settings: settings as unknown as WatchSettings });
  },

  playPause: () => {
    action("play");
    const song = get().song;
    if (song) {
      // optimistic update so the button flips instantly
      const updated = { ...song, is_playing: !song.is_playing };
      const { discs, current } = get();
      const nextDiscs = discs.slice();
      if (nextDiscs[current]) nextDiscs[current] = { ...nextDiscs[current], song: updated };
      set({
        song: updated,
        discs: nextDiscs,
        progress: currentProgress(get()),
        progressStamp: Date.now(),
      });
    }
  },
  next: () => action("skip"),
  previous: () => action("rewind"),

  toggleShuffle: () => {
    action("shuffle");
    const song = get().song;
    if (song) set({ song: { ...song, shuffle_state: !song.shuffle_state } });
  },

  cycleRepeat: () => {
    const song = get().song;
    const nextState = song?.repeat_state === "off" || !song ? "all" : "off";
    action("repeat", nextState);
    if (song) set({ song: { ...song, repeat_state: nextState } });
  },

  toggleLike: () => {
    const { song, discs, current, likedKeys } = get();
    const disc = discs[current];
    if (!song || !disc) return;
    const nowLiked = !get().isLiked(disc);
    DeskThing.send({
      app: "music",
      type: SongEvent.SET,
      request: AUDIO_REQUESTS.LIKE,
      payload: song.id || "",
    } as never);
    const nextLiked = { ...likedKeys };
    if (nowLiked) nextLiked[keyOf(disc.song)] = true;
    else delete nextLiked[keyOf(disc.song)];
    saveLiked(nextLiked);
    const updated = { ...song, liked: nowLiked };
    const nextDiscs = discs.slice();
    nextDiscs[current] = { ...disc, song: updated };
    set({ song: updated, discs: nextDiscs, likedKeys: nextLiked });
  },

}));

/** Progress in ms, advanced locally while the song plays */
export const currentProgress = (s: Pick<Store, "song" | "progress" | "progressStamp">) => {
  if (!s.song) return 0;
  const duration = s.song.track_duration ?? 0;
  const p = s.song.is_playing ? s.progress + (Date.now() - s.progressStamp) : s.progress;
  return duration > 0 ? Math.min(Math.max(p, 0), duration) : Math.max(p, 0);
};
