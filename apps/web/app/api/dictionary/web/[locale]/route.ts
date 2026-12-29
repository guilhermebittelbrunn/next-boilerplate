import { getClientDictionary } from "@repo/internationalization/server";
import { locales } from "@repo/internationalization/utils";

export const dynamic = "force-static";
export const dynamicParams = false;
export const generateStaticParams = () => locales.map((locale) => ({ locale }));

export async function GET(
    _request: Request,
    { params }: { params: Promise<{ locale: string }> }
) {
    return Response.json(getClientDictionary("web", (await params).locale));
}
