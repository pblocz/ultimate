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
- `bundle.ts`: the production bundle of `web/` and every enabled `web.tsx`, built by `server/web-build.ts` in a child
  process, and the stock manifest, page and icons it serves.
- `identity.ts`: the project's own name and icon for the installed app, from its `app` settings.

The core's side is `server/web-channel.ts`: `host.webChannel()`, which only this extension may call.

## The installed app's name and icon

A project's `.ultimate/settings.json` can name the app it installs as and give it its own picture: `app.name` and
`app.icon` (`docs/settings.md`). The facet reads them with `host.projectSettings()`, so they apply only once the project
is chosen. `identity.ts` turns them into what this extension serves: the manifest's `name`, `short_name` and only icon,
and the page's home-screen title, favicon and apple-touch icon. The icon is served at `/app-icon.png` from the project,
listed at the size read from the PNG. A value that is unset or unusable, an icon that is no PNG, and an icon path that
resolves outside the project, also through a link, keep the stock file, so the extension publishes no file from
anywhere on disk. Chrome reads the manifest at install and at its next manifest update check, so a change reaches an
installation that already exists only after that check and the person's acceptance.
