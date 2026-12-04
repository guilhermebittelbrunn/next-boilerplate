import type { ReactNode } from "react";
import ClientLayout from "../clientLayout";

export default function SignInLayout({
    children,
}: {
    readonly children: ReactNode;
}) {
    return <ClientLayout>{children}</ClientLayout>;
}
