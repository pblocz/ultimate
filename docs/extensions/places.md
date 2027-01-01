# Where extensions live, settings and secrets

Part of the [extension guide](../../extensions/README.md).

Ultimate gets extension folders from three `extensions/` folders and from the packages that settings list. The
extension manager, `server/extensions.ts`, finds them. When two folders have the same name, the later one in this
order wins and replaces the whole extension, both facets:

| Order | Source    | Folders                                             | For                                                      |
| ----- | --------- | --------------------------------------------------- | -------------------------------------------------------- |
| 1     | `builtin` | `extensions/` in Ultimate's clone                   | Ultimate's own features, shipped with it                 |
| 2     | `user`    | The packages in `~/.ultimate/settings.json`         | Installed additions, in every project                    |
| 3     | `user`    | `~/.ultimate/extensions/`                           | Your additions, in every project                         |
| 4     | `project` | The packages in `<project>/.ultimate/settings.json` | Installed additions for one project                      |
| 5     | `project` | `<project>/.ultimate/extensions/`                   | One project's tools and apps, committed with the project |

A folder in an `extensions/` folder wins over a package folder with the same name at the same scope.

## Packages

A package is a folder with a `package.json`. List it in `packages` in user or project settings:

```json
{
  "packages": [
    "npm:@scope/tools@1.2.0",
    "git:github.com/team/tools@v1",
    "https://git.example.com/team/tools",
    "../shared/tools",
    { "source": "npm:@scope/more", "extensions": ["more-*", "!more-beta"] }
  ]
}
```

- `npm:<spec>` installs into `~/.ultimate/packages/npm/` (user) or `<project>/.ultimate/packages/npm/` (project).
- `git:<host>/<path>[@<ref>]`, `git@<host>:<path>`, or an `https://`, `ssh://` or `git://` URL clones into
  `~/.ultimate/packages/git/<host>/<path>/` or the project equivalent, checks out the ref, and runs
  `npm install --omit=dev` when the package has dependencies.
- Any other entry is a local folder, used where it is. A relative path starts at the folder of the settings file.
  `~/` starts at the home folder.

The manager installs an npm or Git package only when its folder is missing. It does not check for updates.
To update an npm or Git package, remove its folder below `.ultimate/packages/`. The next start installs it.

Unlike Pi, Ultimate installs dependencies in a local folder that `packages` lists. It does not install
`devDependencies`. If the folder already has `node_modules/`, the manager does not run an install command.
The lock file selects the command:

- `pnpm-lock.yaml`: `pnpm install --frozen-lockfile --prod`.
- `package-lock.json` without `pnpm-lock.yaml`: `npm ci --omit=dev`.
- Neither lock file: `npm install --omit=dev --no-package-lock`.

For example, add `"./extensions/my-tool"` to `packages` in `~/.ultimate/settings.json` to install its dependencies.
The folder still loads as an extension from `~/.ultimate/extensions/`. The manager does not install dependencies
for folders that `packages` does not list.

If the manager cannot install or read a package, it skips the package and shows a notice. Other packages and
extensions load. The manager tries the package again at the next start or settings change.
If a listed local folder or its `package.json` is missing, the manager also tries the install when it appears.

The same package in user and project settings is one package: npm by name, Git by host and path without the ref, a
local folder by its absolute path. The project entry replaces the user entry. Project packages do not install or load
until the project is local, as with the rest of the project's `.ultimate/`.

The `ultimate` key of `package.json` lists the package's extension folders as paths from the package root:

```json
{ "ultimate": { "extensions": ["./extensions/*", "!./extensions/draft"] } }
```

If the package root is also the extension folder, use `"ultimate": { "extensions": ["."] }`.

A glob does not match a folder whose name starts with `.`; an exact path can. `!pattern` excludes, `+path` adds an
exact path back, and `-path` removes an exact path. Without the key, each folder in the package's `extensions/` folder
is an extension. The `extensions` patterns of a settings entry narrow the package's folders with the same rules. A
package can have `pi` and `ultimate` keys together.

A glob pattern in `ultimate.extensions` does not match a folder inside the package's `node_modules/`, so the grouping
pattern `./*/*` does not load a dependency as an extension. An exact path can still name a folder inside
`node_modules/`.

## Group extensions in a package

A local package can group extension folders in subfolders and select them with `ultimate.extensions`. Keep the package
folder outside `~/.ultimate/extensions/`: the manager reads each direct child folder of that folder as one extension.
For example, list `my-packages` in `packages` with this layout:

```
my-packages/
  package.json        { "name": "my-packages", "ultimate": { "extensions": ["./*/*"] } }
  coding/tool/        extension "tool"
  utility/notes/      extension "notes"
```

`./*/*` loads `coding/tool` as `tool` and `utility/notes` as `notes`. A relative package path in settings starts at
the folder of the settings file; use an absolute path or `~/…` for a package outside it.

While the server runs, the manager watches each local package root. A folder added or removed in the package, or a
change to its `package.json`, runs discovery again without another dependency install. A new folder that a pattern
selects loads; a folder that no longer matches unloads; an extension that still matches keeps its loaded state. An
installed npm or Git package stays unchanged until the next start or settings change.

