import { describe, expect, it } from "vitest";
import { overridingDefaultClient } from "./mcp-oauth-default-client-precedence.js";
import { parseMcpOAuthDefaultClients } from "./mcp-oauth-default-clients.js";

const defaults = parseMcpOAuthDefaultClients(
  JSON.stringify({
    "https://auth.example.test": {
      client_id: "default-client",
      client_secret: "default-secret",
      servers: ["https://mcp.example.test"],
    },
  }),
);
const endpoint = "https://mcp.example.test/mcp";
const userClient = { client_id: "user-client", client_secret: "user-secret" };

function discovery(token: string, authorize = "https://auth.example.test/authorize") {
  return {
    authorizationServerUrl: "https://auth.example.test",
    authorizationServerMetadata: { authorization_endpoint: authorize, token_endpoint: token },
  };
}

describe("overridingDefaultClient", () => {
  it("supersedes the user's client when the saved discovery is the issuer's own", () => {
    const material = {
      oauthClient: userClient,
      oauth: { discoveryState: discovery("https://auth.example.test/token") },
    };
    expect(overridingDefaultClient(material, defaults, endpoint)?.client_id).toBe("default-client");
  });

  it("supersedes a client registered earlier too", () => {
    const material = {
      oauth: {
        clientInformation: { client_id: "registered" },
        discoveryState: discovery("https://auth.example.test/token"),
      },
    };
    expect(overridingDefaultClient(material, defaults, endpoint)?.client_id).toBe("default-client");
  });

  // A grant saved before the default existed may hold the MCP server's own metadata. Refreshing
  // it with the default would send the operator's secret to whatever token endpoint that names.
  it.each([
    ["a third-party token endpoint", discovery("https://elsewhere.example.test/token")],
    ["a token endpoint on the MCP server", discovery("https://mcp.example.test/token")],
    [
      "a third-party authorization endpoint",
      discovery("https://auth.example.test/token", "https://elsewhere.example.test/authorize"),
    ],
    ["no metadata", { authorizationServerUrl: "https://auth.example.test" }],
  ])("leaves the user's client in place for saved discovery with %s", (_, discoveryState) => {
    const material = { oauthClient: userClient, oauth: { discoveryState } };
    expect(overridingDefaultClient(material, defaults, endpoint)).toBeUndefined();
  });

  it("leaves a user without a client of their own to upstream's default path", () => {
    const material = { oauth: { discoveryState: discovery("https://auth.example.test/token") } };
    expect(overridingDefaultClient(material, defaults, endpoint)).toBeUndefined();
  });

  it("never applies to a server the operator did not list", () => {
    const material = {
      oauthClient: userClient,
      oauth: { discoveryState: discovery("https://auth.example.test/token") },
    };
    expect(overridingDefaultClient(material, defaults, "https://other.example.test/mcp")).toBe(
      undefined,
    );
  });
});
