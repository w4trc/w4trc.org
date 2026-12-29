import { buildSearchIndex } from "@/lib/searchIndex";

export const prerender = true;

export async function GET() {
  return new Response(JSON.stringify(await buildSearchIndex()), {
    headers: { "Content-Type": "application/json" },
  });
}
