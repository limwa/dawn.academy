---
'@dawn.academy/compromise-web': patch
'@dawn.academy/compromise-server': patch
'@dawn.academy/compromise': patch
---

Tighter privacy and limits. Once a poll is closed, no player can read anyone's response, and a player's earlier response is fetched only when they choose to edit it. A visitor over the wrong-PIN limit is refused every PIN, the right one included, for the rest of the minute. A code nobody created and a deleted poll leave the object's storage empty. A response can never be stored with more than 24 rows.
