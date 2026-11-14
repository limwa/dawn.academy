# Responses store availability in the player's local time

Bear Hunt schedules are fixed in UTC, but a player's availability follows their own clock: working hours and sleep stay put when daylight saving starts or ends. So a response stores the player's availability by their local clock together with their time zone, and the UTC slots are derived from it for the date being looked at. Storing UTC slots directly, the obvious choice given that slots are defined in UTC, would make every result silently wrong for players whose clocks change.

## Consequences

- Results are computed for today's date and recompute on their own when any respondent's clocks change. The results view shows the date until which the current schedules are valid.
- Players answer for their whole local day, including times that currently fall on disabled slots, because a clock change moves which local times those are.
- A player who changes time zone keeps their answers where they are on the clock. Only the zone changes.
