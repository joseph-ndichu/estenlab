// ---------------------------------------------------------------------------
// lab/readout.ts - read what any web page can learn about this browser.
//
// Everything here uses ordinary browser features that need NO permission:
// exactly what an advert or tracking script on any website can read. The
// values are shown to the visitor and go nowhere else (nothing is sent to
// our server or kept in storage).
//
// To add a detail: push one more Signal in collectSignals().
// ---------------------------------------------------------------------------

import type { LabConnection } from "../../../shared/lab";

export type SignalGroup = "place" | "device" | "settings";

export type Signal = {
  id: string;
  group: SignalGroup;
  label: string;
  value: string | null; // null: the browser kept this to itself
  why: string; // what a tracker or attacker does with it
  stable: boolean; // rarely changes, so it is part of the fingerprint
};

export const groupNames: Record<SignalGroup, string> = {
  place: "Where you are",
  device: "The device in your hands",
  settings: "How you have set it up",
};

// ---- Small helpers ------------------------------------------------------------

// "Chrome 142 on Windows" from the browser's own description of itself.
export function describeAgent(ua: string): { browser: string; os: string } {
  const major = (pattern: RegExp) => pattern.exec(ua)?.[1];
  let browser = "An unrecognised browser";
  const edge = major(/Edg(?:e|A|iOS)?\/(\d+)/);
  const opera = major(/OPR\/(\d+)/);
  const samsung = major(/SamsungBrowser\/(\d+)/);
  const firefox = major(/(?:Firefox|FxiOS)\/(\d+)/);
  const chrome = major(/(?:Chrome|CriOS)\/(\d+)/);
  const safari = major(/Version\/(\d+)[\d.]* .*Safari/);
  if (edge) browser = `Microsoft Edge ${edge}`;
  else if (opera) browser = `Opera ${opera}`;
  else if (samsung) browser = `Samsung Internet ${samsung}`;
  else if (firefox) browser = `Firefox ${firefox}`;
  else if (chrome) browser = `Chrome ${chrome}`;
  else if (safari) browser = `Safari ${safari}`;

  let os = "An unrecognised system";
  const android = major(/Android (\d+)/);
  const ios = /(?:iPhone|iPad|iPod).*? OS (\d+)[_.](\d+)/.exec(ua);
  if (android) os = `Android ${android}`;
  else if (ios) os = `${/iPad/.test(ua) ? "iPadOS" : "iOS"} ${ios[1]}.${ios[2]}`;
  else if (/Windows NT 10/.test(ua)) os = "Windows 10 or 11";
  else if (/Windows/.test(ua)) os = "Windows (an old version)";
  else if (/CrOS/.test(ua)) os = "ChromeOS";
  else if (/Mac OS X/.test(ua)) os = "macOS";
  else if (/Linux/.test(ua)) os = "Linux";
  return { browser, os };
}

// "Nairobi time (UTC+3)" from "Africa/Nairobi" and the clock's offset.
export function describeTimeZone(zone: string, offsetMinutes: number): string {
  const city = zone.split("/").pop()?.replace(/_/g, " ") || zone;
  const sign = offsetMinutes < 0 ? "-" : "+";
  const hours = Math.floor(Math.abs(offsetMinutes) / 60);
  const minutes = Math.abs(offsetMinutes) % 60;
  return `${city} time (UTC${sign}${hours}${minutes ? `:${String(minutes).padStart(2, "0")}` : ""})`;
}

// A short code for any text. SHA-256 where the browser offers it (https and
// localhost), otherwise a simple hash: this is a label, not a secret.
export async function shortHash(text: string): Promise<string> {
  try {
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return [...new Uint8Array(digest)].slice(0, 6).map((byte) => byte.toString(16).padStart(2, "0")).join("");
  } catch {
    let first = 0x811c9dc5;
    let second = 0x01000193;
    for (let index = 0; index < text.length; index++) {
      first = Math.imul(first ^ text.charCodeAt(index), 0x01000193) >>> 0;
      second = Math.imul(second + text.charCodeAt(index), 0x85ebca6b) >>> 0;
    }
    return (first.toString(16).padStart(8, "0") + second.toString(16).padStart(8, "0")).slice(0, 12);
  }
}

