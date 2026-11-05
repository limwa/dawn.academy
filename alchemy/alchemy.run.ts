import { resolve } from 'node:path';

import Server from '@dawn.academy/server/Server';
import * as Alchemy from 'alchemy';
import * as Cloudflare from 'alchemy/Cloudflare';
import * as Effect from 'effect/Effect';

export default Alchemy.Stack(
  'DawnAcademy',
  {
    providers: Cloudflare.providers(),
    state: Cloudflare.state(),
  },
  Effect.gen(function* () {
    const stage = yield* Alchemy.Stage;
    const isProduction = stage === 'prod';

    const server = yield* Server;
    const web = yield* Cloudflare.Website.Foldkit('Web', {
      rootDir: resolve(import.meta.dirname, '../apps/web'),
      // Leave `domain` unset on other stages: `null` would detach custom domains.
      ...(isProduction && { domain: 'app.dawn.academy' }),
    });

    return {
      serverUrl: server.url.as<string>(),
      webUrl: web.url.as<string>(),
    };
  }),
);
