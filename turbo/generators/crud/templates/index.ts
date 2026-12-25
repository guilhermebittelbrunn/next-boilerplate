import type { Resource } from "../answers";
import { apiFiles } from "./api";
import { appFiles } from "./app";
import { i18nFiles } from "./i18n";
import { sdkFiles } from "./sdk";
import type { GeneratedFile } from "./shared";
import { testFiles } from "./tests";

export const newFiles = (resource: Resource): GeneratedFile[] => [
    ...sdkFiles(resource),
    ...apiFiles(resource),
    ...appFiles(resource),
    ...i18nFiles(resource),
    ...testFiles(resource),
];