// A promise that gives up quietly: one slow browser feature must not hold
// up the whole read-out.
function within<T>(promise: Promise<T> | undefined, ms = 1200): Promise<T | null> {
  if (!promise) return Promise.resolve(null);
  return Promise.race([promise.catch(() => null), new Promise<null>((resolve) => setTimeout(() => resolve(null), ms))]);
}

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

// ---- The individual readings ----------------------------------------------------

// Fonts are found by measuring: text set in a font that is installed has a
// different width from the fallback font.
const FONTS = [
  "Arial", "Arial Black", "Calibri", "Cambria", "Candara", "Comic Sans MS", "Consolas", "Constantia", "Corbel", "Courier New",
  "Georgia", "Impact", "Segoe UI", "Tahoma", "Times New Roman", "Trebuchet MS", "Verdana", "Helvetica Neue", "Menlo", "Monaco",
  "Avenir", "Futura", "Gill Sans", "Optima", "Palatino", "San Francisco", "Roboto", "Noto Sans", "Droid Sans", "Ubuntu",
  "DejaVu Sans", "Liberation Sans", "Cantarell", "Fira Code", "Source Code Pro", "Open Sans", "Lato", "Montserrat", "Garamond", "Century Gothic",
];

function installedFonts(): string[] | null {
  const context = document.createElement("canvas").getContext("2d");
  if (!context) return null;
  const sample = "mmmmmmmmmmlliWQ@#";
  const fallbacks = ["monospace", "serif", "sans-serif"];
  const width = (font: string) => {
    context.font = `72px ${font}`;
    return context.measureText(sample).width;
  };
  const base = fallbacks.map(width);
  return FONTS.filter((font) => fallbacks.some((fallback, index) => width(`"${font}", ${fallback}`) !== base[index]));
}

// A hidden drawing. Graphics chips, drivers and fonts each render it very
// slightly differently, so the picture's bytes act as a signature.
function canvasPicture(): string | null {
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 280;
    canvas.height = 60;
    const context = canvas.getContext("2d");
    if (!context) return null;
    context.textBaseline = "top";
    context.font = "16px Arial";
    context.fillStyle = "#f60";
    context.fillRect(100, 1, 62, 20);
    context.fillStyle = "#069";
    context.fillText("EstenLab Security Lab \u{1F512} 1.0", 2, 15);
    context.fillStyle = "rgba(102, 204, 0, 0.7)";
    context.fillText("EstenLab Security Lab \u{1F512} 1.0", 4, 17);
    context.beginPath();
    context.arc(230, 30, 22, 0, Math.PI * 2);
    context.stroke();
    return canvas.toDataURL();
  } catch {
    return null;
  }
}

