import { visitorActivity } from '../../worker/site.mjs';
import cities from '../../dist/assets/cities.json';

export function onRequest({ request, env }) {
  return visitorActivity(request, env, cities);
}
