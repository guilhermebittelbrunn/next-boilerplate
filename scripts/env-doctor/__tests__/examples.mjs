import path from "node:path";
import { REPO_ROOT, readAppEnv } from "../envFiles.mjs";

export const APPS = ["api", "app", "web"];

export const exampleFile = (app) =>
    path.join(REPO_ROOT, "apps", app, ".env.example");

export const exampleEnvs = () =>
    Object.fromEntries(
        APPS.map((app) => [
            app,
            readAppEnv({ app, file: exampleFile(app) }).values,
        ])
    );
