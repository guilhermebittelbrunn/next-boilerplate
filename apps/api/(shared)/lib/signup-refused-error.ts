export type SignupRefusalCode =
    | "AUTH_SIGN_UP_CLOSED"
    | "AUTH_SIGN_UP_INVITE_REQUIRED";

export class SignupRefusedError extends Error {
    readonly code: SignupRefusalCode;

    constructor(code: SignupRefusalCode) {
        super(code);
        this.name = "SignupRefusedError";
        this.code = code;
    }
}
