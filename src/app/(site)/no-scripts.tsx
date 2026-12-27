// For browsers with JavaScript turned off. Nothing would drive the scenes,
// so they stand finished; every description is open; and the links that live
// in the pop-up menu sit in the bar instead.
//
// In <noscript> and not "@media (scripting: none)", which browsers from
// before 2023, Safari 16 among them, don't know.
const STYLES = `
.hero-scene, .journey, .journey-pin { height: auto; }
.hero-pin, .journey-pin { position: relative; }
[data-rise], .journey-step:not([data-active]) { opacity: 1; transform: none; }
.logo-wait:not([data-rise="in"]) .logo * { animation-play-state: running; }

.included-panel { grid-template-rows: 1fr; }
.included-panel:not([data-open]) > * { visibility: visible; }

.site-bar { position: static; background: var(--color-navy); }
.site-bar .menu-button { display: none; }
@media (max-width: 1023px) {
  .site-bar { height: auto; flex-wrap: wrap; padding-block: 14px; }
  .site-bar .main-links { display: flex; flex-wrap: wrap; order: 1; width: 100%; margin-inline: -16px; }
  .site-bar .sign-in { display: flex; }
}
@media (max-width: 639px) {
  .site-bar .sign-in { order: 2; margin-left: -16px; }
}
`;

export function NoScripts() {
  return (
    <noscript>
      <style dangerouslySetInnerHTML={{ __html: STYLES }} />
    </noscript>
  );
}
