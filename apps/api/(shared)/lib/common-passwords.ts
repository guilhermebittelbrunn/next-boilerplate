import { COMMON_PASSWORD_LIST } from "./common-password-list";

const COMMON_PASSWORDS = new Set(COMMON_PASSWORD_LIST.split("\n"));

export const isCommonPassword = (password: string): boolean =>
    COMMON_PASSWORDS.has(password.toLowerCase());
