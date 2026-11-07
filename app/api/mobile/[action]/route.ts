import { env } from "cloudflare:workers";
import { createCloudApi } from "../../../../server/cloud.mjs";
import catalog from "../../../../server/catalog.json";

// Cloudflare's request-scoped env contains D1 and server secrets, never public app variables.
const handle = createCloudApi({ config: env, catalog });
export const GET = (request: Request) => handle(request);
export const POST = (request: Request) => handle(request);
export const DELETE = (request: Request) => handle(request);
export const OPTIONS = (request: Request) => handle(request);
