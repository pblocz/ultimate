# Kind registries

Part of the [extension guide](../../extensions/README.md). A kind registry is a service through which several
extensions register named contributions, and one engine runs or lists them. The engine owns what must be durable, and
each contribution owns the behaviour of its kind. [A feature contributes a kind, the engine fires
it](../architecture/core-and-extensions.md#a-feature-contributes-a-kind-the-engine-fires-it) gives the reason, and
[Design patterns](../architecture/patterns.md#kind-registry) compares the registry with an extension point.

## The registries today

| Registry             | Service and call                                                                    | What a contribution adds                                                                                                    | Details                                                                         |
| -------------------- | ----------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Landing gates        | `WorkspacesApi.registerGate(id, gate)`                                              | A check that the lander runs before it merges                                                                               | [workspaces](../../extensions/workspaces/README.md#landing-gates-and-overrides) |
| Branch settings      | `BranchSettings.register({ key, text, parse, apply? })` (`lineage.branch-settings`) | An optional parameter of a branch start                                                                                     | [lineage](../../extensions/lineage/README.md#branch-settings)                   |
| Automation kinds     | `AutomationsApi.registerTrigger`, `registerCondition`, `registerAction`             | A way to fire, to skip, or to act                                                                                           | [automations](../../extensions/automations/README.md#extend-it-a-provider)      |
| Web search           | `WebSearchApi.register(id, provider)`                                               | A search or extract operation                                                                                               | [web-search](../../extensions/web-search/README.md#providers)                   |
| Tool guards          | `ToolGuards.register(name, check)` (`coding-tools.guards`)                          | A check that refuses a `bash`, `process run` or `read` call before it runs; a bash check gets `conversationId` and `callId` | [coding-tools](../../extensions/coding-tools/README.md)                         |
| CLI permission rules | `CliPermissionRules.register(name, rules)` (`cli-permissions.rules`)                | Soft or hard command rules that `cli-permissions` applies (never allow)                                                     | [cli-permissions](../../extensions/cli-permissions/README.md)                   |

## Rules that every registry follows

1. **Register in `host.onOpen`, remove in `host.onClose`.** The register call returns a function that removes the
   entry. Call it in `onClose`, so that a reload of the contributing extension registers its new code. Without the
   removal, the old entry stays and the next registration throws.
2. **The registry outlives a reload of its owner.** The owner keeps the list in a host resource. A harness release
   empties the list, and each extension registers again in its next `onOpen`. A remover that runs after the release
   does nothing.
3. **A key is unique.** A second registration of the same key throws. An owner can reserve the names of its own
   kinds: the seven automation kinds that ship are reserved for `automations`.
4. **An unknown key fails before anything is written.** A call that names a key that no extension registered fails with
   a message that names the key, and it writes no record.
5. **Validate outside the transaction, apply inside it.** A contribution checks its input before the write transaction,
   where it can read external state. Inside the transaction, it uses only documents and `emit`: a table read after
   the first table write throws. Writes to external state go into a reactor after the commit. See
   [Transactions](events.md#transactions).
6. **A contribution brings its own words.** The engine shows what the contribution declares, such as `text` for a
   branch setting, or `label`, `help` and `fields` for an automation kind. The owner's UI then needs no change for a
   new kind.
7. **A queued record keeps its keys.** If a record waits in a queue, it keeps the keys that applied when it entered.
   A submission records its gate IDs in registration order, so a gate registered later applies only to later
   submissions.

## Add a registry

Add a registry only when several extensions each add a named contribution. For one contribution, declare an
[extension point](contracts.md#services-in-apits). A new registry follows the rules above, declares its service in the
owner's `api.ts`, documents its contribution shape in the owner's README, and adds a row to the table on this page.
