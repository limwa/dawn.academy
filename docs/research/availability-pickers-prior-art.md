# Prior art: full-day availability pickers on a phone

Research for [issue #5](https://github.com/limwa/dawn.academy/issues/5), a child of the map in [issue #3](https://github.com/limwa/dawn.academy/issues/3). Researched on 2026-11-14.

**Question.** What existing interaction patterns let a person mark availability across a whole day at fine resolution on a phone, and which of them extend to three levels (Always, Usually, Never)?

This file reports patterns and trade-offs. It does not design the UI and does not pick a winner.

## How to read this

- **Vocabulary** follows the map's Notes: a _slot_ is one of 288 candidate 30-minute windows starting every 5 minutes UTC, and an _availability_ is Always, Usually or Never per slot. `GLOSSARY.md` did not exist in the worktree when this was written.
- **Sourced** statements cite the tool's own docs or source code. Code links are permalinks to the commit that was read.
- **Analysis** paragraphs are this report's own reasoning, and are labelled as such.
- Quotation marks are used only for text read directly in source code or raw HTML. Help-centre pages were read through a summarising fetcher, so they are paraphrased.
- "No evidence found" means no primary source was found, not that the thing doesn't exist.

## Summary table

| Pattern | Examples | Resolution seen | Touch gesture | Levels beyond two | Midnight |
| --- | --- | --- | --- | --- | --- |
| A. Paint a grid by dragging | When2meet, Crab Fit, Timeful, react-schedule-selector | 15, 30 or 60 min cells | Press and drag, page scroll disabled on the grid | Timeful: a mode toggle picks which level the drag paints | Grid is linear per day; Timeful splits a cross-midnight day into two columns |
| B. List of start/end ranges | Cal.com, Calendly, Google Calendar working hours | 15 min options, or free text | Taps on selects or time inputs, no drag | None found (ranges are binary) | End must be after start; cross-midnight is entered as two ranges |
| C. Vote per discrete option | Doodle, Rallly | One control per proposed option | Tap to cycle, or a segmented control | Native: yes / if need be / no | Not applicable (options are pre-defined) |
| D. Drag on a calendar day view | Apple Calendar, Google Calendar | Not documented | Tap an empty time to create, hold an existing block to move or resize | None (an event exists or not) | No evidence found |
| E. Range slider with two handles | Crab Fit's event time range | 1 hour steps (25 stops) | Drag a handle | None | Crab Fit's wraps: start after end draws two segments |
| F. Circular (dial) range slider | Apple Health sleep schedule | Not documented | Drag either end of an arc | None | Native: the domain is a circle |

## A. Paint a grid by dragging

The When2meet family. Time runs down the page in fixed cells, and the person drags across cells to mark them.

### How it works on touch

- **Crab Fit** (open source). Each cell handles `onPointerDown` and `onPointerEnter`, and sets `touchAction: 'none'` so the browser doesn't scroll while a finger is on the grid. The first cell decides the mode: starting on a selected cell removes, starting on an empty cell adds. The selection is the rectangle between the start cell and the current cell, so a diagonal drag paints several days at once. Cells are 15 minutes. Buttons above the grid select all cells, select none, and invert the selection. Source: [`AvailabilityEditor.tsx` L124-L167](https://github.com/GRA0007/crab.fit/blob/628f9eefc300bf1ed3d6cc3323332c2ed9b8a350/frontend/src/components/AvailabilityEditor/AvailabilityEditor.tsx#L124-L167), [buttons at L64-L68](https://github.com/GRA0007/crab.fit/blob/628f9eefc300bf1ed3d6cc3323332c2ed9b8a350/frontend/src/components/AvailabilityEditor/AvailabilityEditor.tsx#L64-L68).
- **Timeful** (open source, formerly schej.it). It listens for `touchstart`, `touchmove` and `touchend` on the grid and calls `preventDefault()` when a drag starts, with the comment "Prevent scroll". The same add-or-remove rule applies, decided by the first cell. On a phone it shows fewer day columns per page (`mobileNumDays`), and its phone hint texts begin with or include "Tap and drag". The cell size comes from the event's `timeIncrement`, which is 15, 30 or 60 minutes and defaults to 15. Source: [`ScheduleOverlap.vue` startDrag L3936-L3959](https://github.com/schej-it/timeful.app/blob/743f3c6f1e29d068f29fc8417479f6278478abcd/frontend/src/components/schedule_overlap/ScheduleOverlap.vue#L3936-L3959), [listeners L4596-L4598](https://github.com/schej-it/timeful.app/blob/743f3c6f1e29d068f29fc8417479f6278478abcd/frontend/src/components/schedule_overlap/ScheduleOverlap.vue#L4596-L4598), [increment L1972](https://github.com/schej-it/timeful.app/blob/743f3c6f1e29d068f29fc8417479f6278478abcd/frontend/src/components/schedule_overlap/ScheduleOverlap.vue#L1972), [durations in `constants.js` L53-L57](https://github.com/schej-it/timeful.app/blob/743f3c6f1e29d068f29fc8417479f6278478abcd/frontend/src/constants.js#L53-L57).
- **react-schedule-selector** (open source component). The grid has `touch-action: none`, and each cell gets a non-passive `touchmove` listener that calls `preventDefault()`. Because touch events keep firing on the element where the touch started, it finds the cell under the finger with `document.elementFromPoint`. It offers two selection schemes: `square` (a rectangle, the default) and `linear` (everything in time order between the start and end cells, across days). Cells per hour are set by `hourlyChunks`, default 1. Source: [`ScheduleSelector.tsx` L34](https://github.com/bibekg/react-schedule-selector/blob/25eeec372fb8675a4ffcff7af14d8f95751fb16e/src/lib/ScheduleSelector.tsx#L34), [L190-L220](https://github.com/bibekg/react-schedule-selector/blob/25eeec372fb8675a4ffcff7af14d8f95751fb16e/src/lib/ScheduleSelector.tsx#L190-L220), [`linear.ts`](https://github.com/bibekg/react-schedule-selector/blob/25eeec372fb8675a4ffcff7af14d8f95751fb16e/src/lib/selection-schemes/linear.ts).
- **When2meet** (closed source). Only the home page was read. Its date-picking calendar binds `ontouchstart` and `ontouchmove` handlers that call `preventDefault()`, and its hint reads "Click and drag dates to choose possibilities." Source: raw HTML of <https://www.when2meet.com/>, fetched 2026-11-14. The availability grid sits behind an event link and was **not verified**.
- **LettuceMeet** (closed source). **No evidence found**: the site is a client-rendered app and exposes no docs.

### Second and third level

- **Timeful has two positive levels.** A two-option slide toggle, labelled "Available" and "If needed", sets a mode. The drag then paints that level. The two levels are exclusive per cell: painting "Available" removes the cell from the "if needed" set, and the reverse. A drag that starts on a cell already at the current mode's level clears both levels from the dragged cells. On phones the toggle is pinned to the bottom of the screen while editing. Source: [`AvailabilityTypeToggle.vue`](https://github.com/schej-it/timeful.app/blob/743f3c6f1e29d068f29fc8417479f6278478abcd/frontend/src/components/schedule_overlap/AvailabilityTypeToggle.vue), [paint logic L3737-L3758](https://github.com/schej-it/timeful.app/blob/743f3c6f1e29d068f29fc8417479f6278478abcd/frontend/src/components/schedule_overlap/ScheduleOverlap.vue#L3737-L3758), [phone toggle L899-L909](https://github.com/schej-it/timeful.app/blob/743f3c6f1e29d068f29fc8417479f6278478abcd/frontend/src/components/schedule_overlap/ScheduleOverlap.vue#L899-L909).
- **Crab Fit is binary.** A request for more levels ([issue #307](https://github.com/GRA0007/crab.fit/issues/307)) notes that an earlier request was closed as adding too much complexity. A fork, Star Fit, scores each cell 0 to 5 instead.
- **react-schedule-selector is binary.** Its value is a list of selected dates.
- **Analysis.** The paint-with-a-brush model generalises to any number of levels, because the level is chosen outside the gesture. The cost is a mode: the person has to notice which brush is active, and "drag over a painted cell" has to mean something for each pair of brush and existing level. Timeful resolves that with "first cell decides add or remove".

### Midnight

- A grid is a line from the day's first row to its last. None of the tools read lets one drag continue past the bottom of a column into the next day's top, except react-schedule-selector's `linear` scheme, which selects in time order across day columns.
- Timeful handles an event whose daily window crosses local midnight by splitting that date into two day columns. Source: [`ScheduleOverlap.vue` L1497-L1516](https://github.com/schej-it/timeful.app/blob/743f3c6f1e29d068f29fc8417479f6278478abcd/frontend/src/components/schedule_overlap/ScheduleOverlap.vue#L1497-L1516).
- **Analysis.** A single 24-hour column has no seam problem inside the day, but a free range such as 22:00 to 02:00 is two separate strokes, one at each end of the column.

### Known usability problems

- **Scroll conflict.** All three open-source grids disable page scrolling over the grid so that a drag paints. A full day at 15-minute cells is 96 rows, taller than a phone screen, so the person has to scroll from outside the grid. This is visible in the source above; no usability study of it was found.
- **Target size.** NN/g recommends touch targets of at least 1 cm by 1 cm, citing Parhi, Karlson and Bederson (2006), and says crowded targets cause slips onto the neighbour. Source: [NN/g, Touch Targets on Touchscreens](https://www.nngroup.com/articles/touch-target-size/). **Analysis:** 288 rows at 1 cm each is 2.88 m of scrolling, so a grid at slot resolution cannot meet that size. Grids in the wild use 15 to 60 minute cells.
- **Dragging is not accessible on its own.** WCAG 2.2 success criterion 2.5.7 (level AA) requires that anything done by dragging can also be done with a single pointer without dragging, for example by tapping two points. Source: [Understanding SC 2.5.7 Dragging Movements](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html).
- A competitor's blog claims When2meet's phone page is the desktop grid scaled down and is fiddly to paint ([Carly](https://www.usecarly.com/blog/how-to-use-when2meet/)). This is a vendor's opinion, not a primary source.

## B. List of start/end ranges

The booking-tool pattern. The person adds rows, each with a start time and an end time.

### How it works on touch

- **Cal.com** (open source). Each weekday has a toggle and one or more ranges. Each range is two selects. Options step by 15 minutes by default (`NEXT_PUBLIC_AVAILABILITY_SCHEDULE_INTERVAL`), and the select also parses a typed time that is not among its options. A "+" adds another range to the day, and a copy button copies a day's ranges to other days. Source: [`ScheduleComponent.tsx` L568-L594](https://github.com/calcom/cal.com/blob/ae027bb70e694e2d2c44569f398d6cbcee0389b1/packages/features/schedules/components/ScheduleComponent.tsx#L568-L594), [Cal.com help: Availabilities](https://cal.com/help/availabilities).
- **Calendly** (closed source). In List view, each day has time blocks with a start and end, "+" adds a block, "x" removes one. Date-specific hours override the weekly pattern. Source: [Calendly help: How to set your availability](https://calendly.com/help/how-to-set-your-availability).
- **Google Calendar working hours.** The help page directs people to a desktop browser to set working hours, and says the start time must be before the end time. Source: [Google Calendar help](https://support.google.com/calendar/answer/7638168).
- No dragging is involved, so the pattern already satisfies WCAG 2.5.7.
- **Native time inputs.** `<input type="time">` takes a `step` in seconds (default 60), so `step="300"` asks for 5-minute values. The picker's look depends on the browser and OS. Source: [MDN, `<input type="time">`](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input/time). Whether mobile pickers actually snap to the step was **not verified**.

### Second and third level

- **No evidence found** of a range-list editor with levels. Cal.com, Calendly and Google model a range as available or not.
- **Analysis.** A level can attach to a whole range (one extra control per row). That makes the number of controls scale with the number of ranges a person has, not with 288. It also creates a new case that grids don't have: two ranges with different levels that overlap.

### Midnight

- **Cal.com** builds options from start of day to end of day and adds a final 23:59 option, with the code comment "allow 23:59". A range cannot end on the next day. Source: [same file, L574-L594](https://github.com/calcom/cal.com/blob/ae027bb70e694e2d2c44569f398d6cbcee0389b1/packages/features/schedules/components/ScheduleComponent.tsx#L574-L594).
- **Calendly** staff state on its community forum that bookings crossing midnight are not supported, and that availability can run up to midnight and start at midnight but not through it. Users work around it with two blocks. Source: [Calendly community thread](https://community.calendly.com/how-do-i-40/calendly-meetings-past-midnight-e-g-11pm-1pm-1782).
- **The web platform allows it.** MDN documents that time values are periodic, and that a `min` later than `max` on a time input means a range that wraps past midnight. Source: MDN, as above.

### Known usability problems

- Entering a cross-midnight range as two rows is the recurring complaint in the Calendly thread above.
- The person gets no picture of the day unless the tool draws one separately. **Analysis**, not sourced.
- No published usability study comparing range lists with grids for availability was found.

## C. Vote per discrete option

The Doodle pattern. The organiser proposes a short list of options, and each participant answers each one.

### How it works on touch, and levels

- **Doodle** has three levels built in. One click on an option's box means yes, two clicks mean "if need be" (the box turns yellow), and leaving it unmarked means no. Source: [Doodle help: How do I participate in a group poll](https://help.doodle.com/en/articles/9457279-how-do-i-participate-in-a-group-poll), [How do I vote if-need-be](https://help.doodle.com/en/articles/9457276-how-do-i-vote-if-need-be-in-a-group-poll).
- **Rallly** (open source) has the same three levels and ships two controls for them:
  - a single button that cycles yes, if need be, no on each tap. Source: [`toggleVote`](https://github.com/lukevella/rallly/blob/a7f829b4d9d1e458e87f11b841951e9a67b821f8/apps/web/src/features/poll/components/vote-selector.tsx#L30-L39), [`nextVote`](https://github.com/lukevella/rallly/blob/a7f829b4d9d1e458e87f11b841951e9a67b821f8/apps/web/src/features/poll/invite/utils.ts#L187-L200).
  - a segmented control with one segment per level, sized 44 px (`h-11`, `w-11`) below the `sm` breakpoint, with the comment "Touch-sized below sm". Source: [`vote-segmented-control.tsx`](https://github.com/lukevella/rallly/blob/a7f829b4d9d1e458e87f11b841951e9a67b821f8/apps/web/src/features/poll/components/vote-segmented-control.tsx).

### Midnight

Not applicable. Options are fixed by the organiser, so the participant never enters a range.

### Known usability problems

- **It does not scale to ranges.** One control per option is the "288 controls" case the ticket rules out. It is listed here for how it handles levels, not for range entry.
- **Tap-to-cycle hides the third level.** Doodle needs a help article to explain the second click. With a cycle, reaching the last level takes two taps and overshooting takes a full lap. **Analysis**, drawn from the mechanics above.
- A third-party accessibility review reports that Doodle's "if need be" state has no audio cue for screen readers ([DLF wiki](https://wiki.diglib.org/Doodle.com_Accessibility)). Secondary source.

## D. Drag on a calendar day view

Calendar apps let a person create a block on a day timeline and then stretch it.

- **Google Calendar (Android).** An event can be created by tapping an empty time slot on the grid, and an existing event can be dragged to a new time. Source: [Google Calendar help: Create an event](https://support.google.com/calendar/answer/72143?co=GENIE.Platform%3DAndroid). Dragging to set duration is not documented there.
- **Apple Calendar (iPhone).** An older version of the iPhone User Guide (iOS 12) says to touch and hold an event in Day view, then drag it or adjust its grab points. Source: [iPhone User Guide, iOS 12](https://support.apple.com/en-asia/guide/iphone/create-and-edit-events-iph3d110f84/12.0), as reported by a search result summary; the page itself was not read. The current guide's text could not be retrieved, so current behaviour is **not verified**.
- **Snap increment** while dragging: **no evidence found** in either vendor's docs.
- **Levels:** none. A block exists or it doesn't. **Analysis:** a block could carry a level as a property, as a range row could in pattern B.
- **Midnight:** **no evidence found** in docs for dragging a block across the day boundary.
- **Known problems.** Touch-and-hold is a hidden gesture, and it exists because a plain drag on the timeline has to stay free for scrolling. That is the opposite trade to pattern A, which gives the drag to painting and loses scrolling. **Analysis**; no study found.

## E. Range slider with two handles

- **Crab Fit** uses a horizontal two-handle slider for the event's daily time range (set by the event creator, not for availability). It has 25 stops, one per hour from 0 to 24. Handles respond to `onTouchMove`, and to arrow keys. Source: [`TimeRangeField.tsx` L83-L140](https://github.com/GRA0007/crab.fit/blob/628f9eefc300bf1ed3d6cc3323332c2ed9b8a350/frontend/src/components/TimeRangeField/TimeRangeField.tsx#L83-L140).
- **Midnight.** When the start handle is to the right of the end handle, the component draws two filled segments, one from start to 24 and one from 0 to end. So a linear slider can express one wrapping range. Source: [same file, L42-L50](https://github.com/GRA0007/crab.fit/blob/628f9eefc300bf1ed3d6cc3323332c2ed9b8a350/frontend/src/components/TimeRangeField/TimeRangeField.tsx#L42-L50).
- **Levels:** none. **Several ranges:** one slider holds one range.
- **Known problems.** NN/g says sliders suit approximate values, and that the wider or denser the range, the harder a precise value is to select. It ties this to the steering law, notes that people nudge the thumb as they lift their finger, and that a finger hides labels placed below the control. Its suggested alternative for precise values is tapping or typing. Source: [NN/g, Slider Design: Rules of Thumb](https://www.nngroup.com/articles/gui-slider-controls/). WCAG 2.5.7 also applies: a slider needs a non-drag way to set its value.
- **Analysis.** On a 360 px wide phone, a full-day slider with 288 stops gives about 1.25 px per stop. Crab Fit's 25 stops give about 14 px per stop.

## F. Circular (dial) range slider

- **Apple Health sleep schedule.** The person drags a curved slider to set Bedtime and Wake Up, and the slider changes colour when the range is shorter than the sleep goal. A schedule applies to chosen "Days Active". Source: [Apple Support: Track your sleep on Apple Watch and use Sleep on iPhone](https://support.apple.com/108906).
- **Midnight.** A dial has no seam, so a range that crosses midnight is the ordinary case. A sleep schedule is exactly such a range.
- **Levels:** none. **Several ranges:** one arc per schedule. No evidence found of a dial holding several arcs.
- **Snap increment:** not stated in Apple's page.
- **Known problems.** It is a slider, so NN/g's precision findings and WCAG 2.5.7 apply. **Analysis:** a 24-hour dial with 288 stops has 1.25° per stop; a 12-hour dial doubles that but shows only half the day at once.

## Mapping free ranges onto slot starts

Everything in this section is **analysis**. None of the tools read has overlapping candidates, so none of them faces this directly.

A player thinks "I am free from 18:00 to 20:30". A slot is a 30-minute hunt named by its start. There are two ways to read a mark on screen:

1. **The mark is free time.** A slot is available when the whole 30-minute hunt fits inside free time. Free from 18:00 to 20:30 gives slot starts 18:00 to 20:00 inclusive, which is 25 slots. The last half hour of the free range contains no slot start.
2. **The mark is a slot start.** Marking 18:00 to 20:30 means hunts may start anywhere in that span, so the last hunt runs until 21:00.

The two readings differ by 30 minutes at the end of every range, and a player who means one while the tool assumes the other gets a wrong response without noticing. How each pattern meets this:

- **A, grid.** A cell's visible height suggests duration, so painted cells read as free time (reading 1). Cells are coarser than slots: a 15-minute cell covers three slot starts and a 30-minute cell covers six. Under reading 1, free time made of 15-minute cells still yields 5-minute slot starts, but range edges can only sit on quarter hours. A range shorter than 30 minutes yields no slots at all, which a grid would still show as painted.
- **B, range list.** Start and end times are explicit, and typed or stepped inputs reach 5-minute edges exactly. The words "from" and "to" read as free time (reading 1). The end time a player types is 30 minutes after the last slot start it produces.
- **C, per-option vote.** An option is a slot, so no mapping is needed, but there are 288 of them.
- **D, calendar blocks.** Same as the grid: a block shows duration, so it reads as free time. Edge precision depends on the snap increment.
- **E and F, sliders.** A handle is a single instant, so either reading is possible and the label has to say which. Precision is the limit: 288 stops don't fit a phone-width track or a dial.

Points that apply to every pattern:

- **Three levels at range edges.** Under reading 1, a slot can straddle an Always range and an adjacent Usually range. None of the tools has this case, because their cells don't overlap. What such a slot's availability is stays an open question for the spec.
- **Unmarked time.** In every binary tool, unmarked means unavailable. With three levels, either Never is the unmarked default and two levels are painted (Timeful's model), or all three are explicit.
- **The day is a circle.** The response covers one recurring 24-hour day, and the 23:55 UTC slot wraps past midnight. A player's local day is the UTC day rotated by their offset, so the seam of a linear control (a grid column, a slider track) falls at local midnight while the storage seam is at UTC midnight. Pattern F has no seam, and two linear controls express a wrapped range anyway: Crab Fit's slider (start handle past the end handle) and the wrapping time range MDN documents. Patterns A and B represent a cross-midnight range as two pieces. For pattern D, no evidence was found.
- **Local 5-minute marks line up with UTC ones** as long as the player's UTC offset is a multiple of 5 minutes. This was not checked against the time zone database.

## Not verified

- When2meet's availability grid on a phone (only its home page was read).
- LettuceMeet (no readable docs or source).
- Apple Calendar's current gestures for creating and resizing an event.
- Snap increments of Apple's and Google's calendar drags and of Apple's sleep dial.
- Whether mobile browsers' native time pickers honour `step="300"`.
- Material Design's time picker guidelines and UIKit's `UIDatePicker.minuteInterval` docs, whose pages could not be retrieved.
- **Resolution, in short.** No grid or slider read goes finer than 15 minutes. Only typed or stepped start/end inputs (pattern B) reach 5-minute edges.
- **Screenshots.** None were captured. The closed-source tools' editors sit behind sign-in or event links. One public image of a multi-level grid is in [Crab Fit issue #307](https://github.com/GRA0007/crab.fit/issues/307) (the Star Fit fork).
- No published usability study was found that compares these patterns for availability entry. The usability evidence here is general (touch target size, sliders, dragging), not specific to availability pickers.

## Sources

Source code, read at these commits:

- Crab Fit: <https://github.com/GRA0007/crab.fit> at `628f9ee`
- Timeful: <https://github.com/schej-it/timeful.app> at `743f3c6`
- react-schedule-selector: <https://github.com/bibekg/react-schedule-selector> at `25eeec3`
- Rallly: <https://github.com/lukevella/rallly> at `a7f829b`
- Cal.com: <https://github.com/calcom/cal.com> at `ae027bb`

Vendor docs:

- <https://www.when2meet.com/> (raw HTML)
- <https://cal.com/help/availabilities>
- <https://calendly.com/help/how-to-set-your-availability>
- <https://community.calendly.com/how-do-i-40/calendly-meetings-past-midnight-e-g-11pm-1pm-1782>
- <https://help.doodle.com/en/articles/9457279-how-do-i-participate-in-a-group-poll>
- <https://help.doodle.com/en/articles/9457276-how-do-i-vote-if-need-be-in-a-group-poll>
- <https://support.google.com/calendar/answer/7638168>
- <https://support.google.com/calendar/answer/72143?co=GENIE.Platform%3DAndroid>
- <https://support.apple.com/108906>
- <https://support.apple.com/en-asia/guide/iphone/create-and-edit-events-iph3d110f84/12.0>

Standards and usability research:

- <https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html>
- <https://www.nngroup.com/articles/touch-target-size/>
- <https://www.nngroup.com/articles/gui-slider-controls/>
- <https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input/time>
