Notices as small toasts centred under the header, so they never cover the sidebar or an open right panel: what the server reports with `notice` events (a failed conversation refresh, an unknown document) and what the browser reports itself (a failed command, unsaved UI state). Info fades after 5 s, warnings after 9 s, errors after 15 s; hovering keeps them, and each can be dismissed.

A server notice is also durable: the host records it as one `ultimate.notice` event (`core` for its own and the extension manager's notices, the extension's name for a facet's), and the Inbox (`extensions/inbox`) lists it until the user dismisses it. A toast is therefore not the only record of a notice that a user was not looking at. An extension may raise one as a toast only, with `host.notice(message, { record: false })`, when the Inbox already holds the same problem as an item of its own.

An `overlay` slot component over `useNotices()`; the last four show at once.
