/**
 * Links from outside the app (wwoah://post/<id>, wwoah://user/<id>) and the
 * website's own address for a video (/look/<id>).
 *
 * Videos and profiles exist once per tab (see `(tabs)/(home,discover,activity,profile)`),
 * so a bare "/post/<id>" would land in whichever tab the router matches first.
 * A link from outside always opens in Home. Its query is dropped: flags such as
 * `published` belong to in-app navigation only.
 */
const CONTENT_LINK =
  /(?:^|\/)(post|look|user)\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/?(?:[?#]|$)/i;

export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  const match = CONTENT_LINK.exec(path);

  if (!match) {
    return path;
  }

  const [, kind, id] = match;
  const screen = kind.toLowerCase() === "user" ? "user" : "post";
  return `/(tabs)/(home)/${screen}/${id.toLowerCase()}`;
}
