import { resolve } from 'node:path';

import * as Cloudflare from '@alchemy.run/cloudflare';
import Server from '@dawn.academy/server/Server';
import * as Alchemy from 'alchemy';
import * as Effect from 'effect/Effect';

export default Alchemy.Stack(
  'DawnAcademy',
  {
    providers: Cloudflare.providers(),
    state: Cloudflare.state(),
  },
  Effect.gen(function* () {
    const server = yield* Server;
    const web = yield* Cloudflare.Website.Foldkit('Web', {
      rootDir: resolve(import.meta.dirname, 'apps/web'),
    });

    return {
      serverUrl: server.url.as<string>(),
      webUrl: web.url.as<string>(),
    };
  }),
);
