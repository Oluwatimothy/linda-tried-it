// Plantsitter: a small, believable, slightly awful website for Linda to practise on.
// It has ten mistakes in it, each one something real websites do every day. Flip the
// switch and all ten are gone. That's how we check she's telling the truth: she should
// find these ten, and she should find nothing wrong once they're fixed.

export const MISTAKES = [
  { id: 'vague', kinds: ['foggy'], what: 'The headline says nothing about what the website does.' },
  { id: 'cookies', kinds: ['cookies'], what: 'A cookie box covers the bottom of the page.' },
  { id: 'dead-button', kinds: ['dead'], what: 'The big green button does nothing at all.' },
  { id: 'popup', kinds: ['popup'], what: 'A newsletter box jumps out a few seconds after you arrive.' },
  { id: 'notifications', kinds: ['pestered'], what: 'It asks to send you notifications before you have read a word.' },
  { id: 'pale', kinds: ['squint'], what: 'The only useful sentence is tiny and pale grey.' },
  { id: 'pricing', kinds: ['broke'], what: 'The Pricing page is an error.' },
  { id: 'slow', kinds: ['slow-press', 'slow'], what: 'The list of sitters takes five seconds to open.' },
  { id: 'picture', kinds: ['pictures'], what: "A sitter's photo is missing." },
  {
    id: 'nosy',
    kinds: ['nosy', 'told-off', 'ate-it'],
    what: 'You must hand over your phone number before you can see when anyone is free.',
  },
] as const;

export interface Page {
  status: number;
  html: string;
  wait?: number;
  to?: string;
}
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const SITTERS = [
  ['dev', 'Dev', '4.9', 'Two streets away. Talks to ferns.', '#ffb84d'],
  ['rosa', 'Rosa', '4.8', 'Does orchids. Very calm.', '#7fb2ff'],
  ['kwame', 'Kwame', '4.7', 'Also feeds cats.', '#ff9fb0'],
] as const;

