export async function POST() {
  return Response.json(
    { error: "This early web prototype has retired. Please use the Kind Kitchen mobile app for guided recipes." },
    { status: 410, headers: { "Cache-Control": "no-store" } },
  );
}
