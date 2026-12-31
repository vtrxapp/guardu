// Light or dark, as each person likes it on each device. The choice is kept
// in the browser, so it's there on every visit, before anyone signs in.
export type ThemeChoice = "light" | "dark" | "device";

const KEY = "theme";
const CHANGED = "vaultex-theme";

// Runs in <head>, before anything is drawn, so a dark screen never flashes
// white first. It goes on listening: for a choice made here, one made in
// another tab, and the device itself changing over in the evening.
//
// The dark colours lean on the browser mixing colours itself (see globals.css).
// Phones too old for that, before iOS 16.2, always get the light ones.
export const THEME_SCRIPT = `(function(){
var root=document.documentElement,device=matchMedia("(prefers-color-scheme: dark)"),choice;
var able=!!window.CSS&&CSS.supports("color","color-mix(in lab, red, red)");
function read(){try{choice=localStorage.getItem("${KEY}")}catch(e){}}
function show(){root.setAttribute("data-theme",able&&(choice==="dark"||(choice==="device"&&device.matches))?"dark":"light")}
read();show();
device.addEventListener("change",show);
addEventListener("storage",function(e){if(e.key===null||e.key==="${KEY}"){read();show()}});
addEventListener("${CHANGED}",function(e){choice=e.detail;show()});
})()`;

// The last choice, when the browser refused to store it. It counts for more
// than whatever older one is still stored.
let unsaved: ThemeChoice | null = null;

export function readTheme(): ThemeChoice {
  let saved: string | null = unsaved;
  try {
    saved ??= localStorage.getItem(KEY);
  } catch {}
  return saved === "dark" || saved === "device" ? saved : "light";
}

export function subscribeToTheme(onChange: () => void) {
  // A newer choice, made in another tab. No key means everything was cleared.
  const onStored = (e: StorageEvent) => {
    if (e.key !== null && e.key !== KEY) return;
    unsaved = null;
    onChange();
  };
  window.addEventListener(CHANGED, onChange);
  window.addEventListener("storage", onStored);
  return () => {
    window.removeEventListener(CHANGED, onChange);
    window.removeEventListener("storage", onStored);
  };
}

export function chooseTheme(choice: ThemeChoice) {
  const apply = () => {
    try {
      localStorage.setItem(KEY, choice);
      unsaved = null;
    } catch {
      unsaved = choice;
    }
    window.dispatchEvent(new CustomEvent(CHANGED, { detail: choice }));
  };
  // Fades from one to the other where the browser can do that.
  if (document.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    document.startViewTransition(apply);
  } else {
    apply();
  }
}
