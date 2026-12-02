import { SignUpFormClient } from "./sign-up-form-client";

type SignUpFormProps = {
    readonly available: boolean;
};

export const SignUpForm = ({ available }: SignUpFormProps) => (
    <SignUpFormClient available={available} />
);
