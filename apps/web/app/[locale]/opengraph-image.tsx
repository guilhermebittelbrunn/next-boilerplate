import { getPublishedLocales } from "@repo/internationalization/utils";
import {
    OPEN_GRAPH_IMAGE_SIZE,
    resolveOpenGraphCard,
} from "@/shared/lib/openGraph";
import { renderOpenGraphImage } from "@/shared/lib/openGraphImage";

export const size = OPEN_GRAPH_IMAGE_SIZE;
export const contentType = "image/png";

export function generateStaticParams() {
    return getPublishedLocales().map((locale) => ({ locale }));
}

export default async function OpenGraphImage({
    params,
}: {
    params: Promise<{ locale: string }>;
}) {
    const { locale } = await params;
    return renderOpenGraphImage(resolveOpenGraphCard(locale));
}
