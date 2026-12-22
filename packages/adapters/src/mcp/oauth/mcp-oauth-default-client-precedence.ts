import type { McpOAuthDefaultClient, McpOAuthDefaultClients } from "./mcp-oauth-default-clients.js";
import { deploymentClient } from "./mcp-oauth-default-clients.js";

type Material = Parameters<typeof deploymentClient>[0];
type Discovery = NonNullable<NonNullable<Material["oauth"]>["discoveryState"]> & {
  authorizationServerMetadata?: { authorization_endpoint?: string; token_endpoint?: string };
};

function originOf(value: string | undefined): string | undefined {
  return value && URL.canParse(value) ? new URL(value).origin : undefined;
}

/**
 * Saved discovery may predate the default and have come from the MCP server's own metadata, which
 * can name any token endpoint. Only metadata whose endpoints sit on the issuer's origin may carry
 * the operator's secret into a grant the user's client started.
 */
function issuerOwned(discovery: Discovery | undefined): boolean {
  const issuer = originOf(discovery?.authorizationServerUrl);
  const metadata = discovery?.authorizationServerMetadata;
  return (
    Boolean(issuer) &&
    originOf(metadata?.token_endpoint) === issuer &&
    originOf(metadata?.authorization_endpoint) === issuer
  );
}

/**
 * Fork: the operator's default client for a server it lists, even when the user stored a client
 * of their own or an earlier flow registered one. The deployment decides which app, and so which
 * permissions, a user grants there; upstream lets the user's client win. The user's client stays
 * stored, untouched, and is never sent to that authorization server. Undefined when the user has
 * no client of their own, where upstream already applies the default, and when the saved
 * discovery isn't the issuer's own: the user's client then stays in use until the next sign-in,
 * which discovers at the issuer. See docs/fork-default-client-precedence.md.
 */
export function overridingDefaultClient(
  material: Material,
  clients: McpOAuthDefaultClients,
  mcpEndpoint: string | null | undefined,
): McpOAuthDefaultClient | undefined {
  if (!material.oauthClient && !material.oauth?.clientInformation) return undefined;
  const discoveryState = material.oauth?.discoveryState as Discovery | undefined;
  if (!issuerOwned(discoveryState)) return undefined;
  return deploymentClient({ oauth: { discoveryState } }, clients, mcpEndpoint);
}
