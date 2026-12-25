import type { ComponentProps, ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useMDXComponents } from "../mdx-components";

vi.mock("next/link", () => ({
    default: (props: ComponentProps<"a">) => <a data-client-link {...props} />,
}));

// biome-ignore lint/correctness/useHookAtTopLevel: a plain lookup, named as a hook by the MDX convention
const components = useMDXComponents() as Record<
    string,
    ComponentType<Record<string, unknown>>
>;

const render = (name: string, props: Record<string, unknown>) => {
    const Component = components[name] as ComponentType<
        Record<string, unknown>
    >;
    return renderToStaticMarkup(<Component {...props} />);
};

describe("article MDX components", () => {
    afterEach(() => {
        vi.unstubAllEnvs();
    });

    it("loads a panel path as a new document in the single layout", () => {
        expect(render("a", { href: "/en/sign-up" })).toContain(
            "data-client-link"
        );

        vi.stubEnv("NEXT_PUBLIC_APP_LAYOUT", "single");

        expect(render("a", { href: "/en/sign-up" })).not.toContain(
            "data-client-link"
        );
        expect(render("a", { href: "/en/blog" })).toContain("data-client-link");
    });

    it("demotes a markdown h1, which the page already has", () => {
        expect(render("h1", { children: "Title" })).toBe("<h2>Title</h2>");
    });

    it("opens only external links in a new tab", () => {
        expect(render("a", { href: "https://example.com" })).toContain(
            'rel="noopener noreferrer" target="_blank"'
        );
        expect(render("a", { href: "/en/pricing" })).not.toContain("target=");
    });

    it("lets the keyboard reach what scrolls", () => {
        expect(render("pre", {})).toBe('<pre tabindex="0"></pre>');
        expect(render("table", {})).toContain('tabindex="0"');
    });

    it("stops on a markdown image", () => {
        expect(() => render("img", { src: "./photo.png" })).toThrow(
            "Import the image and use <Image>: ./photo.png"
        );
    });
});
