# Daily Monster

Eight iPhone widgets that share one monster, and a browser playground to try them in: https://daily-monster.vercel.app

| Widget | What it does |
| --- | --- |
| Stair Steps | Climb ten stairs to a daily step goal |
| Wave Water | The sea rises with every glass |
| Star Sleep | One star for each hour slept |
| Mood Monster | Five moods, each with its own weather |
| Snack Stack | Calories against a goal, stacked as pancakes |
| Deep Focus | A focus timer that dives to the sea floor |
| Habit Garden | Each habit you tick grows a flower |
| To-do Receipt | A to-do list printed as a bill |

Each folder in `widgets/` holds the code that runs on the phone, in the Claude app. The playground runs those same files.
`src/engine.js` lays their tree out by SwiftUI's rules and draws it with HTML and SVG.

## Run it

```bash
npm install
npm run dev
```

Then open http://localhost:4173.

## Link to one widget, or embed it

`/?widget=water&size=large&mode=dark` opens one widget. Add `&embed` for the widget alone on a transparent page:

```html
<iframe src="https://daily-monster.vercel.app/?widget=water&size=medium&mode=light&embed" width="342" height="162" style="border:0" title="Wave Water widget"></iframe>
```

- `widget`: steps, water, sleep, mood, calories, focus, habits, todo
- `size`: small (162x162), medium (342x162), large (342x358), extraLarge (342x554), extraWide (742x358), lock
- `mode`: light, dark

## Credits

Icons: [Phosphor](https://phosphoricons.com) (MIT). Type: [Nunito](https://fonts.google.com/specimen/Nunito) (OFL).
