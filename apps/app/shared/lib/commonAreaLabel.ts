import { isSingleLayout } from "@repo/next-config/app-layout";

type NavbarCopy = {
    environmentCommon: string;
    environmentCommonSingle: string;
};

export const commonAreaLabel = (navbarCopy: NavbarCopy): string =>
    isSingleLayout()
        ? navbarCopy.environmentCommonSingle
        : navbarCopy.environmentCommon;
