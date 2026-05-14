import { NextRequest, NextResponse } from "next/server";

const CH_BASE = "https://api.company-information.service.gov.uk";

function basicAuthHeader(apiKey: string): string {
  const token = Buffer.from(`${apiKey}:`, "utf8").toString("base64");
  return `Basic ${token}`;
}

export async function GET(request: NextRequest) {
  const sic = request.nextUrl.searchParams.get("sic");
  if (!sic?.trim()) {
    return NextResponse.json(
      { error: "Укажите параметр sic (код UK SIC 2007)." },
      { status: 400 },
    );
  }

  const apiKey = process.env.COMPANIES_HOUSE_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          "Не задан COMPANIES_HOUSE_API_KEY. Добавьте ключ в .env.local (см. .env.example).",
      },
      { status: 500 },
    );
  }

  const itemsPerPage = Math.min(
    25,
    Math.max(
      1,
      Number(request.nextUrl.searchParams.get("items_per_page") ?? 20) || 20,
    ),
  );

  const url = new URL(`${CH_BASE}/advanced-search/companies`);
  url.searchParams.set("sic_codes", sic.trim());
  url.searchParams.set("items_per_page", String(itemsPerPage));
  url.searchParams.set("start_index", "0");

  const upstream = await fetch(url.toString(), {
    headers: {
      Authorization: basicAuthHeader(apiKey),
      Accept: "application/json",
    },
    next: { revalidate: 0 },
  });

  const bodyText = await upstream.text();
  if (!upstream.ok) {
    return NextResponse.json(
      {
        error: "Ответ Companies House неуспешен",
        status: upstream.status,
        detail: bodyText.slice(0, 500),
      },
      { status: upstream.status >= 500 ? 502 : upstream.status },
    );
  }

  try {
    const data = JSON.parse(bodyText) as unknown;
    return NextResponse.json(data);
  } catch {
    return NextResponse.json(
      { error: "Не удалось разобрать JSON от Companies House" },
      { status: 502 },
    );
  }
}
