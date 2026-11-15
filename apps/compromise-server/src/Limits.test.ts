import { managementKeyHeader, pinHeader } from '@dawn.academy/compromise/Api';
import * as Clock from 'effect/Clock';
import * as Effect from 'effect/Effect';
import * as HttpRouter from 'effect/http/HttpRouter';
import * as HttpServer from 'effect/http/HttpServer';
import * as Layer from 'effect/Layer';
import { afterEach, describe, expect, test } from 'vitest';

import { expiryMillis } from './Expiry.ts';
import { makeApiLayer } from './Handlers.ts';
import { makeInMemoryPollStore } from './InMemoryPollStore.ts';
import { makeInMemoryVisitorLimits } from './InMemoryVisitorLimits.ts';

const minute = 60_000;
const start = Date.UTC(2026, 0, 1, 12);
const tooMany = 'TooManyAttempts';

const disposers: Array<() => Promise<void>> = [];
afterEach(async () => {
  await Promise.all(disposers.splice(0).map((dispose) => dispose()));
});

/**
 * The whole API as the Worker serves it, on a clock the test moves by hand. Visitors are told apart
 * by `cf-connecting-ip`, the header Cloudflare puts the visitor's address in.
 */
const setup = async () => {
  const time = { now: start };
  const clock = Layer.effect(Clock.Clock)(
    Clock.clockWith((real) =>
      Effect.succeed({
        ...real,
        currentTimeMillisUnsafe: () => time.now,
        currentTimeMillis: Effect.sync(() => time.now),
      }),
    ),
  );
  const memory = makeInMemoryPollStore();
  const visitors = makeInMemoryVisitorLimits(() => time.now);
  const { handler, dispose } = HttpRouter.toWebHandler(
    makeApiLayer(memory.store, visitors.limits).pipe(
      Layer.provide(HttpServer.layerServices),
      Layer.provide(clock),
    ),
    { disableLogger: true },
  );
  disposers.push(dispose);
  const call = (
    method: string,
    path: string,
    headers: Record<string, string> = {},
    body: unknown = {},
  ) =>
    handler(
      new Request(`https://compromise.test${path}`, {
        method,
        headers: { 'content-type': 'application/json', ...headers },
        ...(method === 'GET' ? {} : { body: JSON.stringify(body) }),
      }),
    );
  const create = (visitor: string) =>
    call(
      'POST',
      '/api/polls',
      { 'cf-connecting-ip': visitor },
      { allianceName: 'Dawn', roster: 'Ana\nBen', pin: '1234' },
    );
  const created = await create('203.0.113.1');
  const { code, managementKey } = (await created.json()) as {
    code: string;
    managementKey: string;
  };
  // Every test starts a minute on, so that the poll's creation is not counted against the visitor.
  time.now += minute;
  const getPoll = (pin: string, visitor = '198.51.100.1') =>
    call('GET', `/api/polls/${code}`, { [pinHeader]: pin, 'cf-connecting-ip': visitor });
  const getManaged = () =>
    call('GET', `/api/polls/${code}/manage`, { [managementKeyHeader]: managementKey });
  const submit = (pin = '1234') =>
    call(
      'PUT',
      `/api/polls/${code}/responses/id-0`,
      { [pinHeader]: pin },
      { rows: [{ from: '18:00', to: '20:00', availability: 'always' }], timeZone: 'UTC' },
    );
  return {
    ...memory,
    ...visitors,
    time,
    call,
    create,
    code,
    managementKey,
    getPoll,
    getManaged,
    submit,
  };
};

/** Wrong PINs from a different visitor each, so that only the poll's own limit can refuse them. */
const guessAsStrangers = async (
  { getPoll }: Awaited<ReturnType<typeof setup>>,
  count: number,
  from = 0,
) => {
  for (let i = 0; i < count; i += 1) await getPoll('0000', `192.0.2.${from + i}`);
};

