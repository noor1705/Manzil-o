import pkg from "../package.json";

/** Single source of truth for the deployable frontend version. */
export const APP_VERSION: string = pkg.version;
