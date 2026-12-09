import { DeskThing } from "@deskthing/server";
import { DESKTHING_EVENTS, SETTING_TYPES } from "@deskthing/types";
import { WatchSettings } from "../shared/settings";
import { startMeter, stopMeter } from "./meter";

/* eslint-disable @typescript-eslint/no-explicit-any */
const DT = DeskThing as any;

/** Music level, sent to the Echo about 25 times a second (0..1) */
let lastSent = -1;
let quietSince = 0;
const sendLevel = (level: number) => {
  const now = Date.now();
  // when it's silent, only say so once a second instead of 25 times
  if (level < 0.002) {
    if (lastSent === 0 && now - quietSince < 1000) return;
    quietSince = now;
    lastSent = 0;
    DT.send({ type: "audio", request: "level", payload: 0 });
    return;
  }
  lastSent = level;
  DT.send({ type: "audio", request: "level", payload: Math.round(level * 1000) / 1000 });
};

const applySettings = (settings: any) => {
  // react to music: run the Windows level meter only while it's switched on
  const reactive = settings?.reactive?.value !== false;
  if (reactive) startMeter(sendLevel, (m) => console.log(m));
  else stopMeter();
};

const start = async () => {
  const settings: WatchSettings = {
    theme: {
      id: "theme",
      label: "Theme",
      description: "How the CD changer looks",
      type: SETTING_TYPES.SELECT,
      options: [
        { value: "glass", label: "Liquid glass" },
        { value: "crystal", label: "Crystal noir" },
        { value: "mono", label: "Monochrome" },
      ],
      value: "glass",
    },
    screensaver: {
      id: "screensaver",
      label: "Screensaver",
      description: "Hide the panels and float the CD after this long without touching the screen",
      type: SETTING_TYPES.SELECT,
      options: [
        { value: "30", label: "After 30 seconds" },
        { value: "60", label: "After 1 minute" },
        { value: "120", label: "After 2 minutes" },
        { value: "300", label: "After 5 minutes" },
        { value: "0", label: "Off" },
      ],
      value: "60",
    },
    clock24h: {
      id: "clock24h",
      label: "24-hour clock",
      description: "Show the time as 21:30 instead of 9:30",
      type: SETTING_TYPES.BOOLEAN,
      value: false,
    },
    sounds: {
      id: "sounds",
      label: "Sounds",
      description: "Soft clicks on the buttons, a whir when the changer swaps CDs and a slap for the like sticker",
      type: SETTING_TYPES.BOOLEAN,
      value: true,
    },
    reactive: {
      id: "reactive",
      label: "React to music",
      description: "The CD glows and the level bars move with the music playing on this PC (Windows)",
      type: SETTING_TYPES.BOOLEAN,
      value: true,
    },
  };

  DeskThing.initSettings(settings);

  DT.on(DESKTHING_EVENTS.SETTINGS, (data: any) => applySettings(data?.payload ?? data));
  const current = await DeskThing.getSettings();
  applySettings(current);
};

const stop = async () => {
  stopMeter();
};

DeskThing.on(DESKTHING_EVENTS.START, start);
DeskThing.on(DESKTHING_EVENTS.STOP, stop);
