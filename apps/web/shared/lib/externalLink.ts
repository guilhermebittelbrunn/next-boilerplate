export const isExternal = (href: string) => href.startsWith("http");

export const externalLinkProps = (href: string) =>
    isExternal(href)
        ? { rel: "noopener noreferrer", target: "_blank" }
        : { rel: undefined, target: undefined };
