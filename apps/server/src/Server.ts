import * as Cloudflare from '@alchemy.run/cloudflare';
import * as Effect from 'effect/Effect';
import * as HttpServerResponse from 'effect/http/HttpServerResponse';

export default class Server extends Cloudflare.Worker<Server>()(
  'Server',
  {
    main: import.meta.url,
  },
  Effect.succeed({
    fetch: Effect.succeed(HttpServerResponse.text('Hello World!')),
  }),
) {}
