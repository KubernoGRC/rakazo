# Fork patch set: default client precedence

Upstream lets an operator register OAuth clients once for every user, through
`MCP_OAUTH_DEFAULT_CLIENTS` or **Settings**. A default applies only when the user entered
no client of their own and the authorization server registered none. The user's client
wins otherwise.

This fork reverses that for the MCP servers a default lists. The default is used even when
the user stored a client, or an earlier flow registered one. The deployment decides which
app, and so which permissions, a user can grant there. Servers a default doesn't list keep
upstream's behaviour.

- The user's client stays stored, untouched, and is never sent to that authorization
  server: not in the authorization request, the code exchange or a refresh.
- The override needs saved discovery whose authorization and token endpoints sit on the
  issuer's origin. A grant saved earlier may hold the MCP server's own metadata, which can
  name any token endpoint, so it keeps using the user's client until the next sign-in, which
  discovers at the issuer. The operator's secret never goes to an endpoint off the issuer.
- A grant obtained through the user's client with issuer-owned discovery refreshes through
  the default, so it fails and the user signs in again once.
- Discovery for a listed server always comes from the authorization server itself, never
  from metadata the MCP server mirrors.
- Like upstream's defaults, none of this applies to stdio servers.

Configure defaults as upstream documents: `MCP_OAUTH_DEFAULT_CLIENTS` is a JSON object
keyed by issuer URL, and each entry lists its MCP server origins in `servers`. A client
saved in **Settings** replaces the environment's. This replaced the fork's own
`MCP_OAUTH_CLIENTS` / `MCP_OAUTH_CLIENT_<LABEL>_*` settings, which are no longer read.

## Where it touches upstream files

- `packages/adapters/src/mcp/oauth/mcp-oauth-provider.ts` and `mcp-oauth.ts`: `resolveClientInformation` and the provider's
  `userClient` / `deploymentClient` prefer a default that supersedes the user's client, and
  `begin` discovers at the issuer for every listed server.
- `packages/adapters/src/mcp/oauth/mcp-oauth.test.ts`: upstream's precedence cases, rewritten to
  this behaviour.

Everything else is in `packages/adapters/src/mcp/oauth/mcp-oauth-default-client-precedence.ts` and its
test.
