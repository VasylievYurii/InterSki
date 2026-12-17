// The website has its own check (app-update.ts): phones use ota.native.ts.
export const useOtaReady = () => false;
export async function restartIntoUpdate() {}
/** When the running code was published, or null when it isn't known. */
export const runningCodeDate = (): Date | null => null;
