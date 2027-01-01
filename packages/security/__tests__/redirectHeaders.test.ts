import { describe, expect, it } from "vitest";
import { applySecurityHeaders, buildApiOptions } from "../middleware";

const REDIRECT_STATUSES = Object.values({
    moved: 301,
    found: 302,
    seeOther: 303,
    temporary: 307,
    permanent: 308,
});

describe("applySecurityHeaders e o referrer", () => {
    it.each(REDIRECT_STATUSES)(
        "não envia política de referrer em um redirect %i, para o site de origem sobreviver",
        (status) => {
            const response = applySecurityHeaders(
                new Response(null, {
                    status,
                    headers: { location: "/pt-br" },
                }),
                buildApiOptions()
            );

            expect(response.headers.get("referrer-policy")).toBeNull();
            expect(response.headers.get("content-security-policy")).toContain(
                "default-src"
            );
        }
    );

    it("envia no-referrer em uma resposta que não redireciona", () => {
        const response = applySecurityHeaders(
            new Response("ok"),
            buildApiOptions()
        );

        expect(response.headers.get("referrer-policy")).toBe("no-referrer");
    });
});
