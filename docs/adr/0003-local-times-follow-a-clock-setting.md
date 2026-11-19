# Local times follow a 12/24-hour setting

compromise shows a player's own local times on the clock they choose, 12-hour or 24-hour. It starts on the clock its browser's first language uses, including the region, and a toggle next to the language switcher changes it. Only a choice is saved on the device, never the guess. UTC times are always on the 24-hour clock, the clock poll creators enter slot rules on. On the 12-hour clock, a time field has a separate AM or PM select, so that the player chooses the half of the day on purpose.

Times used to be on the 24-hour clock everywhere. That kept the page consistent, but players used to the 12-hour clock picked `09` when they meant 9 PM. A hint next to the 24-hour number would not have stopped that, because the mistake is not choosing a half of the day at all.

## Considered Options

- **The browser's own time input.** It follows the phone's 12/24-hour setting, which the page cannot read, but for the same reason the page cannot keep it in step with its other times or with a toggle. It also lets any minute through, not just 5-minute steps, and looks different on every platform.
- **Following the browser's language with no toggle.** A page can only read the language and region, not the phone's setting, so the guess is sometimes wrong, for example for an American who set their phone to 24-hour. Without a toggle they could not fix it.
- **Following the page's language.** The app's languages carry no region, and `en` alone defaults to the 12-hour clock, so British players would get it too. The page's language still writes the AM and PM marker.

## Consequences

- The value of every time field and every stored time stays `HH:MM` on the 24-hour clock. Only what the player reads changes, so the library, the server and stored responses are untouched.
- A page that shows a player's own time and UTC switches between clocks with the "Show UTC" button.
- Arabic on the 12-hour clock writes `ص` and `م`, so its times run right to left. They sit in first-strong isolates, which keep a 24-hour time left to right.
