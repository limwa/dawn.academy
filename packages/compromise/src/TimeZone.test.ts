import { describe, expect, it } from 'vitest';

import type { Availability, Row } from './Availability.js';
import {
  isTimeZone,
  LOOKAHEAD_DAYS,
  nextClockChange,
  nextZoneClockChange,
  utcOffsetMinutes,
  utcSlotAvailability,
} from './TimeZone.js';

const WINTER = new Date('2026-01-15T12:00:00Z');
const SUMMER = new Date('2026-07-15T12:00:00Z');

const hhmm = (i: number): string =>
  `${String(Math.floor((i * 5) / 60)).padStart(2, '0')}:${String((i * 5) % 60).padStart(2, '0')}`;

/** The UTC start times of the slots at `availability`, collapsed into `from-to` runs (both ends included). */
const runs = (
  slots: ReadonlyArray<Availability>,
  availability: Availability,
): ReadonlyArray<string> => {
  const out: string[] = [];
  let i = 0;
  while (i < slots.length) {
    if (slots[i] !== availability) {
      i++;
      continue;
    }
    let j = i;
    while (j + 1 < slots.length && slots[j + 1] === availability) j++;
    out.push(i === j ? hhmm(i) : `${hhmm(i)}-${hhmm(j)}`);
    i = j + 1;
  }
  return out;
};

/** Free 18:00 to 20:30 local, Always: hunts may start 18:00 to 20:00 local. */
const evening: ReadonlyArray<Row> = [{ from: '18:00', to: '20:30', availability: 'always' }];

