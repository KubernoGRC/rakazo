import type { McpOAuthDefaultClient, McpOAuthDefaultClients } from "./mcp-oauth-default-clients.js";
import { deploymentClient } from "./mcp-oauth-default-clients.js";

type Material = Parameters<typeof deploymentClient>[0];

/**
 * Fork: the operator's default client for a server it lists, even when the user stored a client
 * of their own or an earlier flow registered one. The deployment decides which app, and so which
 * permissions, a user grants there; upstream lets the user's client win. The user's client stays
 * stored, untouched, and is never sent to that authorization server. Undefined when the user has
 * no client of their own, where upstream already applies the default. See
 * docs/fork-default-client-precedence.md.
 */
export function overridingDefaultClient(
  material: Material,
  clients: McpOAuthDefaultClients,
  mcpEndpoint: string | null | undefined,
): McpOAuthDefaultClient | undefined {
  if (!material.oauthClient && !material.oauth?.clientInformation) return undefined;
  const discoveryState = material.oauth?.discoveryState;
  return deploymentClient({ oauth: { discoveryState } }, clients, mcpEndpoint);
}