describe('wrong PINs, per poll', () => {
  test('after 20 wrong PINs in 10 minutes the poll refuses every PIN, the right one included', async () => {
    const s = await setup();
    await guessAsStrangers(s, 19);
    expect((await s.getPoll('1234', '192.0.2.200')).status).toBe(200);

    const twentieth = await s.getPoll('0000', '192.0.2.201');
    expect(twentieth.status).toBe(401);

    for (const pin of ['1234', '0000']) {
      const refused = await s.getPoll(pin, '192.0.2.202');
      expect(refused.status).toBe(429);
      expect(await refused.json()).toMatchObject({ _tag: tooMany });
    }
    expect((await s.submit()).status).toBe(429);
  });

  test('the lockout lasts 10 minutes, then the right PIN works again', async () => {
    const s = await setup();
    await guessAsStrangers(s, 20);

    s.time.now += 10 * minute - 1;
    expect((await s.getPoll('1234', '192.0.2.200')).status).toBe(429);

    s.time.now += 1;
    expect((await s.getPoll('1234', '192.0.2.200')).status).toBe(200);
  });

  test('wrong PINs spread over more than 10 minutes never lock the poll', async () => {
    const s = await setup();
    for (let i = 0; i < 40; i += 1) {
      s.time.now += 32_000;
      await s.getPoll('0000', `192.0.2.${i}`);
    }
    expect((await s.getPoll('1234', '192.0.2.200')).status).toBe(200);
  });

  test('requests with no PIN, and right PINs, are not counted', async () => {
    const s = await setup();
    for (let i = 0; i < 30; i += 1) {
      await s.call('GET', `/api/polls/${s.code}`, { 'cf-connecting-ip': `192.0.2.${i}` });
      await s.getPoll('1234', `192.0.2.${i}`);
    }
    expect((await s.getPoll('1234', '192.0.2.200')).status).toBe(200);
  });

  test('the management link is not limited, locked or not', async () => {
    const s = await setup();
    await guessAsStrangers(s, 20);
    expect((await s.getPoll('1234', '192.0.2.200')).status).toBe(429);

    expect((await s.getManaged()).status).toBe(200);
    const asPlayer = await s.call('GET', `/api/polls/${s.code}`, {
      [managementKeyHeader]: s.managementKey,
    });
    expect(asPlayer.status).toBe(200);
  });

  test('wrong management keys are never counted, however many', async () => {
    const s = await setup();
    for (let i = 0; i < 50; i += 1) {
      const response = await s.call('GET', `/api/polls/${s.code}/manage`, {
        [managementKeyHeader]: 'not-the-key',
        'cf-connecting-ip': '192.0.2.9',
      });
      expect(response.status).toBe(401);
    }
    expect((await s.getPoll('1234', '192.0.2.200')).status).toBe(200);
    expect(s.visitorCalls.wrongPin).toBe(0);
  });

  test('a code nobody created answers no such poll and counts nothing', async () => {
    const s = await setup();
    for (let i = 0; i < 40; i += 1) {
      const response = await s.call('GET', '/api/polls/zzzzzz', {
        [pinHeader]: '0000',
        'cf-connecting-ip': '192.0.2.9',
      });
      expect(response.status).toBe(404);
    }
    expect(s.visitorCalls.wrongPin).toBe(0);
    expect([...s.created.keys()]).toEqual([s.code]);
  });

  test('one poll locking does not lock another', async () => {
    const s = await setup();
    const other = await s.create('203.0.113.9');
    const otherCode = ((await other.json()) as { code: string }).code;
    await guessAsStrangers(s, 20);
    const response = await s.call('GET', `/api/polls/${otherCode}`, {
      [pinHeader]: '1234',
      'cf-connecting-ip': '192.0.2.200',
    });
    expect(response.status).toBe(200);
  });
});

