# @dawn.academy/compromise

## 0.1.0

### Minor Changes

- [`3832037`](https://github.com/limwa/dawn.academy/commit/38320376431be1847b6865df77530a3f640777ec) Thanks [@limwa](https://github.com/limwa)! - Create a real poll: an alliance name, a pasted roster and a PIN produce a poll link and a management link, and the poll link shows the roster as a searchable list. All text now comes from a typed message catalogue.

- [`9610580`](https://github.com/limwa/dawn.academy/commit/9610580f35efbe126c998bbe2c7377159e606331) Thanks [@limwa](https://github.com/limwa)! - Protection against guessing and clutter. A visitor gets 5 wrong PINs a minute and can create 5 polls a minute. A poll that receives 20 wrong PINs in 10 minutes refuses every PIN, the right one included, for the next 10 minutes. Players are told to try again in a few minutes. The management link is never limited. A poll with no activity for 180 days deletes itself, and the management page shows the date. Visitor addresses are only used as rate limit keys and are never stored.

- [`4a97609`](https://github.com/limwa/dawn.academy/commit/4a97609af3b5ddd98d3ded647c2ee43de2b9d1fd) Thanks [@limwa](https://github.com/limwa)! - The poll creator manages a poll from the management link. Rename the alliance, read and change the PIN, add, rename and remove names, open or delete a single response, close the poll to new responses and reopen it, or delete the poll altogether. A closed poll tells players it takes no more responses, and a deleted poll is gone from both links.

- [`1168fe2`](https://github.com/limwa/dawn.academy/commit/1168fe245300ea55e3f80efd1fa782f34b98d2e1) Thanks [@limwa](https://github.com/limwa)! - Players can no longer read a response back. Anyone with the PIN can pick any name, and a response's time zone says roughly where its player lives, so a name that already has a response now offers "Replace it with a new response", which opens an empty form, instead of "Edit the existing response". The server no longer has an endpoint that returns a response to a player; only the poll creator can see responses, from the management link. The privacy page says so in every language.

- [`ba16f22`](https://github.com/limwa/dawn.academy/commit/ba16f22406a85b2fe1e238afe58858d8db6fab64) Thanks [@limwa](https://github.com/limwa)! - Players can respond to a compromise poll. They pick their name, add the stretches of time they are free as a range list, confirm their time zone and submit, and can come back to correct the response. The roster shows who has responded.

- [`274525a`](https://github.com/limwa/dawn.academy/commit/274525a88ae53de1798a85c20eae51ab3d3e1ca3) Thanks [@limwa](https://github.com/limwa)! - Players see the results once the poll creator closes the poll. A player who opens the poll link of a closed poll and enters the PIN sees the same results screen as the poll creator, in their own time first with a switch to UTC. The four groups show counts only: the server sends no names for them. The names with no response yet are still shown, and reopening the poll sends players back to the roster and the input. While the poll is open the results are refused.

- [`9b96621`](https://github.com/limwa/dawn.academy/commit/9b966213e07c34642bc305d2c36dc4659dc5412a) Thanks [@limwa](https://github.com/limwa)! - The poll creator sees results on the management page. The best two Bear Hunt schedules, the expected attendance, an attendance chart for the day, who can come to which hunt, other options, and the names with no response. The management link is the only key that opens it.

- [`e1013f9`](https://github.com/limwa/dawn.academy/commit/e1013f942e5e465f2786e967f8cdc4f1b18db597) Thanks [@limwa](https://github.com/limwa)! - Slot rules: the poll creator adds up to 15 rules over ranges of UTC start times, when creating a poll or later from the management page. A rule disables its slots or attaches a note that a hunt starts earlier or later on some days. Disabled slots are never selected, and players still answer for their whole day. Rows on the input screen show the rule they meet, in the player's own time. The results mark disabled slots and show a note beside a selected schedule that carries one.

### Patch Changes

- [`624510c`](https://github.com/limwa/dawn.academy/commit/624510ccb320d60b550094b1f85846c508508800) Thanks [@limwa](https://github.com/limwa)! - Each slot-rule line under a player's time now says which hunts it is about, by their start times on the clock shown, e.g. "Hunts starting 18:35 – 18:55: On some days, this hunt starts earlier, at 18:30."

- [`948a4f1`](https://github.com/limwa/dawn.academy/commit/948a4f104dce228057646d4e396ec0d0d5ea4955) Thanks [@limwa](https://github.com/limwa)! - Tighter privacy and limits. Once a poll is closed, no player can read anyone's response, and a player's earlier response is fetched only when they choose to edit it. A visitor over the wrong-PIN limit is refused every PIN, the right one included, for the rest of the minute. A code nobody created and a deleted poll leave the object's storage empty. A response can never be stored with more than 24 rows.

- [`4234b63`](https://github.com/limwa/dawn.academy/commit/4234b637550bb8f6dbc12a3f2c8e05800942ee2b) Thanks [@limwa](https://github.com/limwa)! - The times a player enters stay as entered while they edit them. A new time goes at the bottom of the list, wherever it falls in the day, and stretching one time over another no longer deletes the other. Where two times overlap, the one lower in the list counts, and they are merged when the response is saved.
