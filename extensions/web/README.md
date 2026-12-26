The browser channel: an HTTP listener that serves the web UI, the browser API and the event stream.

Enabled by default. The core starts no listener of its own: with `web` off, Ultimate runs with no open port, and other
channels reach conversations through `ChannelHost`. Turn it off with `"extensions": { "disable": ["web"] }` in
settings; the change applies live, and turning it on again binds the same port.

## Port and lifecycle

The listener binds `127.0.0.1` by default. `--host ADDRESS` or `ULTIMATE_HOST` selects another address; the flag takes
priority. Use `0.0.0.0` for all IPv4 interfaces. This changes only the listener, not the access rules. Wildcard addresses
publish a loopback URL for the local browser; remote clients use the machine's address.

The port comes from `--port` or `ULTIMATE_PORT`, else 4747. Under the supervisor with no port requested,
it takes the first free port from 4747, and every later core binds that port again, so the URL stays across swaps and
restarts. It listens once storage is open (`onOpen`) and stops on release, before the next core opens. A connection
can fail during that handoff; the page reconnects and reloads its saved state. If it cannot listen, a notice says why
and the runtime goes on without a browser.

`system.process.url` holds the URL while it listens. The supervisor writes the port into `ultimate.lock`, which
project discovery (`ultimate.projects()`) reads. Without a listener there is no URL, and nothing advertises one.

## Files

- `server.ts`: the listener, request admission (`server/request-security.ts`) and the frame policy.
- `routes.ts`: the `/api/*` routes and the `/api/events` stream. Extensions reach each other with `host.need`,
  `host.want` and `host.invoke`, not through these routes.
- `file-route.ts`: `GET|HEAD /api/files/:handle`, the one file route, with its browser check, ranges and headers.
- `bundle.ts`: the production bundle of `web/` and every enabled `web.tsx`, built by `server/web-build.ts` in a child
  process, and the stock manifest, page and icons it serves.
- `identity.ts`: the project's own name and icons for the installed app, from its `app` settings.

The core's side is `server/web-channel.ts`: `host.webChannel()`, which only this extension may call.

## File route

`GET|HEAD /api/files/:handle` serves a file the core `files` registry registered, behind `admit` and the browser
check. The browser check admits `Sec-Fetch-Site: same-origin` or `none`. Without `Sec-Fetch-Site` on a plain-HTTP
non-loopback origin, it admits a request with a same-origin `Origin`, or with a same-origin `Referer` when `Origin`
is absent; every other request answers `403`. A loopback target without `Sec-Fetch-Site` also answers `403`. The
reason: browsers send Fetch Metadata headers only to potentially trustworthy origins, which are HTTPS and loopback
hosts, so pages on a plain-HTTP origin send none. The route sets `Content-Type` from the bytes, `Content-Disposition`
`inline` only for the six safe types and `attachment` otherwise, `Cache-Control: private, no-cache`, a weak `ETag`,
`Accept-Ranges: bytes`, `X-Content-Type-Options: nosniff` and `Content-Security-Policy: sandbox`. One byte range
answers `206` with `Content-Range`; several ranges answer `200` with the whole file. `?download=1` makes any file an
attachment. An unknown, malformed, deleted, swapped or denied handle answers `404` with no reason. A reload does not
wait on a file response.

## The installed app's name and icons

A project's `.ultimate/settings.json` can name the app it installs as and give it its own pictures: `app.name`,
`app.icon` and `app.iconMaskable` (`docs/settings.md`). The facet reads them with `host.projectSettings()`, so they
apply only once the project is chosen. `identity.ts` resizes the PNGs with `pngjs` and turns them into what this
extension serves: the manifest's `name`, `short_name`, two `any` icons at 192×192 and 512×512 from `app.icon`, and a
512×512 `maskable` icon from `app.iconMaskable` (or from `app.icon` when that key is unset or unusable). It also sets
the page's home-screen title, a 32×32 favicon from `app.icon` with `type="image/png"`, and a 180×180 apple-touch icon
from `app.icon`. Each icon has its own URL. Resized bytes are reused while the source file does not change, so an
edited source shows on the next request without a restart. A value that is unset or unusable, an icon that is no whole
PNG or cannot decode, and an icon path that resolves outside the project, also through a link, keep the stock files, so
the extension publishes no file from anywhere on disk. A usable `app.iconMaskable` without a usable `app.icon` keeps
all icons stock. Chrome reads the manifest at install and at its next manifest update check, so a change reaches an
installation that already exists only after that check and the person's acceptance.