describe('wrong PINs, per visitor', () => {
  test('a visitor gets 5 wrong PINs a minute, then is told to try again later', async () => {
    const s = await setup();
    for (let i = 0; i < 5; i += 1) expect((await s.getPoll('0000')).status).toBe(401);

    const sixth = await s.getPoll('0000');
    expect(sixth.status).toBe(429);
    expect(await sixth.json()).toMatchObject({ _tag: tooMany });
  });

  test('another visitor is not affected', async () => {
    const s = await setup();
    for (let i = 0; i < 6; i += 1) await s.getPoll('0000');
    expect((await s.getPoll('0000', '198.51.100.2')).status).toBe(401);
  });

  test('a minute later the visitor can try again', async () => {
    const s = await setup();
    for (let i = 0; i < 6; i += 1) await s.getPoll('0000');
    s.time.now += minute;
    expect((await s.getPoll('0000')).status).toBe(401);
  });

  test('a visitor over the limit is refused the right PIN too, for the rest of the minute', async () => {
    const s = await setup();
    for (let i = 0; i < 6; i += 1) await s.getPoll('0000');

    s.time.now += minute - 1;
    const refused = await s.getPoll('1234');
    expect(refused.status).toBe(429);
    expect(await refused.json()).toMatchObject({ _tag: tooMany });
    const managed = await s.call('GET', `/api/polls/${s.code}/manage`, {
      [managementKeyHeader]: s.managementKey,
      'cf-connecting-ip': '198.51.100.1',
    });
    expect(managed.status).toBe(200);
    const withFakeKey = await s.call('GET', `/api/polls/${s.code}`, {
      [pinHeader]: '1234',
      [managementKeyHeader]: 'not-the-key',
      'cf-connecting-ip': '198.51.100.1',
    });
    expect(withFakeKey.status).toBe(429);

    s.time.now += 1;
    expect((await s.getPoll('1234')).status).toBe(200);
  });

  test('the PINs of a visitor over the limit are not looked at, so they cannot lock the poll', async () => {
    const s = await setup();
    for (let i = 0; i < 40; i += 1) await s.getPoll('0000');
    expect((await s.getPoll('1234', '198.51.100.2')).status).toBe(200);
  });

  test('right PINs do not use up the visitor’s attempts', async () => {
    const s = await setup();
    for (let i = 0; i < 30; i += 1) expect((await s.getPoll('1234')).status).toBe(200);
    expect(s.visitorCalls.wrongPin).toBe(0);
  });

  test('the management link is not limited per visitor either', async () => {
    const s = await setup();
    for (let i = 0; i < 20; i += 1) {
      const response = await s.call('GET', `/api/polls/${s.code}/manage`, {
        [managementKeyHeader]: s.managementKey,
        'cf-connecting-ip': '198.51.100.1',
      });
      expect(response.status).toBe(200);
    }
  });
});

describe('creating polls, per visitor', () => {
  test('a visitor gets 5 polls a minute, then is told to try again later', async () => {
    const s = await setup();
    for (let i = 0; i < 5; i += 1) expect((await s.create('198.51.100.7')).status).toBe(200);

    const sixth = await s.create('198.51.100.7');
    expect(sixth.status).toBe(429);
    expect(await sixth.json()).toMatchObject({ _tag: tooMany });
    expect((await s.create('198.51.100.8')).status).toBe(200);

    s.time.now += minute;
    expect((await s.create('198.51.100.7')).status).toBe(200);
  });

  test('a refused creation stores no poll', async () => {
    const s = await setup();
    for (let i = 0; i < 5; i += 1) await s.create('198.51.100.7');
    const before = s.created.size;
    await s.create('198.51.100.7');
    expect(s.created.size).toBe(before);
  });
});

