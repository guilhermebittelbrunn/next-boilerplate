import type { ReactNode } from "react";
import ClientLayout from "../clientLayout";

export default function SignUpLayout({
    children,
}: {
    readonly children: ReactNode;
}) {
    return <ClientLayout>{children}</ClientLayout>;
}
