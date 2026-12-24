# The Last Flight

A short multiplayer game of secret roles for 4 to 10 people, in pixel art, played in a browser on a phone or a computer.

![The title screen](docs/home.png)

Flight 306 never landed. The survivors woke up on an island where a sickness lives in the red flowers, and it wakes under the moon. One old radio can call for help. Some of the group will not let that happen.

A game takes about five to ten minutes.

## How to play

1. Write your name and press **Create a room**.
2. Press **Invite** and send the link to your friends. They can also type the four letter code.
3. Press **Add bot** to fill empty seats, pick a map and a pace under **Rules**, then **Start the game**.

| Phase | What happens |
| --- | --- |
| Day | Walk around and do repairs. Each one is a small hands-on puzzle that charges the radio. The infected pretend, and slow everyone with fog, static or spores. |
| Night | Everyone looks the same in the dark. The infected turn into beasts and hunt. Hide and hold your breath, or keep working for double. |
| Campfire | Talk, then vote someone out, or nobody. |
| Escape | When the radio is charged, run to the boat before it leaves. |

The survivors win if at least half of those still alive reach the boat, or if every infected is gone. The infected win if they are as many as the healthy, if too few reach the boat, or if a fourth night falls.

On a phone, drag a thumb anywhere to walk and tap the big button to act. On a computer, use the arrow keys or WASD to walk, E or Space to act, Q for your role and M for the map.

### Roles

| Role | Side | What they do |
| --- | --- | --- |
| Survivor | Crew | Repairs the radio, hides, votes. |
| Seer | Crew | Learns once a day if one person is infected. |
| Doctor | Crew | Protects one person from one bite each night. |
| Hunter | Crew | Has one flare. It kills an infected, or the hunter if the target was healthy. |
| Mechanic | Crew | Repairs count double, and can clear static from anywhere. |
| Scout | Crew | Sees almost twice as far at night. |
| Infected | Beasts | Sabotages by day, bites by night. |
| Castaway | Alone | Wins only by being voted out. |

### Maps

| | |
| --- | --- |
| **Crash Island**: the plane, the village and the shrine. | ![Crash Island](docs/island.png) |
| **Station Nine**: a frozen lab where someone grew the flowers on purpose. | ![Station Nine](docs/station.png) |
| **The Rescue Ship**: help came, but the sickness was already on board. | ![The Rescue Ship](docs/ship.png) |

| Role card | Night | Campfire |
| --- | --- | --- |
| ![A role card on a phone](docs/role.png) | ![Night on a phone](docs/night.png) | ![The campfire vote on a phone](docs/campfire.png) |

## Run it on your computer

You need Node 20 or newer.

```sh
npm install
npm start
```

Open http://localhost:8787. Friends on the same Wi-Fi can open the same port on your computer's local address.

## Put it online

The game is ready for Cloudflare Workers and fits the free plan.

**From the Cloudflare dashboard, with no terminal**

1. Open **Workers & Pages** and choose **Create application**.
2. Choose **GitHub** and pick this repository.
3. Keep the project name `the-last-flight`, leave the build command empty, and keep `npx wrangler deploy` as the deploy command.
4. Choose **Save and Deploy**. The game opens at the `workers.dev` address it shows, and every push to `main` updates it.

**From a terminal**

```sh
npx wrangler login
npm run deploy
```

**A shorter `pages.dev` address**

The `pages/` folder is a small Cloudflare Pages project that serves the same files and passes rooms to the Worker above, so both addresses share the same games. Deploy the Worker first. Then create a Pages project from this repository with the root directory `pages`, the build command `cp -r ../public dist` and the output directory `dist`.

It also runs on any server with Node: `PORT=80 npm start`. The game uses WebSockets, so hosts for static pages alone, such as GitHub Pages, will not work.

## How it is built

There is no build step and no game engine. The browser loads plain JavaScript modules, and all the art and sound is made by code.

```
public/shared/   rules, map data and collision, used by the server and the browser
public/js/       drawing, screens, repairs, sound, network
public/js/art/   the pixel art, as code
src/room.js      one game: roles, phases, bites, votes, wins
src/bots.js      players that fill empty seats
src/worker.js    Cloudflare host, one Durable Object for each room
server/node.js   the same game on plain Node
pages/           an optional second address on Cloudflare Pages
test/            engine tests and a simulator that plays full games
```

The server decides everything that matters, and tells each browser only what its player may know. A browser gets someone else's role only when the rules reveal it: to fellow infected, after a death or a vote, to the seer, and at the end. At night, names and looks are not sent either.

**Change the balance:** every number is in `public/shared/rules.js`.

**Add a map:** copy a file in `public/shared/maps/`, change it, and list it in `index.js` there.

**Test:**

```sh
npm test                      # rules, secrecy, reconnecting, votes
node test/sim.mjs 100 8 ship  # 100 games with 8 bots on the ship
```

## Credits

The fonts are Pixelify Sans, Jersey 10 and Jersey 15, under the SIL Open Font License. Their licenses are in `public/fonts/`.
