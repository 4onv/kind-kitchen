import { env } from "cloudflare:workers";
import { adaptRecipe } from "../../../lib/gemini";
export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin)
    return Response.json(
      { error: "Please use the recipe editor on this site." },
      { status: 403 },
    );
  try {
    const raw = await request.text();
    if (raw.length > 15000)
      return Response.json(
        { error: "Please keep the recipe under 12,000 characters." },
        { status: 413 },
      );
    let body;
    try {
      body = JSON.parse(raw);
    } catch {
      return Response.json(
        { error: "Please send a valid recipe." },
        { status: 400 },
      );
    }
    if (
      typeof body?.source !== "string" ||
      body.source.trim().length < 30 ||
      body.source.length > 12000
    )
      return Response.json(
        { error: "Include a recipe between 30 and 12,000 characters." },
        { status: 400 },
      );
    const vars = env as unknown as Record<string, string | undefined>;
    const key = vars.GEMINI_API_KEY;
    if (!key)
      return Response.json(
        {
          error:
            "Gemini is not connected yet. You can try Open example draft below; a developer can add the server API key to enable adaptation.",
        },
        { status: 503 },
      );
    const recipe = await adaptRecipe(
      body.source.trim(),
      key,
      vars.GEMINI_MODEL || "gemini-3.8-flash",
    );
    return Response.json(
      { recipe },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    return Response.json(
      {
        error:
          e instanceof Error && e.name !== "TimeoutError"
            ? e.message
            : "The recipe took too long to adapt. Please try again.",
      },
      { status: 502 },
    );
  }
}
