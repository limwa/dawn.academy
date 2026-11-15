---
'@dawn.academy/compromise-web': minor
'@dawn.academy/compromise-server': minor
'@dawn.academy/compromise': minor
---

Protection against guessing and clutter. A visitor gets 5 wrong PINs a minute and can create 5 polls a minute. A poll that receives 20 wrong PINs in 10 minutes refuses every PIN, the right one included, for the next 10 minutes. Players are told to try again in a few minutes. The management link is never limited. A poll with no activity for 180 days deletes itself, and the management page shows the date. Visitor addresses are only used as rate limit keys and are never stored.
