import { defaults, type Config } from "../shared/types";
export async function preferences(): Promise<Config> {
  const { prefs } = await chrome.storage.local.get("prefs");
  return { ...defaults, ...(prefs as Partial<Config>), auto: false };
}
export function save(config: Config) {
  return chrome.storage.local.set({
    prefs: { ...config, auto: false, options: [], startAt: 0 },
  });
}
