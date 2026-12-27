# Motion

Transitions play in the text editor when CHROMATIC changes your theme. Turn them on with **CHROMATIC: Toggle Theme Motion** or on the Motion page in Studio.

## What can and cannot animate

Only the code in the text editor can animate. VS Code gives extensions no way to animate the side bar, tabs, line numbers, status bar, or the empty space below the last line. Those parts always change at once. CHROMATIC does not modify VS Code's own files to work around this.

Previews in Studio are smoother than the editor, because Studio is CHROMATIC's own page. Choose **Show as: Text editor effect** to see an approximation of the editor version.

## Editor style

| Style | What you see |
| --- | --- |
| Full reveal (default) | The previous theme's background covers the code and is taken away line by line. |
| Tint | An accent colour passes over the new theme. |
| Subtle tint | The same, fainter. |

Text stays readable throughout. If the two themes differ too much for normal syntax colours, such as light to dark, covered lines briefly use a single text colour. A full reveal needs a previous CHROMATIC theme; coming from another theme, a tint is used.

## Transitions

| Transition | Full reveal |
| --- | --- |
| Fade | The previous theme fades out evenly. |
| Dissolve | Small groups of lines change one after another. |
| Sweep | Wipes from top to bottom. |
| Reverse Sweep | Wipes from bottom to top. |
| Center Out | Splits open from the middle. |
| Converge | Closes in on the middle. |
| Cascade | Blocks of lines change in reading order. |
| Ripple | Spreads outward from the cursor. |
| Prism | Wipes down behind three palette accents. |
| Aurora | A slow, wide wipe with a two-colour glow. |
| Random | A different transition each time. |

Transitions last 120 to 600 ms.

## Accessibility

- `workbench.reduceMotion: on` turns editor transitions off, and `off` allows them.
- With `auto`, VS Code follows your operating system, but extensions cannot read that preference. Editor transitions therefore stay off until you allow them on the Motion page.
- Once Studio is open it can detect the system preference, and CHROMATIC then stops editor transitions if you prefer reduced motion.
- **Always reduce motion** turns off every effect, including previews.
- High-contrast themes never animate.

## When an effect ends early

Typing, scrolling, switching files, pinning the theme, and leaving the window all end it immediately. The theme itself has already been applied. Diff views, notebooks and output panels change without an effect.