describe('utcSlotAvailability', () => {
  it('returns one availability for each of the 288 UTC slots', () => {
    expect(utcSlotAvailability(evening, 'UTC', WINTER)).toHaveLength(288);
  });

  it('keeps the local answer as it is for UTC', () => {
    const slots = utcSlotAvailability(evening, 'UTC', WINTER);

    expect(runs(slots, 'always')).toEqual(['18:00-20:00']);
    expect(runs(slots, 'usually')).toEqual([]);
  });

  it('shifts the local answer by the zone offset', () => {
    const slots = utcSlotAvailability(evening, 'Asia/Tokyo', WINTER);

    // Tokyo is UTC+9: 18:00 to 20:00 local starts are 09:00 to 11:00 UTC.
    expect(runs(slots, 'always')).toEqual(['09:00-11:00']);
  });

  it('wraps across UTC midnight in both directions', () => {
    const east = utcSlotAvailability(evening, 'Pacific/Auckland', WINTER); // UTC+13 in January
    const west = utcSlotAvailability(evening, 'Pacific/Honolulu', WINTER); // UTC-10

    expect(runs(east, 'always')).toEqual(['05:00-07:00']);
    expect(runs(west, 'always')).toEqual(['04:00-06:00']);

    const late: ReadonlyArray<Row> = [{ from: '22:00', to: '02:00', availability: 'usually' }];
    // Honolulu 22:00 to 01:30 local starts are 08:00 to 11:30 UTC.
    expect(runs(utcSlotAvailability(late, 'Pacific/Honolulu', WINTER), 'usually')).toEqual([
      '08:00-11:30',
    ]);
    // Auckland 22:00 local is 09:00 UTC; a start at 01:30 local is 12:30 UTC the day before.
    expect(runs(utcSlotAvailability(late, 'Pacific/Auckland', WINTER), 'usually')).toEqual([
      '09:00-12:30',
    ]);
    // New York 22:00 to 01:30 local starts are 03:00 to 06:30 UTC (UTC-5).
    expect(runs(utcSlotAvailability(late, 'America/New_York', WINTER), 'usually')).toEqual([
      '03:00-06:30',
    ]);
  });

  it('keeps Always and Usually apart', () => {
    const rows: ReadonlyArray<Row> = [
      { from: '18:00', to: '19:00', availability: 'always' },
      { from: '19:00', to: '20:30', availability: 'usually' },
    ];
    const slots = utcSlotAvailability(rows, 'Asia/Tokyo', WINTER);

    expect(runs(slots, 'always')).toEqual(['09:00-09:30']);
    expect(runs(slots, 'usually')).toEqual(['09:35-11:00']);
  });

  describe('daylight saving', () => {
    it('maps the same local answer to different UTC slots in summer and winter', () => {
      const winter = utcSlotAvailability(evening, 'Europe/Lisbon', WINTER);
      const summer = utcSlotAvailability(evening, 'Europe/Lisbon', SUMMER);

      // Lisbon is UTC+0 in winter and UTC+1 in summer.
      expect(runs(winter, 'always')).toEqual(['18:00-20:00']);
      expect(runs(summer, 'always')).toEqual(['17:00-19:00']);
    });

    it('does the same for the other hemisphere, the other way round', () => {
      expect(runs(utcSlotAvailability(evening, 'Australia/Sydney', WINTER), 'always')).toEqual([
        '07:00-09:00', // UTC+11
      ]);
      expect(runs(utcSlotAvailability(evening, 'Australia/Sydney', SUMMER), 'always')).toEqual([
        '08:00-10:00', // UTC+10
      ]);
    });

    it('gives the same slots in summer and winter for a zone without daylight saving', () => {
      const winter = utcSlotAvailability(evening, 'Asia/Tokyo', WINTER);
      const summer = utcSlotAvailability(evening, 'Asia/Tokyo', SUMMER);

      expect(summer).toEqual(winter);
    });

    it('moves a zone whose clocks change by 30 minutes', () => {
      // Lord Howe is UTC+10:30 in winter and UTC+11 in summer (January).
      expect(runs(utcSlotAvailability(evening, 'Australia/Lord_Howe', SUMMER), 'always')).toEqual([
        '07:30-09:30',
      ]);
      expect(runs(utcSlotAvailability(evening, 'Australia/Lord_Howe', WINTER), 'always')).toEqual([
        '07:00-09:00',
      ]);
    });
  });

  describe('offsets that are not whole hours', () => {
    it('maps a 30-minute offset exactly onto slots', () => {
      const slots = utcSlotAvailability(evening, 'Asia/Kolkata', WINTER); // UTC+5:30

      expect(runs(slots, 'always')).toEqual(['12:30-14:30']);
    });

    it('maps a 45-minute offset exactly onto slots', () => {
      const slots = utcSlotAvailability(evening, 'Asia/Kathmandu', WINTER); // UTC+5:45

      expect(runs(slots, 'always')).toEqual(['12:15-14:15']);
    });

    it('maps a negative 30-minute offset exactly onto slots', () => {
      const slots = utcSlotAvailability(evening, 'America/St_Johns', WINTER); // UTC-3:30

      expect(runs(slots, 'always')).toEqual(['21:30-23:30']);
    });

    it('maps 45-minute offsets with daylight saving exactly onto slots', () => {
      // Chatham is UTC+12:45 in winter (July) and UTC+13:45 in summer (January).
      expect(runs(utcSlotAvailability(evening, 'Pacific/Chatham', SUMMER), 'always')).toEqual([
        '05:15-07:15',
      ]);
      expect(runs(utcSlotAvailability(evening, 'Pacific/Chatham', WINTER), 'always')).toEqual([
        '04:15-06:15',
      ]);
    });
  });

  describe('on the day of a clock change', () => {
    // Free 01:00 to 04:00 local, Always, so hunts may start 01:00 to 03:30 local.
    const night: ReadonlyArray<Row> = [{ from: '01:00', to: '04:00', availability: 'always' }];

    it('uses the old offset before the change and the new one after it, going forward', () => {
      // Lisbon, 2026-03-29: at 01:00 UTC clocks go from 01:00 to 02:00 (UTC+0 to UTC+1).
      const slots = utcSlotAvailability(night, 'Europe/Lisbon', new Date('2026-03-29T00:00:00Z'));

      // Before 01:00 UTC the local time is 00:xx, before the free time: never.
      // From 01:00 UTC it is 02:00 local; 03:30 local, the last start, is 02:30 UTC.
      expect(runs(slots, 'always')).toEqual(['01:00-02:30']);
    });

    it('ignores the local times that are skipped when clocks go forward', () => {
      // Free only 01:00 to 02:00 local: that hour does not exist on 2026-03-29 in Lisbon.
      const skipped: ReadonlyArray<Row> = [{ from: '00:00', to: '02:00', availability: 'always' }];
      const slots = utcSlotAvailability(skipped, 'Europe/Lisbon', new Date('2026-03-29T00:00:00Z'));

      // The slot at 00:30 UTC (00:30 to 01:00 local) is fully free; the slot at 00:35 UTC
      // runs into 02:00 local, which is not free, so it is never. From 23:00 UTC it is
      // 00:00 local of the next day, free again.
      expect(runs(slots, 'always')).toEqual(['00:00-00:30', '23:00-23:55']);
    });

    it('counts free time that runs across the skipped hour as continuous', () => {
      const across: ReadonlyArray<Row> = [{ from: '00:30', to: '03:00', availability: 'always' }];
      const slots = utcSlotAvailability(across, 'Europe/Lisbon', new Date('2026-03-29T00:00:00Z'));

      // 00:30 local is 00:30 UTC; the last start whose 30 minutes fit before 03:00 local is
      // 02:30 local, which is 01:30 UTC. The slot at 00:45 UTC spans the change and is fully
      // free. From 23:30 UTC it is 00:30 local of the next day, free again.
      expect(runs(slots, 'always')).toEqual(['00:30-01:30', '23:30-23:55']);
    });

    it('answers from the cells on both sides when clocks go back', () => {
      // Lisbon, 2026-10-25: at 01:00 UTC clocks go from 02:00 back to 01:00 (UTC+1 to UTC+0).
      const slots = utcSlotAvailability(night, 'Europe/Lisbon', new Date('2026-10-25T00:00:00Z'));

      // 00:00 UTC is 01:00 local. The hour from 01:00 to 02:00 local happens twice, with the
      // same answer both times, so the slot at 00:45 UTC (01:45 to 01:55 local, then 01:00
      // to 01:10) stays Always. Free until 04:00 local = 04:00 UTC, so the last start is 03:30.
      expect(runs(slots, 'always')).toEqual(['00:00-03:30']);
    });

    it('is Never for a slot spanning the change when one side is not free', () => {
      // Free 01:00 to 01:45 local only: the repeated hour begins inside it.
      const early: ReadonlyArray<Row> = [{ from: '01:00', to: '01:45', availability: 'always' }];
      const slots = utcSlotAvailability(early, 'Europe/Lisbon', new Date('2026-10-25T00:00:00Z'));

      // 00:00 to 00:15 UTC (01:00 to 01:15 local) fits; 01:00 UTC (01:00 local) onwards fits
      // again for starts 01:00 to 01:15 UTC. The slot at 00:45 UTC reaches 01:45 to 01:55
      // local, not free, so it is never.
      expect(runs(slots, 'always')).toEqual(['00:00-00:15', '01:00-01:15']);
    });

    it('takes the weaker availability across the change', () => {
      const mixed: ReadonlyArray<Row> = [
        { from: '00:00', to: '03:00', availability: 'always' },
        { from: '03:00', to: '06:00', availability: 'usually' },
      ];
      // New York, 2026-03-08: at 07:00 UTC clocks go from 02:00 to 03:00 (UTC-5 to UTC-4).
      const slots = utcSlotAvailability(
        mixed,
        'America/New_York',
        new Date('2026-03-08T00:00:00Z'),
      );

      // 06:30 UTC is 01:30 local; its slot ends at 02:00 local, Always. 06:35 UTC runs into
      // 03:00 local, the Usually stretch, so it is Usually. Skipped 02:00 to 03:00 is passed over.
      expect(slots[(6 * 60 + 30) / 5]).toBe('always');
      expect(slots[(6 * 60 + 35) / 5]).toBe('usually');
    });

    it('does not change the other days of the week around it', () => {
      const before = utcSlotAvailability(night, 'Europe/Lisbon', new Date('2026-03-28T00:00:00Z'));
      const after = utcSlotAvailability(night, 'Europe/Lisbon', new Date('2026-03-30T00:00:00Z'));

      expect(runs(before, 'always')).toEqual(['01:00-03:30']);
      expect(runs(after, 'always')).toEqual(['00:00-02:30']);
    });

    it('treats any time in the UTC day as the same date', () => {
      const early = utcSlotAvailability(night, 'Europe/Lisbon', new Date('2026-03-29T00:00:00Z'));
      const late = utcSlotAvailability(night, 'Europe/Lisbon', new Date('2026-03-29T23:59:59Z'));

      expect(late).toEqual(early);
    });
  });

  it('throws for a zone the platform does not know', () => {
    expect(() => utcSlotAvailability(evening, 'Mars/Olympus_Mons', WINTER)).toThrow(RangeError);
  });
});

