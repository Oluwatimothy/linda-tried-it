// A handful of things can only be noticed from inside the page's own world:
// asking for notifications, asking where you are, copying to the clipboard.
// This leaves a note for eyes.js and otherwise stays out of the way.
(() => {
  const note = (what) => document.dispatchEvent(new CustomEvent('linda-note', { detail: what }));
  const wrap = (obj, key, what) => {
    try {
      const old = obj[key];
      if (typeof old === 'function')
        obj[key] = function (...a) {
          note(what);
          return old.apply(this, a);
        };
    } catch {
      /* frozen */
    }
  };
  if (window.Notification) wrap(Notification, 'requestPermission', 'notifications');
  if (navigator.geolocation) wrap(navigator.geolocation, 'getCurrentPosition', 'location');
  if (navigator.clipboard) wrap(navigator.clipboard, 'writeText', 'copied');
})();
