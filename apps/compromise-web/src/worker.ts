interface Service {
  fetch: (request: Request) => Promise<Response>;
}

interface Env {
  SERVER: Service;
}

export default {
  // NOTE: Assets answer everything but `/api/*` (see `runWorkerFirst` in the stack), so only API requests reach this Worker.
  fetch: (request: Request, env: Env) => env.SERVER.fetch(request),
};
