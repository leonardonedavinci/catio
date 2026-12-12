# Catio · Deploy Rush

[![Catio, a courier cat racing across the rooftops at sunset](assets/cover.png)](https://leonardonedavinci.github.io/claudio/)

**[Play in your browser](https://leonardonedavinci.github.io/claudio/)** · [GitHub](https://github.com/leonardonedavinci/claudio) · [Buy Catio a Treat on Ko-fi](https://ko-fi.com/beatcoden)

The game starts in English and supports keyboard and touch controls. Use the UA / EN button on the main menu to switch languages. Your browser remembers your choice.

It's Friday, 5:59 PM. Catio, a tiny courier cat, has one last deploy to deliver before the weekend. Collect bits, squash bugs, and beat the cache dragon in three hits.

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

Choose the classic course or the daily route, which changes at midnight UTC. After a run, select **Challenge a friend**. Open the link to race a translucent replay of the sender on the same route. A long run can exceed the replay budget, in which case the link still includes the route and score.

The game stores personal bests and preferences in your browser. The URL carries the score and, when available, a compact sequence of game controls. Scores are self-reported. There are no accounts, analytics, or central leaderboards.

## Run locally

Open `index.html` in a modern browser. All assets are bundled and the game has no build step. The previous `claudio.html` entry redirects to the new page.

- `run.js` implements fixed-step physics, seeded routes, scoring, and replay encoding.
- `art.js` draws the original sprites, title and parallax skyline in Canvas 2D.
- `game.js` handles input, Web Audio, localization and sharing.

Run `node --test` with Node.js 22 to check movement, checkpoints, replay validation and automated runs through the classic course and 31 daily routes.

[Pixelify Sans](https://github.com/google/fonts/tree/main/ofl/pixelifysans) is bundled under the [SIL Open Font License](assets/OFL.txt).
