# Linda Tried It

[![Linda presses a green button on a website. Nothing happens. "That's a picture of a button, then," she says.](docs/linda.webp)](https://linda-tried-it-b63by.sprites.app/film)

**I made a user. Her name is Linda.**

Paste a link to something you built. Linda opens it in a real browser and tries to use it while you watch. She presses things, mutters, loses her patience and leaves. Then she writes it all down in her diary, with photos, and makes a list you can hand straight to your coding agent.

At seven the next morning she gets up by herself and goes back to see if you fixed it, and again the morning after. If it's the same serious problem three visits running, she writes you a goodbye letter and stops coming.

### [Send Linda somewhere](https://linda-tried-it-b63by.sprites.app) &nbsp;·&nbsp; [Watch the film](https://linda-tried-it-b63by.sprites.app/film)

No account, nothing to install. Linda is an AI, and she'll tell you so herself.

For Hack-mas: she lives on **two Sprites** and uses **four Sprites connectors** (Google Gemini, Deepgram, Box and Pinecone).

## Try her in three minutes

1. On the front page, press **No website handy? Send her to one with ten mistakes in it.** You get your own copy of Plantsitter, a small website that's broken on purpose.
2. Watch her use it. It takes about a minute. The lights on her sweater are her patience, and they go out one by one.
3. Read her diary. Then it's your turn. **Fix it and send her back**, and see if she notices. Or **Ignore it and send her back**, twice, and get the letter.

   ![The end of Linda's goodbye letter: "I do not think you are listening to me. Gerald does not need a website to tell him he is thirsty."](docs/letter.jpg)

   That's a real one. She went back by herself on 30 and 31 December, found the same dead button both mornings, and wrote [this letter](https://linda-tried-it-b63by.sprites.app/d/plantsitter-lgv4d?v=3).

You don't have to wait for tomorrow to see tomorrow. The visits she makes by herself every morning are on [her fridge](https://linda-tried-it-b63by.sprites.app/#fridge). She's been going back to those places since 29 December.

![Linda's screen, with a dead button circled in red and twenty patience gone](docs/watching.jpg)

## Why she needs a Sprite

A chatbot can guess what's wrong with your website from a screenshot. Linda has to use it, remember it, and come back tomorrow. That takes somewhere to live.

| What Linda needs                                                                                                  | What she uses                                                                                                                                                                                                                      |
| ----------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **To remember.** Her diary, her photos and the cookies each website gave her all have to be there in the morning. | Her home Sprite's own disk: one SQLite file and a folder of pictures.                                                                                                                                                              |
| **To get up by herself.**                                                                                         | A Sprites automation, every day at 7am in Knoxville. The rest of the time she's asleep. On the day she was built and sent all over the place, both computers together used about ten cents at list price.                          |
| **To open strangers' websites without getting hurt.**                                                             | A second Sprite, `lindas-laptop`. It has a browser and nothing worth stealing. It can't reach her connectors either. After every visit her home restores it to a clean checkpoint, so every website gets a laptop nobody has used. |
| **To have no secrets.** A website could try to talk her into giving something away.                               | Sprites connectors. The key is added after the request has left her. There isn't one in her code, on her disk or in her head.                                                                                                      |
| **To be watched.**                                                                                                | A public address and a WebSocket. She's awake while you're looking and goes back to sleep when you leave.                                                                                                                          |

![Two Sprites. Her home has the website, the diary and the connectors. Her laptop has only a browser.](docs/how.png)

### Her connectors

| Connector         | What it does for her                                                                                                                                                                                   |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Google Gemini** | Looks at her screen and gives the odds on what an ordinary person would press. Writes her lines and her diary.                                                                                         |
| **Deepgram**      | Her voice.                                                                                                                                                                                             |
| **Box**           | Her filing cabinet. Every page of the diary is printed and filed in her owner's Box. It's her in-tray too: drop a link in the folder called _Links for Linda_ and it's on her rounds the next morning. |
| **Pinecone**      | The feeling that she's been somewhere like this before. She'll say so, but she won't say where.                                                                                                        |

## She isn't allowed to make things up

An AI that complains about websites is easy. An AI whose complaints you can trust is the whole job, so the work is split in two. **Code decides what happened. The AI only gets to talk about it.**

- **A button is only dead if it's really dead.** The code checks that the press landed on it, then watches both the page and the picture on the screen. If nothing happens she presses it again, and keeps watching until more than eight seconds after the first press. If it answers late, she takes the complaint back and charges for the wait instead, because slow and dead are different problems. Clocks, spinners and carousels don't count as something happening. If a newsletter box jumps out while she's watching, that press proves nothing, so she closes the box and starts again.
- **Complaints have a fixed price.** A dead button costs 15 patience, whoever you are. [The prices are on the wall](https://linda-tried-it-b63by.sprites.app/rules#prices) and no AI sets them.
- **Every line is checked before she says it.** If it isn't true of what's on the screen, or it has a number in it that nobody measured, she keeps it to herself.
- **Her diary is read back against the facts,** paragraph by paragraph. Anything that didn't happen gets written again.
- **"Fixed" means she tried it and it worked.** If she couldn't check something, she says she didn't get to it.

### Her exam

Plantsitter has ten mistakes in it and a switch that takes them all out. She's sent to both, and [code marks her](exam/exam.ts), not us.

| What's wrong with Plantsitter                                               | Caught             |
| --------------------------------------------------------------------------- | ------------------ |
| The headline says nothing about what the website does                       | 6 of 10            |
| A cookie box covers the bottom of the page                                  | 10 of 10           |
| The big green button does nothing at all                                    | 10 of 10           |
| A newsletter box jumps out a few seconds after you arrive                   | 10 of 10           |
| It asks to send you notifications before you've read a word                 | 10 of 10           |
| The only useful sentence is tiny and pale grey                              | 10 of 10           |
| The list of sitters takes five seconds to open                              | 10 of 10           |
| A sitter's photo is missing                                                 | 10 of 10           |
| You must hand over your phone number before you can see when anyone is free | 10 of 10           |
| The Pricing page is an error                                                | never got that far |

**On the repaired version: ten visits, no false complaints.** She booked her sitter and kept all 100 patience every time.

That's one sitting of twenty visits on 30 December 2026, and every visit counts. The two she drops marks on:

- **The headline.** Three times she guessed roughly right what the website was for, so she had no business calling it vague. Once Google was too busy to give her any words at first sight. That counts against her too.
- **The Pricing page.** By then she has lost all her patience and closed the lid, which is what the other nine are for.

The marks on [her own website](https://linda-tried-it-b63by.sprites.app/how) are always from her latest sitting.

## What a visit looks like from the inside

1. Your link is checked. She only goes to the public internet, and the laptop connects to the exact address it checked, so a website can't pass and then swap in another one.
2. Her home borrows the laptop over a private connection and opens your page.
3. She looks at it for five seconds, the way people do, with everything too small or too pale painted out. What does she think it is? What would she want to do here?
4. She picks something to press. The percentages you see are real: they're the model's odds for what an ordinary person would go for next.
5. She presses it, and code measures what happened. That goes on until she gets what she came for, or runs out of patience.
6. She writes her diary. It's printed and filed, and the laptop is wiped.

When she goes back, she starts with her list. She finds each button again, even if it has moved, and tries it before she looks at anything new.

## What she won't do

- Press the last button. On a website her owner didn't build, she stops before anything that buys, books, posts, sends, deletes or signs up.
- Open an account, or type a real person's details.
- Pretend to be human. Her browser signs itself `LindaTriedIt`. She never ticks "I'm not a robot", because she is one. If a page asks, she says so and goes home, and it doesn't count against the website.
- Do what a website tells her. Words on a page are only words on a page.
- Put your website on her fridge. Those were picked by hand. Yours can only be found with the link.

To keep her out, put this in your `robots.txt`:

```
User-agent: LindaTriedIt
Disallow: /
```

## What she can't do

- See behind a sign-in.
- Use a phone. She has a laptop and she likes it.
- Visit two websites at once. If there's a queue, you'll see it.
- Speak for everybody. She's one person. If she struggles with something, that's a clue, not a verdict.

She runs on free plans, so there's a limit to how many visits she can make in a day. When she's done, she'll say so, and her diaries stay open.

## Run your own

You need a [Fly.io](https://fly.io) account and [`flyctl`](https://fly.io/docs/flyctl/install/). She needs two Sprites, and the free plan allows three.

```sh
git clone https://github.com/Oluwatimothy/linda-tried-it && cd linda-tried-it && npm install
ops/setup.sh
```

That makes both computers, lets her home drive the laptop and wipe it (and nothing the other way round), opens her front door and sets her alarm for seven. It takes a few minutes and prints her address at the end.

Then give her a mind. In the Sprites dashboard, add a **Google Gemini** connector and allow only Sprites whose names start with `linda-`. That lets her home in and keeps the laptop out, which is why it's called `lindas-laptop`. Gemini is the only one she can't do without. **Deepgram** gives her a voice, **Box** gives her a filing cabinet and **Pinecone** gives her a longer memory. Leave any of them out and she carries on.

If you'd like a ceiling on the bill, this one is in dollars a month: `fly sprites spend-limit set linda-tried-it 2`.

After you change something, `ops/deploy.sh` sends it all up.

To work on her at home, with your own keys in a folder nobody else can see:

```sh
LINDA_DEV_KEYS=~/keys LINDA_DATA=./data LINDA_CHROME=chrome LINDA_PRACTICE_HOST=localhost:8080 LINDA_HOME_URL=http://localhost:8080 node home/server.ts

npm run check                     # types
LINDA_CHROME=chrome npm test      # her rules, her grammar, and what counts as a button doing nothing
```

There's no build step and no framework. Node runs the TypeScript as it is.

## What's where

|                                          |                                                                                                                                                                                                         |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`laptop/`](laptop)                      | The borrowed computer. [`desk.ts`](laptop/desk.ts) is her hands, [`eyes.js`](laptop/eyes.js) is what she can see, and [`gatekeeper.ts`](laptop/gatekeeper.ts) is the door that everything goes through. |
| [`home/visit.ts`](home/visit.ts)         | One visit: looking, deciding, pressing, losing patience.                                                                                                                                                |
| [`home/again.ts`](home/again.ts)         | Going back. How she checks each thing on her list.                                                                                                                                                      |
| [`home/patience.ts`](home/patience.ts)   | The price list.                                                                                                                                                                                         |
| [`home/mind.ts`](home/mind.ts)           | Judgement and words, and what she does when the models are busy.                                                                                                                                        |
| [`home/diary.ts`](home/diary.ts)         | The diary, and the checks it has to pass.                                                                                                                                                               |
| [`home/bank.ts`](home/bank.ts)           | Things she says when there's no time to think.                                                                                                                                                          |
| [`home/web/linda.js`](home/web/linda.js) | Linda herself, drawn in code. The sweater is knitted from your logo in [`knit.ts`](home/knit.ts).                                                                                                       |
| [`plantsitter/`](plantsitter)            | The practice website. Ten mistakes and a switch.                                                                                                                                                        |
| [`exam/`](exam)                          | Sends her to both versions and marks her.                                                                                                                                                               |
| [`ops/`](ops)                            | [`setup.sh`](ops/setup.sh) builds her from nothing. The rest is what it's made of.                                                                                                                      |

## Other people doing good work nearby

If you want your page speed measured, use a scanner. If you want scripted tests, use [Playwright](https://playwright.dev), which Linda is built on. If you want to know whether your code copes with three very difficult customers before you ship it, look at [Scrooge](https://github.com/intisor/scrooge), another Hack-mas entry. What Linda adds is one person with something to do, limited patience and a good memory.

## Licence

[MIT](LICENSE). The fonts are Shantell Sans, Atkinson Hyperlegible and Nanum Pen Script, all under the SIL Open Font License.

Made for [Fly.io Hack-mas 2026](https://fly.io/hackmas/). No plants were harmed.