describe('a poll nobody uses deletes itself', () => {
  const deletionDate = async (s: Awaited<ReturnType<typeof setup>>) =>
    ((await (await s.getManaged()).json()) as { deletesAt: number }).deletesAt;

  test('180 days after the poll is created, with no activity at all', async () => {
    const s = await setup();
    s.time.now = start + expiryMillis - 1;
    s.fireExpiry(s.time.now);
    expect(s.created.has(s.code)).toBe(true);

    s.fireExpiry(start + expiryMillis);
    expect(s.created.has(s.code)).toBe(false);
  });

  test('the management page shows the date, 180 days on from opening it', async () => {
    const s = await setup();
    expect(await deletionDate(s)).toBe(s.time.now + expiryMillis);
  });

  test('opening the management link is activity: the date moves', async () => {
    const s = await setup();
    s.time.now += 100 * 24 * 60 * minute;
    const opened = s.time.now;
    expect(await deletionDate(s)).toBe(opened + expiryMillis);

    s.fireExpiry(start + expiryMillis);
    expect(s.created.has(s.code)).toBe(true);
    s.fireExpiry(opened + expiryMillis);
    expect(s.created.has(s.code)).toBe(false);
  });

  test('submitting or changing a response is activity', async () => {
    const s = await setup();
    s.time.now += 50 * 24 * 60 * minute;
    expect((await s.submit()).status).toBe(200);
    const first = s.time.now;
    s.time.now += 50 * 24 * 60 * minute;
    expect((await s.submit()).status).toBe(200);
    const second = s.time.now;

    s.fireExpiry(first + expiryMillis);
    expect(s.created.has(s.code)).toBe(true);
    s.fireExpiry(second + expiryMillis);
    expect(s.created.has(s.code)).toBe(false);
  });

  test('closing, reading as a player and wrong PINs are not activity', async () => {
    const s = await setup();
    const opened = s.time.now;
    await s.getManaged();
    s.time.now += 10 * 24 * 60 * minute;
    await s.call(
      'PUT',
      `/api/polls/${s.code}/manage/closed`,
      { [managementKeyHeader]: s.managementKey },
      { closed: true },
    );
    await s.getPoll('1234');
    await s.getPoll('0000');
    // A response refused because the poll is closed is not activity either.
    expect((await s.submit()).status).toBe(409);

    s.fireExpiry(opened + expiryMillis);
    expect(s.created.has(s.code)).toBe(false);
  });

  test('a closed poll still deletes itself', async () => {
    const s = await setup();
    await s.call(
      'PUT',
      `/api/polls/${s.code}/manage/closed`,
      { [managementKeyHeader]: s.managementKey },
      { closed: true },
    );
    s.fireExpiry(start + minute + expiryMillis);
    expect(s.created.has(s.code)).toBe(false);
  });

  test('once deleted, both links report no such poll and nothing is stored again', async () => {
    const s = await setup();
    s.fireExpiry(start + expiryMillis);
    expect((await s.getPoll('1234')).status).toBe(404);
    expect((await s.getManaged()).status).toBe(404);
    expect((await s.submit()).status).toBe(404);
    expect(s.created.size).toBe(0);
    expect(s.timers.size).toBe(0);
  });

  test('deleting a poll by hand leaves no timer that could bring it back', async () => {
    const s = await setup();
    expect(s.timers.has(s.code)).toBe(true);
    const deleted = await s.call('DELETE', `/api/polls/${s.code}/manage`, {
      [managementKeyHeader]: s.managementKey,
    });
    expect(deleted.status).toBe(200);
    expect(s.timers.size).toBe(0);
    s.fireExpiry(start + expiryMillis * 2);
    expect(s.created.size).toBe(0);
  });

  test('a code nobody created starts no timer', async () => {
    const s = await setup();
    await s.call('GET', '/api/polls/zzzzzz', { [pinHeader]: '1234' });
    await s.call('GET', '/api/polls/zzzzzz/manage', { [managementKeyHeader]: s.managementKey });
    expect([...s.timers.keys()]).toEqual([s.code]);
  });
});

describe('a request that carries no address', () => {
  test('is not limited per visitor, so visitors without an address never share one budget', async () => {
    const s = await setup();
    for (let i = 0; i < 6; i += 1) {
      const wrong = await s.call('GET', `/api/polls/${s.code}`, { [pinHeader]: '0000' });
      expect(wrong.status).toBe(401);
    }
    expect((await s.call('GET', `/api/polls/${s.code}`, { [pinHeader]: '1234' })).status).toBe(200);

    for (let i = 0; i < 6; i += 1) {
      const created = await s.call(
        'POST',
        '/api/polls',
        {},
        { allianceName: 'Dawn', roster: 'Ana\nBen', pin: '1234' },
      );
      expect(created.status).toBe(200);
    }
  });
});
