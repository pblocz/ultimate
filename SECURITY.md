# Security policy

## Reporting a vulnerability

Report through GitHub's private vulnerability reporting: **Security → Report a vulnerability** on this
repository. Do not open a public issue for a suspected vulnerability.

Include what you know: the affected area (`server/request-security.ts`, a specific extension, the web
UI), the commit you tested, a reproduction and, if you have one, an impact sketch. A proof that needs
no special access is worth more than a long theory.

Reports are triaged as they land. You get an answer before anything is published; fixes land on
`main` like any other change, and credit is yours to claim or decline.

## Scope

Ultimate runs on your machine: the `web` extension's listener binds loopback only, the core binds nothing, and the UI is meant for the operator
using it. The listener also admits an origin that an installed extension registers with `host.access.allow`, for example
the user extension `remote-access`, which admits the origins in `remoteAccess.origins`. A proxy or tailnet in front
of the listener must be the authentication boundary, because the listener adds no authentication of its own. In
scope is anything that lets a web page, a remote server or a repository break that boundary —

- a request admitted that `server/request-security.ts` (used by the `web` extension's listener) should refuse: a cross-site write, a
  cross-origin read, a frame the header policy does not name;
- the agent's tools or extensions reading or sending data past a limit their code enforces;
- a page in the UI acting as another conversation or project (`?conversation=`, previews,
  `window.ultimate`);
- secret material (provider keys, tokens, conversation contents) ending up somewhere the operator did
  not put it;
- a project's `.ultimate/` extensions, agents, skills or settings taking effect before the operator
  trusts that project.

Out of scope:

- a hostile process already running on the machine, or an extension the operator chose to install;
- the browser sandbox disabled by the `drive-browser` skill's CLI config (`chromiumSandbox: false`) — the
  config exists for environments where sandboxing cannot start, and turning it off there is the operator's call;
- attacks that require the operator to hand over access: a prompt they paste, a link they accept;
- content an agent reads (a web page, a file, a tool result) steering what it does, unless it gets
  past a boundary enforced in code: project trust, the request and header policy, the origin rules that
  installed extensions register, such as `remoteAccess.origins`.

## Supported

Security fixes land on `main`; run the current `main` to get them.
