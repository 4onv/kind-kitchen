import { fetchWithTimeout } from "./network";
import { parseConnection, type KitchenConnection } from "./connection";

export const HOSTED_API =
  "https://kind-kitchen-communihacks.xuechuifengxiaoxiami.chatgpt.site/api/mobile";
export type CloudConnection = KitchenConnection & {
  expiresAt: number;
  recipeSearch: boolean;
  naturalVoice: boolean;
};

/** The app receives a limited session; provider keys never leave the server. */
export async function connectToCloud(
  base: string,
  previous: KitchenConnection | null,
  signal?: AbortSignal,
): Promise<CloudConnection> {
  const oldToken = previous?.base === base ? previous.token : "";
  const session = (token: string) =>
    fetchWithTimeout(
      base + "/session",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: "Bearer " + token } : {}),
        },
        body: "{}",
        signal,
      },
      12000,
    );
  let response = await session(oldToken);
  if (response.status === 401 && oldToken) response = await session("");
  if (!response.ok)
    throw new Error("The online kitchen is unavailable. Try again shortly.");
  const body = await response.json();
  const connection = parseConnection({
    base,
    token: body.token,
    expiresAt: body.expiresAt,
  });
  if (
    !connection ||
    typeof body.expiresAt !== "number" ||
    !Number.isFinite(body.expiresAt) ||
    body.expiresAt <= Date.now()
  )
    throw new Error("The online kitchen could not finish connecting.");
  const status = await fetchWithTimeout(
    base + "/connection",
    {
      headers: { Authorization: "Bearer " + connection.token },
      signal,
    },
    8000,
  );
  if (!status.ok) throw new Error("The online kitchen is unavailable.");
  const capabilities = await status.json();
  if (capabilities.ok !== true)
    throw new Error("The online kitchen is unavailable.");
  return {
    ...connection,
    expiresAt: body.expiresAt,
    recipeSearch: capabilities.recipeSearch === true,
    naturalVoice: capabilities.naturalVoice === true,
  };
}
