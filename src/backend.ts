import { callable } from "./decky";
import { setState } from "./store";

export interface Result<T = any> {
    ok: boolean;
    result?: T;
    error?: string;
}

export const attach = callable<[url: string], Result & { url?: string; title?: string; id?: string }>("attach");
export const detach = callable<[], Result>("detach");
export const listTargets = callable<[], { ok: boolean; error?: string; attached?: string; targets?: { id: string; type: string; title: string; url: string }[] }>("list_targets");
export const nav = callable<[direction: "up" | "down" | "left" | "right"], Result<string>>("nav");
export const click = callable<[], Result<string>>("click");
export const key = callable<[name: string], Result<string>>("key");
export const insertText = callable<[text: string], Result<string>>("insert_text");
export const media = callable<[action: string, amount: number], Result<any>>("media");
export const back = callable<[], Result<string>>("back");
export const reload = callable<[], Result>("reload");
export const setOptions = callable<[autofill: boolean, safe: boolean, dark: string, opacity: number, volume: number | null], Result>("set_options");
export const listInputDevices = callable<[], { ok: boolean; error?: string; user?: string; devices?: { name: string; events: string[]; readable: string[]; abs: string }[]; hidraw?: { dev: string; readable: boolean }[] }>("list_input_devices");
export interface PadStatus { ok: boolean; devices: number; reports: number; touches: number; sent: number; error: string }
export const padsStart = callable<[], PadStatus>("pads_start");
export const padsStop = callable<[], Result>("pads_stop");
export const padsStatus = callable<[], PadStatus>("pads_status");
export const snapshot = callable<[], Result<string>>("snapshot");
export const drmCheck = callable<[], Result<string>>("drm_check");
export const fillStatus = callable<[], Result<any>>("fill_status");
export const pointer = callable<[dx: number, dy: number, wheel: number, click: boolean], Result<string>>("pointer");

/** Connect to the PiP page, retrying while it loads. */
export const ensureAttached = async (url: string, tries = 8): Promise<Result> => {
    let last: Result = { ok: false, error: "not tried" };
    for (let i = 0; i < tries; i++) {
        last = await attach(url);
        if (last.ok) return last;
        await new Promise((r) => setTimeout(r, 500));
    }
    return last;
};

/** Run a remote action, attaching first (once) if the page isn't connected. */
export const withPage = async <T>(url: string, action: () => Promise<Result<T>>): Promise<Result<T>> => {
    let res = await action();
    if (!res.ok && /not connected|session closed|websocket closed/i.test(res.error ?? "")) {
        const a = await ensureAttached(url, 4);
        if (!a.ok) return { ok: false, error: a.error };
        res = await action();
    }
    return res;
};

/** Change the volume and remember it, so it's kept when the site resets it. */
export const changeVolume = async (amount: number): Promise<Result<any>> => {
    const r = await media("volume", amount);
    const m = r.ok && typeof r.result === "string" ? /Volume (\d+)%/.exec(r.result) : null;
    if (m) setState({ volume: Math.min(1, Number(m[1]) / 100) });
    return r;
};

// ---- Jellyfin ----------------------------------------------------------------

export interface JfStatus { ok: boolean; ready: boolean; server: string; serverName: string; user: string; error?: string }
export interface JfItem {
    id: string; name: string; type: string; sub: string; runtime: number; resume: number; played: boolean;
    seriesId?: string; seasonId?: string; albumId?: string; artist: string; album: string;
}
export interface JfNow { kind: "audio" | "video" | null; title?: string; sub?: string; playing?: boolean; pos?: number; dur?: number; index?: number; count?: number; error?: string; together?: JfTogether; volume?: number; told?: string }

export const jfStatus = callable<[], JfStatus>("jf_status");
export const jfLogin = callable<[server: string, username: string, password: string], JfStatus>("jf_login");
export const jfLogout = callable<[], JfStatus>("jf_logout");
export const jfBrowse = callable<[view: string, parent: string, term: string, start: number], { ok: boolean; error?: string; items?: JfItem[]; total?: number }>("jf_browse");
export const jfPrepare = callable<[itemId: string, context: string, shuffle: boolean, resume: boolean], { ok: boolean; error?: string; kind?: "audio" | "video"; url?: string; title?: string; count?: number }>("jf_prepare");
export const jfStart = callable<[url: string], Result>("jf_start");
export const jfControl = callable<[action: "toggle" | "next" | "prev" | "stop" | "status" | "volUp" | "volDown"], Result<any>>("jf_control");
export interface JfGroup { id: string; name: string; state: string; people: string[] }
export interface JfTogether { group: { id: string; name: string } | null; state: string; people: string[]; note: string }
export const jfTogetherUrl = callable<[], { ok: boolean; error?: string; url?: string }>("jf_together_url");
export const jfTogether = callable<[action: "list" | "create" | "join" | "leave" | "info", arg: string, url: string], Result<any>>("jf_together");
