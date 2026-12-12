import { NextResponse, type NextRequest } from "next/server";

/**
 * Suggestions d'adresses (Google Places Autocomplete, API « New ») pour le
 * champ « Adresse de la propriété ». La clé reste côté serveur.
 * Sans clé ou en cas d'erreur : liste vide (le champ reste un champ texte normal).
 */

type Suggestion = { text: string; main: string; secondary: string };
type PlacesResponse = {
  suggestions?: {
    placePrediction?: {
      text?: { text?: string };
      structuredFormat?: { mainText?: { text?: string }; secondaryText?: { text?: string } };
    };
  }[];
};

// Garde-fou contre l'abus du quota Google : 60 requêtes / minute par adresse IP (par instance).
const hits = new Map<string, { n: number; t: number }>();
function limited(ip: string): boolean {
  const now = Date.now();
  const h = hits.get(ip);
  if (!h || now - h.t > 60_000) {
    hits.set(ip, { n: 1, t: now });
    if (hits.size > 10_000) hits.clear();
    return false;
  }
  h.n += 1;
  return h.n > 60;
}

export async function GET(req: NextRequest) {
  const key = process.env.GOOGLE_MAPS_API_KEY;
  const q = (req.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 200);
  const session = (req.nextUrl.searchParams.get("s") ?? "").replace(/[^\w-]/g, "").slice(0, 64);
  const empty = NextResponse.json({ suggestions: [] as Suggestion[] });
  if (!key || q.length < 3) return empty;

  // Uniquement depuis l'app elle-même.
  const origin = req.headers.get("origin") ?? req.headers.get("referer") ?? "";
  if (origin && !origin.startsWith(req.nextUrl.origin)) return empty;

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (limited(ip)) return NextResponse.json({ suggestions: [] }, { status: 429 });

  try {
    const res = await fetch("https://places.googleapis.com/v1/places:autocomplete", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": key,
        "X-Goog-FieldMask":
          "suggestions.placePrediction.text.text,suggestions.placePrediction.structuredFormat",
      },
      body: JSON.stringify({
        input: q,
        languageCode: "fr-CA",
        regionCode: "ca",
        includedRegionCodes: ["ca"],
        // Favorise la région de Lévis / Québec sans exclure le reste.
        locationBias: { circle: { center: { latitude: 46.8, longitude: -71.2 }, radius: 50000 } },
        ...(session ? { sessionToken: session } : {}),
      }),
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) {
      console.error("places autocomplete:", res.status, (await res.text()).slice(0, 300));
      return empty;
    }
    const data = (await res.json()) as PlacesResponse;
    const suggestions: Suggestion[] = (data.suggestions ?? [])
      .map((s) => s.placePrediction)
      .filter((p): p is NonNullable<typeof p> => Boolean(p?.text?.text))
      .slice(0, 5)
      .map((p) => ({
        text: p.text!.text!.replace(/, Canada$/, ""),
        main: p.structuredFormat?.mainText?.text ?? p.text!.text!,
        secondary: (p.structuredFormat?.secondaryText?.text ?? "").replace(/, Canada$/, ""),
      }));
    return NextResponse.json({ suggestions }, { headers: { "Cache-Control": "private, max-age=300" } });
  } catch (err) {
    console.error("places autocomplete:", err);
    return empty;
  }
}
