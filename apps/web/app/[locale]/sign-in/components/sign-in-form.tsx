import type { SignInMethod } from "@repo/auth/last-sign-in-method";
import { SignInFormClient } from "./sign-in-form-client";

type SignInFormProps = {
    readonly lastSignInMethod?: SignInMethod | null;
};

export const SignInForm = ({ lastSignInMethod = null }: SignInFormProps) => (
    <SignInFormClient lastSignInMethod={lastSignInMethod} />
);
