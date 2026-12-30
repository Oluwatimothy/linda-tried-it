// Going back. She kept a list of what went wrong, so she walks up to each thing and
// tries it again. "Fixed" means she tried it and it worked. If she can't check
// something, she says she didn't get to it, and that's all she says.
import { judge } from './mind.ts';
import { sleep } from './show.ts';
import { pathOf, quote, secs, short, spoken, type Trip, answered, ENOUGH, pressedAt } from './visit.ts';
import type { Kind } from './patience.ts';
import type { Gripe } from './store.ts';
import type { Look, Opened } from '../laptop/types.ts';

const SERIOUS = 12,
  LAST_STRAW = 3;
/** The same serious thing, three visits running. That's when she stops coming. */
export const lastStraw = (trip: Trip) =>
  trip.changes.find((c) => c.state === 'still' && c.gripe.cost >= SERIOUS && c.gripe.times + 1 >= LAST_STRAW)?.gripe ??
  null;

/** What she can see from the doorway first, then what she has to wait for, then what takes her somewhere else. */
const RANK: Partial<Record<Kind, number>> = {
  slow: 0,
  cookies: 1,
  pestered: 2,
  noise: 2,
  foggy: 3,
  squint: 4,
  pictures: 5,
  sideways: 5,
  popup: 6,
  dead: 7,
  covered: 7,
};
const rank = (g: Gripe) => RANK[g.kind] ?? 8;

export async function goBack(trip: Trip, o: Opened, old: Gripe[], coatOn = false, most = 12) {
  const { desk, show } = trip,
    home = pathOf(trip.startUrl);
  trip.old = [...old];
  // The front page first, then the rest, page by page, so she isn't running back and forth.
  // If she'd already given up on them, she wants to see the worst of it first, and only stays if it's better.
  const byPage = [...old].sort(
    (a, b) =>
      +(pathOf(a.page) !== home) - +(pathOf(b.page) !== home) ||
      (pathOf(a.page) === home ? rank(a) - rank(b) : a.page.localeCompare(b.page) || b.cost - a.cost),
  );
  const worst = coatOn
      ? [...old]
          .sort((a, b) => b.cost - a.cost)
          .filter((g, i) => !i || g.cost >= SERIOUS)
          .slice(0, 3)
      : [],
    order = [...worst, ...byPage.filter((g) => !worst.includes(g))].slice(0, most);
  show.send({
    ev: 'phase',
    phase: 'checking',
    list: order.map((g) => ({ id: g.id, title: g.title || short(g.fact, 70), kind: g.kind })),
  });
  const photo = await desk.photo();
  await trip.notice(await desk.look(), photo);
  await trip.clearTheWay(); // anything that's plainly still there, she sees as she walks in
  let aloud = 0;
  const say = () => aloud++ < 3;
  for (const g of order) {
    if (trip.P.gone) return;
    if (trip.old.includes(g)) {
      show.send({ ev: 'checking', id: g.id });
      try {
        await check(trip, g, o, photo, say);
      } catch (e) {
        console.warn('could not check', g.kind, String(e).slice(0, 120));
      }
    }
    const c = trip.changes.find((x) => x.gripe === g);
    show.send({ ev: 'checked', id: g.id, state: c?.state ?? 'unsure' });
    if (c) await show.breathe(0.75);
    if (lastStraw(trip) || (g === worst.at(-1) && !trip.changes.some((x) => x.state !== 'still'))) return;
  }
}

