# dawn.academy

Tools for Whiteout Survival alliances. The language below covers `compromise`, which helps an alliance choose its Bear Hunt schedules.

## Language

### Game

**Alliance**:
A group of at most 100 players in Whiteout Survival who play events together.
_Avoid_: Guild, clan, team

**Bear Hunt**:
A 30-minute alliance event in which players deal damage together, and each player can join at most one of the alliance's two hunts.
_Avoid_: Bear event, bear rally

**BT1** and **BT2**:
The in-game names of an alliance's two Bear Hunts, short for Bear Trap 1 and Bear Trap 2.
_Avoid_: Hunt 1, Hunt 2, first hunt, second hunt

**Bear Hunt schedule**:
One of the two slots selected for an alliance's Bear Hunts.
_Avoid_: Chosen slot, result slot

### Polling

**Poll**:
One alliance's collection of responses, reached through a shared link.
_Avoid_: Survey, vote, form

**Poll creator**:
The person who sets up a poll for their alliance, defining its roster and PIN.
_Avoid_: Owner, admin, leader

**Roster**:
The list of alliance player names a poll creator provides, from which each player picks their own name to respond.
_Avoid_: Member list, player list

**PIN**:
The short numeric code a poll creator chooses, which every player enters to open the poll.
_Avoid_: Password, passcode, access code

**Poll link**:
The short link a poll creator shares with their alliance, which opens the poll once the PIN is entered.
_Avoid_: Invite link, share link

**Management link**:
The secret link only the poll creator keeps, which gives control over the poll.
_Avoid_: Admin link, owner link, edit link

**Slot**:
One of the 288 candidate 30-minute windows in a day, starting every 5 minutes from 00:00 UTC to 23:55 UTC.
_Avoid_: Schedule, option, time window

**Slot rule**:
A poll creator's instruction covering a range of slot start times, which either disables those slots or attaches a slot note to them.
_Avoid_: Restriction, exception, override

**Disabled slot**:
A slot the poll creator has ruled out, which is never selected as a Bear Hunt schedule.
_Avoid_: Blocked slot, excluded slot, unavailable slot

**Slot note**:
A preset remark the poll creator attaches to a slot, telling players that on some days a hunt at that slot starts earlier or later, at a stated time.
_Avoid_: Comment, annotation, warning

**Availability**:
A player's answer for one 30-minute window of their own local day: Always, Usually, or Never. It applies to whichever slot that window falls on at the time.
_Avoid_: Vote, level, preference

**Always**:
The availability of a player who can join every Bear Hunt held at that slot.

**Usually**:
The availability of a player who can join at least 3 of every 4 Bear Hunts held at that slot.
_Avoid_: Sometimes, maybe

**Never**:
The availability of a player who cannot be counted on to join a Bear Hunt held at that slot.

**Expected attendance**:
The number of players a pair of slots is expected to bring to Bear Hunt, counting each Always player as one and each Usually player as half, at whichever of the two slots suits them better.
_Avoid_: Score, turnout, votes

**Flexible player**:
A player who is equally available at both slots of a pair, and so can join either hunt.
_Avoid_: Shared player, floater

**Response**:
The full set of availabilities recorded under one roster name in a poll, given by the player's local clock together with their time zone. Until the poll closes it can be replaced with a new one, but no player can read it back, as anyone with the PIN can pick any name.
_Avoid_: Submission, answer, ballot

**Validity date**:
The date until which a poll's selected Bear Hunt schedules hold, being the earliest day on which any responding player's clocks change.
_Avoid_: Expiry date, deadline