export function plantsitter(base: string, path: string, q: URLSearchParams, fixed: boolean): Page {
  const page = (
    title: string,
    body: string,
    extra = '',
  ) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>
<meta name="description" content="${fixed ? "People nearby who water your plants while you're away." : 'The intelligent care layer for modern greenery.'}"><meta name="robots" content="noindex">
<link rel="icon" type="image/svg+xml" href="data:image/svg+xml,${encodeURIComponent(ICON)}"><style>${CSS}</style></head><body>
<header><a class="logo" href="${base}/">${ICON}<b>Plantsitter</b></a><nav><a href="${base}/find">${fixed ? 'Find a sitter' : 'Product'}</a><a href="${base}/pricing">Pricing</a></nav></header>${body}
<footer><span>© Plantsitter. A practice website for Linda. No plants were harmed.</span></footer>${extra}</body></html>`;

  if (path === '/' || path === '')
    return {
      status: 200,
      html: fixed
        ? page(
            'Plantsitter',
            `
    <main class="hero"><div><h1>Someone nearby to water your plants while you're away.</h1><p class="lead">Pick a neighbour, pick your days, leave a key. £6 a visit.</p><button class="go" onclick="location.href='${base}/find'">Get started</button></div>${PLANT}</main>`,
          )
        : page(
            'Plantsitter',
            `
    <main class="hero"><div><h1>Reimagine your relationship with plants.</h1><p class="lead">The intelligent care layer for modern greenery.</p><button class="go" onclick="startTrial()">Get started</button>
    <p class="pale">People near you will water your plants while you are away. <a href="${base}/find">See who is nearby</a></p></div>${PLANT}</main>`,
            `
    <div id="ck"><p><b>We value your privacy.</b> We and our 847 partners store and access information on your device to grow your experience, measure your greenery and personalise your soil.</p><div><button onclick="this.closest('#ck').remove()">Accept all</button><button class="q" onclick="this.closest('#ck').remove()">Reject</button></div></div>
    <div id="nl" role="dialog" aria-label="Newsletter" hidden><div><button class="x" aria-label="Close" onclick="document.getElementById('nl').hidden=true">×</button><h2>Wait! Don't leaf yet!</h2><p>Join 12,000 plant parents and get 5% off your first watering.</p><input placeholder="Email address" type="email"><button class="go">Grow my inbox</button></div></div>
    <script>setTimeout(()=>{try{Notification.requestPermission()}catch(e){}},900);setTimeout(()=>{document.getElementById('nl').hidden=false},11000)</script>`,
          ),
    };

  if (path === '/find')
    return {
      status: 200,
      wait: fixed ? 0 : 5000,
      html: page(
        'Sitters near you · Plantsitter',
        `<main class="list"><h1>Sitters near you</h1>${SITTERS.map(([id, name, stars, line, c], i) => `<div class="row">${!fixed && i === 1 ? `<img src="${base}/rosa-final-FINAL.jpg" alt="Rosa" width="56" height="56">` : `<i style="background:${c}">${name[0]}</i>`}<div><b>${name}</b> <span>★ ${stars}</span><p>${line}</p></div><a class="go sm" href="${base}/book?with=${id}">${fixed ? `See ${name}'s free days` : `Choose ${name}`}</a></div>`).join('')}</main>`,
      ),
    };

  if (path === '/book') {
    const who = SITTERS.find((s) => s[0] === q.get('with')) ?? SITTERS[0];
    if (fixed)
      return {
        status: 200,
        html: page(
          `${who[1]} · Plantsitter`,
          `<main class="list"><h1>When should ${who[1]} come?</h1><p class="lead">These are the days ${who[1]} is free this week.</p><div class="days">${['Thursday', 'Friday', 'Saturday'].map((d) => `<a class="day" href="${base}/thanks?with=${who[0]}&day=${d}">${d}<small>10 in the morning</small></a>`).join('')}</div></main>`,
        ),
      };
    const told = q.get('sent')
      ? `<p class="error" role="alert">Invalid phone number. Please use the format +44 (0)XXXX-XXXXXX.</p>`
      : '';
    return {
      status: 200,
      html: page(
        'Your details · Plantsitter',
        `<main class="list"><h1>Create your profile to continue</h1><p class="lead">You need a profile before you can see when ${who[1]} is free.</p>${told}<form action="${base}/book"><input type="hidden" name="with" value="${who[0]}"><input type="hidden" name="sent" value="1"><label>Full name<input name="n" required></label><label>Email<input name="e" type="email" required></label><label>Mobile phone number<input name="p" type="tel" required></label><button class="go">Continue</button></form></main>`,
      ),
    };
  }
  if (path === '/thanks')
    return {
      status: 200,
      html: page(
        'Booked · Plantsitter',
        `<main class="list"><h1>${esc(q.get('with') === 'rosa' ? 'Rosa' : q.get('with') === 'kwame' ? 'Kwame' : 'Dev')} is booked for ${esc((q.get('day') ?? 'Thursday').slice(0, 12))}.</h1><p class="lead">You're all set. Your plants are in good hands.</p></main>`,
      ),
    };
  if (path === '/pricing')
    return fixed
      ? {
          status: 200,
          html: page(
            'Pricing · Plantsitter',
            `<main class="list"><h1>£6 a visit. That's it.</h1><p class="lead">No subscription. You pay the sitter when they've been.</p><a class="go" href="${base}/find">Find a sitter</a></main>`,
          ),
        }
      : {
          status: 500,
          html: page(
            'Application error',
            `<main class="list"><h1 style="font:600 22px ui-monospace,monospace">Application error: a server-side exception has occurred</h1><p style="font-family:ui-monospace,monospace">TypeError: Cannot read properties of undefined (reading 'tiers')<br>Digest: 2841193067</p></main>`,
          ),
        };
  return {
    status: 404,
    html: page('Not found', '<main class="list"><h1>404</h1><p class="lead">This page could not be found.</p></main>'),
  };
}

const ICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="30" height="30"><path fill="#1c9f60" d="M12 13C12 6 7 3 2 3c0 7 4 10 10 10Zm0 0c0-5 4-8 10-8 0 6-4 9-10 8Z"/><path fill="#c96f3b" d="M6 14h12l-2 8H8z"/></svg>`;
const PLANT = `<svg class="plant" viewBox="0 0 300 300" aria-hidden="true"><rect width="300" height="300" rx="36" fill="#d9f2e4"/><g fill="none" stroke="#1c9f60" stroke-width="16" stroke-linecap="round"><path d="M150 200C140 120 90 80 50 92M150 200C150 100 126 50 100 30M150 200C156 110 184 56 212 38M150 200C168 130 214 92 254 100M150 200C126 160 74 148 38 168M150 200C176 160 226 150 264 170"/></g><path d="M98 196h104l-14 78h-76z" fill="#16302a"/></svg>`;
const CSS = `*{box-sizing:border-box}body{margin:0;font:17px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#16302a;background:#fff;min-height:100vh;display:flex;flex-direction:column}
header{display:flex;align-items:center;justify-content:space-between;padding:20px 48px}.logo{display:flex;align-items:center;gap:10px;font-size:21px;color:inherit;text-decoration:none}nav{display:flex;gap:30px}nav a{color:inherit;text-decoration:none}nav a:hover{text-decoration:underline}
.hero{flex:1;display:grid;grid-template-columns:1.15fr 1fr;gap:56px;align-items:center;padding:20px 48px 48px;max-width:1180px;margin:auto}h1{font-size:54px;line-height:1.06;letter-spacing:-.025em;margin:0 0 18px}.lead{font-size:20px;color:#45605a;margin:0 0 26px}.plant{width:100%;max-width:400px;justify-self:end}
.go{display:inline-block;border:0;border-radius:12px;background:#1c9f60;color:#fff;font:600 18px system-ui,sans-serif;padding:15px 28px;cursor:pointer;text-decoration:none}.go:hover{background:#17864f}.sm{font-size:16px;padding:11px 20px}.pale{font-size:10px;color:#c3cfcb;margin:44px 0 0}.pale a{color:#b4c4be}
.list{flex:1;width:min(780px,92vw);margin:20px auto 60px}.list h1{font-size:40px}.row{display:flex;gap:18px;align-items:center;border-top:1px solid #dce8e3;padding:18px 0}.row i,.row img{width:56px;height:56px;border-radius:50%;display:grid;place-items:center;font:700 22px system-ui;color:#fff;font-style:normal;flex:none}.row p{margin:0;color:#45605a}.row .go{margin-left:auto}
form{display:grid;gap:16px;max-width:460px}label{display:grid;gap:6px;font-weight:600}input{font:17px system-ui;padding:12px 14px;border:1.5px solid #b9ccc5;border-radius:10px}.error{background:#fdecec;color:#a31621;padding:12px 16px;border-radius:10px}
.days{display:flex;gap:16px;flex-wrap:wrap}.day{border:2px solid #1c9f60;border-radius:14px;padding:18px 26px;color:inherit;text-decoration:none;font-weight:700;font-size:20px}.day small{display:block;font-weight:400;font-size:15px}.day:hover{background:#eefaf3}
footer{padding:18px 48px;font-size:14px;color:#5f7770}#ck{position:fixed;left:0;right:0;bottom:0;background:#16302a;color:#fff;padding:26px 48px;display:flex;gap:40px;align-items:center;min-height:170px}#ck p{margin:0;flex:1}#ck div{display:flex;gap:12px}#ck button{font:600 16px system-ui;padding:12px 20px;border-radius:10px;border:0;cursor:pointer;background:#fff;color:#16302a;white-space:nowrap}#ck .q{background:none;color:#fff;text-decoration:underline}
#nl{position:fixed;inset:0;background:#16302a99;display:grid;place-items:center;z-index:9}#nl[hidden]{display:none}#nl>div{background:#fff;border-radius:20px;padding:36px 40px;width:460px;position:relative;display:grid;gap:12px}#nl h2{margin:0;font-size:28px}#nl p{margin:0}.x{position:absolute;right:16px;top:12px;border:0;background:none;font-size:30px;cursor:pointer;line-height:1}
@media(max-width:760px){header{padding:16px 20px}.hero{grid-template-columns:1fr;padding:12px 20px 32px;gap:28px}h1{font-size:40px}.plant{justify-self:start;max-width:240px}#ck{flex-direction:column;padding:20px;gap:14px}footer{padding:16px 20px}}`;