async function check(trip: Trip, g: Gripe, o: Opened, first: Buffer, say: () => boolean): Promise<unknown> {
  const { desk } = trip,
    name = short(g.ref?.name ?? 'it'),
    was = g.measured ?? {};
  const at = async (url: string) => {
    if (pathOf((await desk.look()).url) === pathOf(url)) return null;
    trip.log(`Went to ${spoken(url)}`);
    const r = await desk.go({ url });
    await trip.clearTheWay();
    return r;
  };
  const lost = async (r: Opened | null, page = g.page) => {
    if (r && !r.ok) {
      trip.fact(`The page where that happened, ${spoken(g.page)}, won't open any more.`);
      return true;
    }
    // Websites that remember you sometimes skip the page where it happened. Then there's nothing to check, and nothing to say.
    if (pathOf((await desk.look()).url) !== pathOf(page)) {
      trip.fact(
        `It took you straight to another page this time, so you couldn't check "${short(g.title || g.fact, 70)}".`,
      );
      return true;
    }
    return false;
  };
  switch (g.kind) {
    case 'slow':
      if (was.says) {
        const { look, came } = await trip.holdOn(await desk.look()),
          s = look.age;
        return s > 3000
          ? trip.still(
              g,
              came
                ? `It was still fetching things ${secs(s)} seconds after it opened.`
                : `${secs(s)} seconds after it opened, part of it still said "${look.loading || 'nothing at all'}".`,
              { photo: await desk.photo() },
            )
          : trip.closed(g, 'fixed', `Everything was there in ${secs(s)} seconds. Last time it took ${was.seconds}.`, {
              photo: await desk.photo(),
              aloud: say(),
            });
      }
      return o.ms.paint > 3000
        ? trip.still(g, `It took ${secs(o.ms.paint)} seconds before there was anything to see.`, { photo: first })
        : trip.closed(g, 'fixed', `It opened in ${secs(o.ms.paint)} seconds. Last time it took ${was.seconds}.`, {
            photo: first,
            aloud: say(),
          });
    case 'cookies':
      return trip.closed(g, 'gone', 'There was no cookie box in the way this time.', { photo: first });
    case 'foggy': {
      if (await lost(await at(g.page))) return;
      const l = await desk.look(),
        glance = await desk.glance(l.hardToRead.map((h) => h.box));
      const a = await judge(
        'An ordinary person has just opened this website for the first time. This is their screen.',
        [glance],
        {
          clear: {
            type: 'noul',
            instructions:
              'Looking only at this screen, could a stranger say in plain words what this website lets them do?',
            criteria: {
              true_description: 'Yes. A stranger could say what they can do or get here.',
              false_description: 'No. The words are vague, or it is not clear what it offers.',
            },
          },
        },
      );
      const n = a.clear?.noul;
      if (n === undefined) return;
      return n > 0.6
        ? trip.closed(
            g,
            'fixed',
            `Now you can tell what it is for. The biggest words say "${short(l.heading, 100)}".`,
            { photo: first, aloud: say() },
          )
        : l.heading === was['biggest words']
          ? trip.still(
              g,
              `The biggest words still say "${short(l.heading, 100)}", and you still couldn't say what it is for.`,
              { photo: first },
            )
          : undefined;
    }
    case 'popup': {
      // give it as long as it took last time, and then a bit
      if (await lost(await at(g.page))) return;
      const jumped = (l: Look) => l.inTheWay.find((c) => c.kind === 'popup');
      let l = await desk.look();
      const wait = Math.min(15000, parseFloat(String(was.after ?? '6')) * 1000 + 1200 - l.age),
        until = Date.now() + wait;
      if (!jumped(l) && wait > 1500) void trip.sayMoment('bracing', 'unsure');
      while (!jumped(l) && Date.now() < until) {
        await sleep(500);
        l = await desk.look();
      }
      const c = jumped(l),
        shot = await desk.photo();
      if (!c)
        return trip.closed(g, 'fixed', 'You waited for something to jump out at you, and nothing did.', {
          photo: shot,
          aloud: say(),
        });
      trip.still(g, `The box jumped out at you again: "${quote(c.words, 80)}".`, { photo: shot, box: c.box });
      return trip.clearTheWay();
    }
    case 'dead':
    case 'covered': {
      if ((await lost(await at(g.page))) || !g.ref) return;
      await trip.clearTheWay();
      if ((await desk.look(), await desk.refind(g.ref)) < 0)
        return trip.closed(g, 'gone', `"${name}" isn't there any more.`, { photo: await desk.photo() });
      const before = await desk.photo();
      trip.log(`Pressed "${name}" again`);
      if (say()) void trip.sayMoment('recheck', 'unsure');
      let r: Awaited<ReturnType<Trip['touch']>> | null = null,
        down = 0,
        silent = 0; // twice, always, before saying so
      for (let go = 0; go < 4 && silent < 2; go++) {
        const l = await desk.look(),
          i = await desk.refind(g.ref);
        if (i < 0) break;
        const t = l.things[i];
        if (t?.here || (t?.href && pathOf(t.href) === pathOf(l.url))) return; // it leads to where she already is
        r = await trip.touch(i, name, l);
        if (r.butted || r.kind === 'missed') {
          await trip.clearTheWay();
          continue;
        } // something got in the way, so that one doesn't count
        down ||= pressedAt(r);
        // It might only be slow. The second time she gives it a good long look before she says it's still dead.
        if (r.kind === 'nothing' && !r.coveredBy)
          r = answered(await trip.keepLooking(silent ? ENOUGH - (Date.now() - down) : 0, name, l, before)) ?? r;
        if (r.butted) {
          await trip.clearTheWay();
          down = 0;
          continue;
        }
        if (r.kind === 'nothing' || r.kind === 'gone' || (g.kind === 'covered' && r.coveredBy)) silent++;
        else break;
      }
      if (!r || r.butted || r.kind === 'missed') return;
      const quiet = r.kind === 'nothing' || r.kind === 'gone' || !!(g.kind === 'covered' && r.coveredBy),
        took = pressedAt(r) + r.ms - down;
      if (quiet)
        return silent > 1
          ? trip.still(g, `You pressed "${name}" twice more and nothing happened.`, { photo: before, box: r.box })
          : undefined;
      if ((r.status ?? 0) >= 400) {
        trip.happen('broke', `"${name}" does something now, but it goes to an error page (${r.status}).`, {
          photo: await desk.photo(),
          page: r.url,
          key: r.url,
          line: 'broke',
        });
        return;
      }
      const shot = await desk.photo();
      if (took > 2600)
        trip.happen(
          'slow-press',
          `"${name}" does something now, but it took ${secs(took)} seconds${silent ? ' and two presses' : ''}.`,
          {
            n: took / 1000,
            photo: before,
            box: r.box,
            ref: r.ref,
            key: name,
            page: g.page,
            measured: { seconds: +secs(took), presses: silent + 1 },
          },
        );
      return trip.closed(g, 'fixed', `"${name}" works now. It answered in ${secs(took)} seconds.`, {
        photo: shot,
        aloud: true,
      });
    }
    case 'slow-press':
    case 'broke':
    case 'blank': {
      const to =
        (was.address as string | undefined) ??
        (was.to as string | undefined) ??
        (g.kind === 'slow-press' ? '' : g.page);
      if (g.kind === 'slow-press' && !to) {
        // it wasn't a slow page, it was a slow button, so she presses it again and counts
        if ((await lost(await at(g.page))) || !g.ref) return;
        await trip.clearTheWay();
        const l = await desk.look(),
          i = await desk.refind(g.ref);
        if (i < 0) return trip.closed(g, 'gone', `"${name}" isn't there any more.`, { photo: await desk.photo() });
        trip.log(`Pressed "${name}" again`);
        const p = await trip.touch(i, name, l);
        if (p.butted || p.kind === 'missed') return;
        const r = answered(p) ?? answered(await trip.keepLooking(ENOUGH - (Date.now() - pressedAt(p)), name, l)),
          shot = await desk.photo();
        if (r?.butted) return; // something turned up in the middle, so this didn't count either way
        return !r || r.ms > 2600
          ? trip.still(
              g,
              r ? `"${name}" still took ${secs(r.ms)} seconds.` : `"${name}" didn't answer at all this time.`,
              {
                photo: shot,
                box: p.box,
              },
            )
          : trip.closed(g, 'fixed', `"${name}" answered in ${secs(r.ms)} seconds. Last time it took ${was.seconds}.`, {
              photo: shot,
              aloud: say(),
            });
      }
      if (!to) return;
      trip.log(`Went to ${spoken(to)}`);
      const r = await desk.go({ url: to }),
        shot = await desk.photo();
      if (g.kind === 'slow-press')
        return r.ms.paint > 2600
          ? trip.still(g, `That page still took ${secs(r.ms.paint)} seconds.`, { photo: shot })
          : r.ok
            ? trip.closed(
                g,
                'fixed',
                `That page opens in ${secs(r.ms.paint)} seconds now. Last time it took ${was.seconds}.`,
                { photo: shot, aloud: say() },
              )
            : undefined;
      if (r.status === 404 && was.status !== 404)
        return trip.closed(g, 'gone', "The page that broke isn't there any more.", { photo: shot });
      const l = await desk.look(),
        a = r.ok
          ? await judge("This is somebody's screen.", [shot], {
              trouble: {
                type: 'noul',
                instructions:
                  'Is this page showing an error, a "not found" message, or something that clearly failed to load?',
              },
            })
          : {};
      const bad = !r.ok || l.blank || (a.trouble?.noul ?? 0) > 0.7;
      return bad
        ? trip.still(g, `That page is still broken.${r.status >= 400 ? ` It answered with error ${r.status}.` : ''}`, {
            photo: shot,
          })
        : trip.closed(g, 'fixed', `That page opens properly now: "${short(l.heading || l.title, 70)}".`, {
            photo: shot,
            aloud: say(),
          });
    }
    case 'squint': {
      if (await lost(await at(g.page))) return;
      const said = /"(.+)"\.?$/.exec(g.fact)?.[1];
      if (!said) return;
      const r = await desk.reread(said),
        shot = await desk.photo();
      return !r.found
        ? trip.closed(g, 'gone', 'The words that were too hard to read are gone.', { photo: shot })
        : r.hard
          ? trip.still(g, `Those words are still too hard to read: "${short(said, 60)}".`, { photo: shot, box: r.box })
          : trip.closed(
              g,
              'fixed',
              `You can read those words now. They are ${r.size}px instead of ${String(was.size ?? 'tiny')}.`,
              { photo: shot, box: r.box, aloud: say() },
            );
    }
    case 'pictures': {
      if (await lost(await at(g.page))) return;
      const r = await desk.missing((was.missing as string[]) ?? []),
        shot = await desk.photo();
      return r.still
        ? trip.still(g, 'The missing picture is still missing.', { photo: shot, box: r.box })
        : r.any
          ? undefined
          : trip.closed(g, 'fixed', 'The missing picture turned up.', { photo: shot, aloud: say() });
    }
    case 'pestered':
    case 'noise': {
      // give it as long as it needed last time
      if (await lost(await at(trip.startUrl), trip.startUrl)) return;
      let l = await desk.look();
      const left = parseFloat(String(was.after ?? '2')) * 1000 + 1200 - l.age;
      if (left > 0) {
        await sleep(Math.min(left, 7000));
        l = await desk.look();
      }
      const again = g.kind === 'noise' ? !!l.sound : l.asked.some((q) => !q.touched && q.what === was.what);
      return again
        ? trip.still(
            g,
            g.kind === 'noise'
              ? 'It started making noise by itself again.'
              : `It asked for permission again before you'd done anything.`,
            { photo: first },
          )
        : trip.closed(
            g,
            'fixed',
            g.kind === 'noise' ? 'It kept quiet this time.' : "It didn't ask you for permission this time.",
            { photo: first },
          );
    }
    case 'nosy': {
      if (await lost(await at(g.page))) return;
      const l = await desk.look(),
        shot = await desk.photo();
      const a = await judge(`Linda is an ordinary person using this website. She wants to: ${trip.want}.`, [shot], {
          nosy: {
            type: 'noul',
            instructions:
              'Is the page asking for her email, phone number, card or an account before it lets her see or do the thing?',
          },
        }),
        n = a.nosy?.noul;
      if (n === undefined) return;
      return n > 0.7 && l.things.some((t) => t.kind === 'box')
        ? trip.still(g, 'It still wants your details before it shows you anything.', {
            photo: shot,
            box: l.things.find((t) => t.kind === 'box' && t.view)?.box,
          })
        : n < 0.35
          ? trip.closed(g, 'fixed', "It doesn't ask for your details first any more.", { photo: shot, aloud: say() })
          : undefined;
    }
    case 'told-off':
    case 'ate-it': {
      // she can see whether the form says the same thing, or whether there's a form at all
      if (!was.says || (await lost(await at(g.page)))) return;
      const l = await desk.look(),
        shot = await desk.photo();
      if (l.complaints.some((c) => c.slice(0, 40) === String(was.says).slice(0, 40)))
        return g.kind === 'told-off'
          ? trip.still(g, `It told you off in the same words: "${short(String(was.says), 90)}".`, {
              photo: shot,
              box: l.crossAt ?? undefined,
            })
          : undefined;
      return l.things.some((t) => t.kind === 'box')
        ? undefined
        : trip.closed(
            g,
            'gone',
            g.kind === 'told-off'
              ? "The form that told you off isn't there any more."
              : "The form that threw away what you'd typed isn't there any more.",
            { photo: shot },
          );
    }
    case 'sideways': {
      if (await lost(await at(g.page))) return;
      const l = await desk.look();
      return l.sideways
        ? trip.still(g, 'The page still slides about sideways.', { photo: await desk.photo() })
        : trip.closed(g, 'fixed', 'The page keeps still now. It used to slide sideways.');
    }
    default:
      return; // can't be checked by walking up to it
  }
}
