import { guestbook } from '../../worker/site.mjs';

export function onRequest({ request, env }) {
  return guestbook(request, env);
}
