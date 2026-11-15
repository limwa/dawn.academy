import { resolve } from 'node:path';

import * as Cloudflare from '@alchemy.run/cloudflare';
import CompromiseServer from '@dawn.academy/compromise-server/Server';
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

    const compromiseServer = yield* CompromiseServer;
    const compromiseWeb = yield* Cloudflare.Website.Foldkit('CompromiseWeb', {
      rootDir: resolve(import.meta.dirname, '../apps/compromise-web'),
      // A small Worker entry forwards everything under `/api/` to the server.
      main: 'src/worker.ts',
      env: { SERVER: compromiseServer },
      // Setting assets replaces the client-only default, so keep the single-page fallback.
      assets: { runWorkerFirst: ['/api/*'], notFoundHandling: 'single-page-application' },
      ...(isProduction && { domain: 'compromise.dawn.academy' }),
    });

    const marketing = yield* Cloudflare.Website.Astro('Marketing', {
      rootDir: resolve(import.meta.dirname, '../apps/marketing'),
      // Prerender every page and deploy assets only: no Worker code runs.
      astro: { output: 'static' },
      ...(isProduction && { domain: 'www.dawn.academy' }),
    });

    return {
      compromiseServerUrl: compromiseServer.url.as<string>(),
      compromiseWebUrl: compromiseWeb.url.as<string>(),
      marketingUrl: marketing.url.as<string>(),
      serverUrl: server.url.as<string>(),
      webUrl: web.url.as<string>(),
    };
  }),
);
