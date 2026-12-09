/**
 * Music level for "react to music".
 *
 * Windows keeps a peak meter on the speakers (the same one that moves the
 * little green bar in the volume mixer). We read it about 25 times a second
 * from a tiny C# snippet that PowerShell compiles on the fly: no installs,
 * no native modules. Each reading (0..1) is passed to `onLevel`.
 */
import { spawn, ChildProcessWithoutNullStreams } from "child_process";
import { writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";

const SCRIPT = String.raw`
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;

[ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")]
class MMDeviceEnumeratorCom {}

[Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDeviceEnumerator {
  [PreserveSig] int EnumAudioEndpoints(int dataFlow, int mask, out IntPtr devices);
  [PreserveSig] int GetDefaultAudioEndpoint(int dataFlow, int role, out IMMDevice device);
}

[Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDevice {
  [PreserveSig] int Activate(ref Guid iid, int clsCtx, IntPtr activationParams, [MarshalAs(UnmanagedType.IUnknown)] out object iface);
}

[Guid("C02216F6-8C67-4B5B-9D00-D008E73E0064"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioMeterInformation {
  [PreserveSig] int GetPeakValue(out float peak);
}

public static class CdcMeter {
  static IAudioMeterInformation meter;
  public static void Reset() { meter = null; }
  public static float Peak() {
    if (meter == null) {
      var en = (IMMDeviceEnumerator)(new MMDeviceEnumeratorCom());
      IMMDevice dev;
      Marshal.ThrowExceptionForHR(en.GetDefaultAudioEndpoint(0, 1, out dev));
      Guid iid = typeof(IAudioMeterInformation).GUID;
      object o;
      Marshal.ThrowExceptionForHR(dev.Activate(ref iid, 23, IntPtr.Zero, out o));
      meter = (IAudioMeterInformation)o;
    }
    float p;
    Marshal.ThrowExceptionForHR(meter.GetPeakValue(out p));
    return p;
  }
}
"@
$inv = [Globalization.CultureInfo]::InvariantCulture
$n = 0
while ($true) {
  try {
    [Console]::Out.WriteLine([CdcMeter]::Peak().ToString('0.000', $inv))
  } catch {
    [CdcMeter]::Reset()
    [Console]::Out.WriteLine('0')
  }
  [Console]::Out.Flush()
  # pick up a new default speaker (headphones plugged in, etc.) every ~10 s
  $n++; if ($n % 250 -eq 0) { [CdcMeter]::Reset() }
  Start-Sleep -Milliseconds 40
}
`;

let child: ChildProcessWithoutNullStreams | null = null;
let wanted = false;
let restartTimer: ReturnType<typeof setTimeout> | null = null;
let failures = 0;

export const startMeter = (onLevel: (level: number) => void, log: (msg: string) => void) => {
  if (process.platform !== "win32") {
    log("React to music needs Windows; skipping the level meter.");
    return;
  }
  wanted = true;
  if (child) return;

  const file = join(tmpdir(), "cdchanger-meter.ps1");
  try {
    writeFileSync(file, SCRIPT, "utf8");
  } catch (e) {
    log(`Could not write the meter script: ${String(e)}`);
    return;
  }

  child = spawn("powershell.exe", ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", file], {
    windowsHide: true,
  });

  let buf = "";
  child.stdout.on("data", (chunk: Buffer) => {
    failures = 0;
    buf += chunk.toString();
    const lines = buf.split(/\r?\n/);
    buf = lines.pop() ?? "";
    const last = lines.filter(Boolean).pop();
    if (last) {
      const v = parseFloat(last);
      if (Number.isFinite(v)) onLevel(Math.min(Math.max(v, 0), 1));
    }
  });
  child.stderr.on("data", (d: Buffer) => log(`meter: ${d.toString().trim().slice(0, 300)}`));
  child.on("exit", () => {
    child = null;
    if (!wanted) return;
    // came down unexpectedly: try again, waiting longer each time
    failures++;
    const wait = Math.min(2000 * failures, 30000);
    restartTimer = setTimeout(() => startMeter(onLevel, log), wait);
  });
};

export const stopMeter = () => {
  wanted = false;
  if (restartTimer) clearTimeout(restartTimer);
  restartTimer = null;
  if (child) {
    child.kill();
    child = null;
  }
};