function graphicsChip(): string | null {
  try {
    const gl = document.createElement("canvas").getContext("webgl");
    if (!gl) return null;
    const extension = gl.getExtension("WEBGL_debug_renderer_info");
    const raw = String(gl.getParameter(extension ? extension.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? "").trim();
    if (!raw) return null;
    // "ANGLE (Intel, Intel(R) UHD Graphics 620, OpenGL 4.6)" -> the middle part.
    const angle = /^ANGLE \((.*)\)$/.exec(raw);
    const parts = angle ? angle[1].split(",").map((part) => part.trim()) : [];
    return (parts.length >= 2 ? parts[1] : raw).slice(0, 90);
  } catch {
    return null;
  }
}

type BatteryLike = { level: number; charging: boolean };
type ConnectionLike = { effectiveType?: string; downlink?: number; saveData?: boolean };

// ---- Everything together ----------------------------------------------------------

export async function collectSignals(connection: LabConnection | null): Promise<Signal[]> {
  const nav = navigator as Navigator & {
    deviceMemory?: number;
    getBattery?: () => Promise<BatteryLike>;
    connection?: ConnectionLike;
    globalPrivacyControl?: boolean;
  };
  const agent = describeAgent(nav.userAgent);
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const media = (query: string) => window.matchMedia?.(query).matches ?? false;

  const [battery, devices, storage] = await Promise.all([
    within(nav.getBattery?.()),
    within(nav.mediaDevices?.enumerateDevices?.()),
    within(nav.storage?.estimate?.()),
  ]);
  const fonts = installedFonts();
  const picture = canvasPicture();
  const count = (kind: MediaDeviceKind) => devices?.filter((device) => device.kind === kind).length ?? 0;
  const hardware = devices?.length
    ? [plural(count("videoinput"), "camera"), plural(count("audioinput"), "microphone"), plural(count("audiooutput"), "speaker")].join(", ")
    : null;
  const net = nav.connection;
  const referrer = (() => {
    try {
      return document.referrer ? new URL(document.referrer).host : "";
    } catch {
      return "";
    }
  })();
  const gigabytes = storage?.quota ? Math.round(storage.quota / 1e9) : 0;

  const ipValue = !connection?.ip
    ? null
    : connection.ipIsPublic
      ? connection.ip
      : `${connection.ip} (this computer or its local network)`;

  const signals: Signal[] = [
    {
      id: "ip",
      group: "place",
      label: "Internet address",
      value: ipValue,
      why: "Sent to every website you open. It names your internet provider and usually places you within a town or two.",
      stable: false,
    },
    {
      id: "timezone",
      group: "place",
      label: "Your clock",
      value: zone ? describeTimeZone(zone, -new Date().getTimezoneOffset()) : null,
      why: "Your time zone narrows down where you are, and it does not change when you use a VPN.",
      stable: true,
    },
    {
      id: "languages",
      group: "place",
      label: "Languages",
      value: nav.languages?.length ? [...new Set(nav.languages)].join(", ") : nav.language || null,
      why: "The languages you read, in your order of preference: a strong hint at nationality.",
      stable: true,
    },
    {
      id: "referrer",
      group: "place",
      label: "Where you came from",
      value: referrer || "Nowhere: you opened this site directly",
      why: "A site is told which website sent you to it, so it knows a little of what you were just reading.",
      stable: false,
    },
    {
      id: "os",
      group: "device",
      label: "Operating system",
      value: agent.os,
      why: "Tells an attacker which family of weaknesses to try, and a scammer which fake “support” page to show you.",
      stable: true,
    },
    {
      id: "browser",
      group: "device",
      label: "Browser",
      value: agent.browser,
      why: "An out-of-date version number is an open invitation: its known flaws are published.",
      stable: true,
    },
    {
      id: "screen",
      group: "device",
      label: "Screen",
      value: `${screen.width} × ${screen.height} pixels, ${window.devicePixelRatio || 1}× sharpness, ${screen.colorDepth}-bit colour`,
      why: "Separates a phone from a laptop from a big office monitor, and helps price the device you own.",
      stable: true,
    },
    {
      id: "cpu",
      group: "device",
      label: "Processor",
      value: nav.hardwareConcurrency ? plural(nav.hardwareConcurrency, "core") : null,
      why: "One more number that, combined with the rest, makes your device stand out from the crowd.",
      stable: true,
    },
    {
      id: "memory",
      group: "device",
      label: "Memory",
      value: nav.deviceMemory ? (nav.deviceMemory >= 8 ? "8 GB or more" : `About ${nav.deviceMemory} GB`) : null,
      why: "Reveals whether this is a budget or a high-end device.",
      stable: true,
    },
    {
      id: "gpu",
      group: "device",
      label: "Graphics chip",
      value: graphicsChip(),
      why: "The exact model of the chip that draws your screen. Few people expect a web page to know this.",
      stable: true,
    },
    {
      id: "touch",
      group: "device",
      label: "Touch",
      value: nav.maxTouchPoints > 0 ? `Touch screen (${plural(nav.maxTouchPoints, "finger")} at once)` : "No touch screen: a laptop or desktop",
      why: "Confirms the kind of device, whatever the browser claims to be.",
      stable: true,
    },
    {
      id: "battery",
      group: "device",
      label: "Battery",
      value: battery ? `${Math.round(battery.level * 100)}%, ${battery.charging ? "charging" : "not plugged in"}` : null,
      why: "Changes slowly enough to follow you from one site to the next for a few minutes.",
      stable: false,
    },
    {
      id: "hardware",
      group: "device",
      label: "Cameras and microphones",
      value: hardware,
      why: "Counted without asking. Using them needs your permission; knowing they exist does not.",
      stable: false,
    },
    {
      id: "storage",
      group: "device",
      label: "Disk space",
      value: gigabytes ? `About ${gigabytes} GB on offer to websites` : null,
      why: "The amount your browser will lend a site hints at how much free space you have.",
      stable: false,
    },
    {
      id: "network",
      group: "device",
      label: "Connection",
      value: net?.effectiveType
        ? `${net.effectiveType.toUpperCase()}-class${net.downlink ? `, about ${net.downlink} Mbps` : ""}${net.saveData ? ", data saver on" : ""}`
        : null,
      why: "Shows whether you are on fast broadband or a mobile bundle.",
      stable: false,
    },
    {
      id: "fonts",
      group: "settings",
      label: "Installed fonts",
      value: fonts ? `${fonts.length} of the ${FONTS.length} we tested${fonts.length ? `, including ${fonts.slice(0, 4).join(", ")}` : ""}` : null,
      why: "Fonts arrive with software, so the list gives away your system and programs such as Microsoft Office.",
      stable: true,
    },
    {
      id: "canvas",
      group: "settings",
      label: "Drawing signature",
      value: picture ? (await shortHash(picture)).slice(0, 8).toUpperCase() : null,
      why: "This page drew a hidden picture. Your graphics chip, drivers and fonts render it in their own way, like handwriting.",
      stable: true,
    },
    {
      id: "theme",
      group: "settings",
      label: "Display preferences",
      value: `${media("(prefers-color-scheme: dark)") ? "Dark" : "Light"} mode${media("(prefers-reduced-motion: reduce)") ? ", reduced motion" : ""}${media("(prefers-contrast: more)") ? ", high contrast" : ""}`,
      why: "Personal settings, including accessibility ones, are visible to every page.",
      stable: false,
    },
    {
      id: "privacy",
      group: "settings",
      label: "Privacy request",
      value:
        nav.globalPrivacyControl || connection?.globalPrivacyControl
          ? "Global Privacy Control is on"
          : nav.doNotTrack === "1" || connection?.doNotTrack
            ? "“Do Not Track” is on"
            : "No “do not track me” request is sent",
      why: "A polite request that websites are free to ignore.",
      stable: true,
    },
    {
      id: "cookies",
      group: "settings",
      label: "Cookies",
      value: nav.cookieEnabled ? "Accepted" : "Blocked",
      why: "Cookies are the classic way to remember you. The fingerprint below works without them.",
      stable: true,
    },
    {
      id: "history",
      group: "settings",
      label: "This tab",
      value: `${plural(history.length, "page")} in this tab's history`,
      why: "How long you have been browsing in this tab (the pages themselves stay hidden).",
      stable: false,
    },
  ];
  return signals;
}

// The fingerprint: one code from the details that rarely change. No cookie,
// no storage; the same details give the same code tomorrow.
export async function fingerprintOf(signals: Signal[]): Promise<string> {
  const stable = signals.filter((signal) => signal.stable && signal.value !== null);
  const code = (await shortHash(stable.map((signal) => `${signal.id}=${signal.value}`).join("|"))).toUpperCase();
  return `${code.slice(0, 4)} ${code.slice(4, 8)} ${code.slice(8, 12)}`;
}
