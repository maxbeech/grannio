/** The auth metadata is supplied by the signed-in user's trusted auth session. */
export function testUserProperty(authMetadata: unknown): "true" | undefined {
  if (!authMetadata || typeof authMetadata !== "object") return undefined;
  return (authMetadata as { is_test?: unknown }).is_test === true ? "true" : undefined;
}
