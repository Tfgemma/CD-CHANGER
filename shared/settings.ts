import { SETTING_TYPES } from "@deskthing/types";

export type WatchSettings = {
  clock24h: {
    id: "clock24h";
    label: string;
    description: string;
    type: SETTING_TYPES.BOOLEAN;
    value: boolean;
  };
  screensaver: {
    id: "screensaver";
    label: string;
    description: string;
    type: SETTING_TYPES.SELECT;
    value: string;
    options: { value: string; label: string }[];
  };
  sounds: {
    id: "sounds";
    label: string;
    description: string;
    type: SETTING_TYPES.BOOLEAN;
    value: boolean;
  };
  reactive: {
    id: "reactive";
    label: string;
    description: string;
    type: SETTING_TYPES.BOOLEAN;
    value: boolean;
  };
  theme: {
    id: "theme";
    label: string;
    description: string;
    type: SETTING_TYPES.SELECT;
    value: string;
    options: { value: string; label: string }[];
  };
};
