import { SignUpFormClient } from "./sign-up-form-client";

type SignUpFormProps = {
    readonly available: boolean;
    readonly inviteOnly: boolean;
    readonly waitlistHref: string | null;
};

export const SignUpForm = (props: SignUpFormProps) => (
    <SignUpFormClient {...props} />
);
