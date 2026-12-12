# Catio · Deploy Rush

**[Play in your browser](https://leonardonedavinci.github.io/catio/)** · [GitHub](https://github.com/leonardonedavinci/catio) · [Buy Catio a Treat on Ko-fi](https://ko-fi.com/beatcoden)

[![Catio, a courier cat racing across the rooftops at sunset](assets/cover.png)](https://leonardonedavinci.github.io/catio/)

The game starts in English and supports keyboard and touch controls. Use the UA / EN button on the main menu to switch languages. Your browser remembers your choice.

It's Friday, 5:59 PM. Catio has five parcels to deliver before the weekend. The cache dragon is guarding the last locker.

## Campaign

Select **Campaign** and start on **Sunset Row**. Reach the locker at the end of each route to unlock the next delivery.

| Route | What to try |
| --- | --- |
| 1. Sunset Row | Land on striped awnings to bounce up to the higher rooftops. |
| 2. Sorting Depot | Use the conveyor arrows to time your jumps onto moving platforms. |
| 3. Relay Room | Dash from a gold plate. Your echo holds the bridge open for 2.5 seconds. |
| 4. Cooling Towers | Watch the fans. Hold Jump as an updraft lifts you. |
| 5. Release Line | Power a fan with your echo, then ride it to the upper path. |
| 6. Cache Dragon | Jump over the wave, use the fan, then lure the dragon into your echo. Dash when the shield drops in each phase. Bring the parcel to the locker. |

Each of the first five routes hides a stamped envelope. Collect all five to unlock Catio's striped scarf. You can replay any unlocked route to find a missing stamp. Stamps, unlocked routes and high scores are saved in this browser.

## Controls

| Action      | Keyboard              | Touch                 |
| ----------- | --------------------- | --------------------- |
| Move        | ← → or A D            | Left and right arrows |
| Jump        | Space, W or ↑         | Up arrow              |
| Double jump | Jump again in the air | Tap up again          |
| Dash        | X or Shift            | Lightning bolt        |
| Pause       | P or Esc              | Pause button          |
| Retry       | R                     | Try again after a run |

Hold jump for extra height. Land on a bug or dash through it. Keep collecting bits for a multiplier of up to ×5. Flags save your progress for the rest of that run.

## Race a friend

Choose **Classic** or **Daily** on the main menu. The daily route changes at midnight UTC. After a run, select **Challenge a friend**. Open the link to race a translucent replay of the sender on the same route. A long run can exceed the replay budget, in which case the link still includes the route and score.

For a challenge saved before the repository moved, change `/claudio/` to `/catio/` in its URL. Keep everything after the question mark. Older replays use their original jump and dash timing.

The game stores personal bests and preferences in your browser. The URL carries the score and, when available, a compact sequence of game controls. Scores are self-reported. There are no accounts, analytics, or central leaderboards.

## Run locally

Open `index.html` in a modern browser. All assets are bundled and the game has no build step. The previous `claudio.html` entry redirects to the new page.

- `run.js` implements fixed-step physics, seeded routes, scoring, and replay encoding.
- `campaign.js` defines the six stages, moving platforms, echo switches and dragon fight.
- `art.js` draws the original sprites, title and parallax skyline in Canvas 2D.
- `scenery.js` draws campaign backgrounds, mechanisms, map previews and the ending.
- `game.js` handles input, Web Audio, saved progress, localization and sharing.

Run `node --test` with Node.js 22 to check movement, checkpoints, replay compatibility and automated runs through the entire campaign, the classic course and 31 daily routes.

[Pixelify Sans](https://github.com/google/fonts/tree/main/ofl/pixelifysans) is bundled under the [SIL Open Font License](assets/OFL.txt).