When two package folders of one scope give the same extension name, the later folder wins and the manager shows a
notice that names both folders. A folder in an `extensions/` folder still wins over a package folder of its scope
without a duplicate notice, and a project package still replaces a user package.

A template is an ordinary package: it depends on extension packages and lists their folders by path. npm installs a
dependency next to the template, and Git and nested installs put it below the template's `node_modules/`, so list both
paths; the manager takes the one that exists:

```json
{
  "dependencies": { "ext-one": "1.0.0" },
  "ultimate": {
    "extensions": ["node_modules/ext-one/extensions/one", "../ext-one/extensions/one"]
  }
}
```

A bare import in a package extension resolves from the package first, then from the clone. Declare the packages that
the clone provides, such as `react` and `@earendil-works/pi-durable`, as `peerDependencies`. Ultimate does not install
peers for npm and Git sources. A local folder uses its package manager's settings for peers. A saved file in a package
folder reloads its extension, as in an `extensions/` folder.

A tool name follows the same layering: a project or user extension may override a built-in's tool (a project `bash`
replaces coding-tools'). Two extensions of the same source may not share one: the one that loaded second fails with
a load error naming the tool already provided by the other, and takes the name on its next reload once the other is
disabled or removed.

Every extension folder is on by default, built-in, user or project: adding the folder is the opt-in. The exception is
the built-ins listed in `defaultOff` (`shared/extension-api.ts`; see [settings](../settings.md)), which need
something of their own and ship off until `extensions.enable` names them. Turn one off
with `{ "extensions": { "disable": ["hello"] } }` in `~/.ultimate/settings.json` (this machine) or
`<project>/.ultimate/settings.json` (this project), and back on with `extensions.enable`. Settings layer defaults →
machine → project; later layers win. Settings changes apply live without a restart; unknown names produce a notice.
A core-tier extension (`export const tier = 'core'` in its `api.ts`, such as conversations, subagents, messages and
sidebar) stays on whatever the settings say, and depends only on other core-tier extensions: an
optional extension plugs into it through a point or an event, never the other way round (lint `core-tier-deps`; see
[Core tier](core-tier.md)).

## Secrets

A server facet may export `secrets: { name: string; description: string; url?: string; provider?: string }[]`, or a function of its host returning (a promise of) that list, called at each install; with `reloadOnSettings` it follows the facet's settings (mcp declares its `${NAME}` placeholders this way). Names must match `^[A-Z][A-Z0-9_]*$`, descriptions must be non-empty, and optional URLs must use http(s). `provider` names a model provider whose configured auth stands in for the secret: the setup check stops reporting it missing once that provider has auth. Installed declarations appear in `ExtensionInfo.server.secrets` and the Secrets section of the Settings page (⌘K → Secrets…); values never appear in extension info. Other server facets read values with `readSecret(userHome, name)` from `lib/secrets.ts`, which returns nothing for a secret the user disabled; only the secrets extension writes them.

## Projects, agents and skills

The project is the directory Ultimate was started in (`ultimate [dir]`); the Info panel lists every extension with its
source when `info` is enabled; the building-blocks prompt names the clone root. Put a project's app in its `.ultimate/extensions/<name>/`. When the
project is Ultimate itself, that is `.ultimate/extensions/` in the clone, not `extensions/`, which holds the built-ins.

Extensions outside the clone import exactly what built-ins import (`@/sdk`, `@/components/…`, `react`,
`lucide-react`, any package installed in the clone): Ultimate resolves those from its clone, and Tailwind picks up their
classes. Server and browser code in every root reach the core and other extensions by name, such as
`@ultimate/shared/extension-api.ts` and `@ultimate/ext/conversations/api.ts`; a name of an extension that is no
built-in resolves to the folder the extension manager lists for it ([import by name](contracts.md#import-by-name)). In the clone, `pnpm check` type-checks and lints `extensions/` and `.ultimate/extensions/`. Elsewhere,
`node <clone>/scripts/check-extension.ts [folder…]` type-checks them against the clone (default: the current project's
`.ultimate/extensions/*`; pass a user extension's folder to check it) and writes nothing into the clone or the project.
Never copy an extension into the clone to check it: the running host would load it. Agents live in the same three places
(`agents/`); an enabled extension may also ship an `agents/` folder. Those definitions load as built-ins before
user/project definitions and overlays, and disappear when the extension is disabled.
An enabled extension can also supply `skills/<name>/SKILL.md`, with supporting files beside it.
These skills load before effective-directory, user and trusted project skills; later names win, except that a folder
with a skill's name and `SKILL.append.md` or `SKILL.prepend.md`, and no `SKILL.md`, extends the earlier skill as an
overlay. Disabling or removing the extension removes its skills from later discovery without rewriting history.
Skills load as [Discovery and settings](../settings.md) describes, including the overlay merge. A project's `.ultimate/settings.json` may set `defaultSurface` (see
[Surfaces](surfaces.md)).