describe('isTimeZone', () => {
  it('knows the names the platform knows', () => {
    expect(isTimeZone('Europe/Lisbon')).toBe(true);
    expect(isTimeZone('UTC')).toBe(true);
  });

  it('rejects names it does not know', () => {
    expect(isTimeZone('Mars/Olympus_Mons')).toBe(false);
    expect(isTimeZone('')).toBe(false);
  });
});

describe('utcOffsetMinutes', () => {
  it('is the offset east of UTC at the instant', () => {
    expect(utcOffsetMinutes('Asia/Kathmandu', WINTER)).toBe(345);
    expect(utcOffsetMinutes('America/St_Johns', WINTER)).toBe(-210);
    expect(utcOffsetMinutes('Europe/Lisbon', WINTER)).toBe(0);
    expect(utcOffsetMinutes('Europe/Lisbon', SUMMER)).toBe(60);
  });
});

describe('nextClockChange', () => {
  it('is the instant the zone next changes its clocks', () => {
    // Lisbon, 2026: forward at 01:00 UTC on 29 March, back at 01:00 UTC on 25 October.
    expect(nextZoneClockChange('Europe/Lisbon', new Date('2026-01-15T12:00:00Z'))).toEqual(
      new Date('2026-03-29T01:00:00Z'),
    );
    expect(nextZoneClockChange('Europe/Lisbon', new Date('2026-04-01T00:00:00Z'))).toEqual(
      new Date('2026-10-25T01:00:00Z'),
    );
  });

  it('finds changes at the half hour and the quarter hour', () => {
    // Lord Howe: back an hour... a 30-minute change, at 02:00 local (UTC+11) on 5 April 2026.
    expect(nextZoneClockChange('Australia/Lord_Howe', new Date('2026-02-01T00:00:00Z'))).toEqual(
      new Date('2026-04-04T15:00:00Z'),
    );
    // Chatham: back at 03:45 local (UTC+13:45) on 5 April 2026.
    expect(nextZoneClockChange('Pacific/Chatham', new Date('2026-02-01T00:00:00Z'))).toEqual(
      new Date('2026-04-04T14:00:00Z'),
    );
  });

  it('wraps over the new year', () => {
    // Sydney: clocks go forward at 02:00 local (UTC+10) on 4 October 2026.
    expect(nextZoneClockChange('Australia/Sydney', new Date('2026-12-31T00:00:00Z'))).toEqual(
      new Date('2027-04-03T16:00:00Z'),
    );
  });

  it('is nothing for a zone that does not change its clocks', () => {
    expect(nextZoneClockChange('Asia/Tokyo', WINTER)).toBeUndefined();
    expect(nextZoneClockChange('Asia/Kolkata', WINTER)).toBeUndefined();
    expect(nextZoneClockChange('UTC', WINTER)).toBeUndefined();
  });

  it('is the earliest among several zones', () => {
    const date = new Date('2026-01-15T12:00:00Z');

    // New York goes forward on 8 March, Lisbon on 29 March, Sydney goes back on 4 April.
    expect(
      nextClockChange(['Europe/Lisbon', 'America/New_York', 'Australia/Sydney'], date),
    ).toEqual(new Date('2026-03-08T07:00:00Z'));
  });

  it('skips the zones that do not change their clocks', () => {
    const date = new Date('2026-01-15T12:00:00Z');

    expect(nextClockChange(['Asia/Tokyo', 'Europe/Lisbon', 'UTC'], date)).toEqual(
      new Date('2026-03-29T01:00:00Z'),
    );
  });

  it('is nothing when none of the zones changes its clocks', () => {
    expect(nextClockChange(['Asia/Tokyo', 'Asia/Kolkata', 'UTC'], WINTER)).toBeUndefined();
    expect(nextClockChange([], WINTER)).toBeUndefined();
  });

  it('does not mind repeated zones', () => {
    expect(nextClockChange(['Europe/Lisbon', 'Europe/Lisbon'], WINTER)).toEqual(
      new Date('2026-03-29T01:00:00Z'),
    );
  });

  describe('on the day of a clock change', () => {
    it('still counts a change later that day', () => {
      expect(nextZoneClockChange('Europe/Lisbon', new Date('2026-03-29T00:30:00Z'))).toEqual(
        new Date('2026-03-29T01:00:00Z'),
      );
    });

    it('still counts a change earlier that day, since the day is what the date stands for', () => {
      expect(nextZoneClockChange('Europe/Lisbon', new Date('2026-03-29T12:00:00Z'))).toEqual(
        new Date('2026-03-29T01:00:00Z'),
      );
    });

    it('moves on to the next change the day after', () => {
      expect(nextZoneClockChange('Europe/Lisbon', new Date('2026-03-30T00:00:00Z'))).toEqual(
        new Date('2026-10-25T01:00:00Z'),
      );
    });

    it('agrees with the slots: the day it reports is the day whose slots mix both offsets', () => {
      const change = nextZoneClockChange('Europe/Lisbon', new Date('2026-02-01T00:00:00Z'))!;
      const day = new Date(change.toISOString().slice(0, 10) + 'T00:00:00Z');
      const evening2: ReadonlyArray<Row> = [{ from: '01:00', to: '04:00', availability: 'always' }];

      expect(utcSlotAvailability(evening2, 'Europe/Lisbon', day)).not.toEqual(
        utcSlotAvailability(evening2, 'Europe/Lisbon', new Date(day.getTime() - 86_400_000)),
      );
    });
  });

  it('gives up after the lookahead', () => {
    expect(LOOKAHEAD_DAYS).toBeGreaterThan(366);
  });

  it('throws for a zone the platform does not know', () => {
    expect(() => nextClockChange(['Mars/Olympus_Mons'], WINTER)).toThrow(RangeError);
  });
});
