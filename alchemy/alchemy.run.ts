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
    const stage = yield* Alchemy.Stage;
    const isProduction = stage === 'prod';

    const server = yield* Server;
    const web = yield* Cloudflare.Website.Foldkit('Web', {
      rootDir: resolve(import.meta.dirname, '../apps/web'),
      // Leave `domain` unset on other stages: `null` would detach custom domains.
      ...(isProduction && { domain: 'app.dawn.academy' }),
    });

    const marketing = yield* Cloudflare.Website.Astro('Marketing', {
      rootDir: resolve(import.meta.dirname, '../apps/marketing'),
      // Prerender every page and deploy assets only: no Worker code runs.
      astro: { output: 'static' },
      ...(isProduction && { domain: 'www.dawn.academy' }),
    });

    return {
      marketingUrl: marketing.url.as<string>(),
      serverUrl: server.url.as<string>(),
      webUrl: web.url.as<string>(),
    };
  }),
);
