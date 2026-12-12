# Testing

## Fast tests

Test the behavior at the smallest boundary that can prove the result. Call the function or action directly when
possible. Use temporary files for file behavior, a small test harness for state, and mocks for other services.

Do not start a full Ultimate server by default. `fauxServer()` starts a real server in the test process. The model
responses are scripted, but the server startup is real. Use at most one full server start per extension's fast
suite. Keep that start for the critical path that needs real runtime behavior. Use `test/e2e/` for tests that must
prove a restart or isolation between servers. Use a browser only when browser behavior is part of the check.

Use `sourceCopy()` only when a smaller fixture cannot prove the result. If tests need the same source tree, share
one copy only if the tests do not modify it. Give each test separate settings and storage. If a test must change
the source tree, give it a separate copy.

## Time target

Target less than 10 seconds for each extension's fast suite. Run `pnpm test --run extensions/<name>/` three times
on the same machine, with no other suite active. Use the median elapsed time. Include setup and cleanup in that
time. If a suite reaches 10 seconds, look for slow fixtures, repeated server starts, and work that a smaller test
can replace. The target is a signal to investigate, not a requirement to land a change.
