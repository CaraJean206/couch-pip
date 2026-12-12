import { Router, findModuleChild, findModuleExport, getGamepadNavigationTrees } from "@decky/ui";
import { useEffect, useState } from "react";

import * as backend from "./backend";
import { State, useStore } from "./store";
import { ViewMode, ASPECT, getScreen, placeOf } from "./util";

// Ask Steam to keep its UI layer drawn over the game (like a notification
// toast) without taking the controller away from the game.
enum UIComposition {
    Hidden = 0,
    Notification = 1,
    Overlay = 2,
    Opaque = 3,
    OverlayKeyboard = 4,
}

const isCompositionHook = (fn: any) => {
    if (typeof fn !== "function") return false;
    const src = fn.toString();
    return (
        src.includes("AddMinimumCompositionStateRequest") &&
        src.includes("ChangeMinimumCompositionStateRequest") &&
        src.includes("RemoveMinimumCompositionStateRequest") &&
        !src.includes("m_mapCompositionStateRequests")
    );
};

// Older Steam builds: the hook Steam's toasts use, found by what it calls.
// Newer @decky/ui has findModuleExport; older builds only findModuleChild.
const findCompositionHook = (): ((c: UIComposition, name?: string) => void) | null => {
    try {
        return (
            findModuleExport?.(isCompositionHook) ??
            findModuleChild?.((m: any) => {
                if (typeof m !== "object" || !m) return undefined;
                for (const prop in m) if (isCompositionHook(m[prop])) return m[prop];
            }) ??
            null
        );
    } catch {
        return null;
    }
};
const moduleCompositionHook = findCompositionHook();

const REQUEST_NAME = "CouchPiP";

/** The main window's composition store. Newer Steam builds (the Vite client)
 * keep the hook above out of reach, but this store is still there and does
 * the same job. */
const compositionStore = (): any => {
    const stores = [
        (Router as any).WindowStore?.GamepadUIMainWindowInstance,
        (window as any).SteamUIStore?.WindowStore?.GamepadUIMainWindowInstance,
    ];
    for (const w of stores) {
        const store = w?.CompositionStateStore ?? w?.m_CompositionStateStore;
        if (
            typeof store?.AddMinimumCompositionStateRequest === "function" &&
            typeof store?.RemoveMinimumCompositionStateRequest === "function"
        )
            return store;
    }
    return null;
};

/** How the picture is kept over games, shown in the diagnostics panel. */
export let compositionMethod = "not started";

/** Keep Steam's UI layer (and so the picture) drawn over the running game.
 * Uses the main window's store whenever it's there, since that works on every
 * Steam build, and Steam's own hook only as a fallback. */
const OverGame = () => {
    const [store] = useState(compositionStore);
    useEffect(() => {
        if (!store) return;
        compositionMethod = "main window store";
        try {
            store.AddMinimumCompositionStateRequest(UIComposition.Notification, REQUEST_NAME);
        } catch (e) {
            compositionMethod = `store failed: ${e}`;
            return;
        }
        return () => {
            try {
                store.RemoveMinimumCompositionStateRequest(UIComposition.Notification, REQUEST_NAME);
            } catch {
                // ignore
            }
        };
    }, [store]);
    if (!store) {
        if (moduleCompositionHook) {
            compositionMethod = "Steam hook";
            moduleCompositionHook(UIComposition.Notification);
        } else {
            compositionMethod = "not found (picture only shows with Steam's menus open)";
        }
    }
    return null;
};

interface Rect {
    x: number;
    y: number;
    width: number;
    height: number;
}

/** Last bounds sent to Steam, shown in the diagnostics panel. */
export let lastBounds: Rect | null = null;

const VIEW_NAME = "couchpip";

let currentView: any = null;

/** Functions Steam's browser view offers (diagnostics, e.g. for native transparency). */
export const viewFunctions = () => {
    const names = (o: any) => {
        const out = new Set<string>();
        for (let p = o; p && p !== Object.prototype; p = Object.getPrototypeOf(p)) {
            Object.getOwnPropertyNames(p).forEach((n) => {
                try {
                    if (typeof o[n] === "function" && n !== "constructor") out.add(n);
                } catch {
                    // ignore
                }
            });
        }
        return [...out].sort();
    };
    if (!currentView) return "Open the picture first.";
    let browser: any = null;
    try {
        browser = currentView.GetBrowser();
    } catch {
        // ignore
    }
    return `View: ${names(currentView).join(", ")}\n\nBrowser: ${browser ? names(browser).join(", ") : "?"}`;
};

const Browser = ({ url, visible, bounds, devicePixels, controlling }: { url: string; visible: boolean; bounds: Rect; devicePixels: boolean; controlling: boolean }) => {
    const [{ view, browser }] = useState(() => {
        const root: any = Router.WindowStore?.GamepadUIMainWindowInstance;
        const view = root.CreateBrowserView(VIEW_NAME);
        currentView = view;
        return { view, browser: view.GetBrowser() };
    });

    useEffect(() => {
        browser.SetVisible(visible);
    }, [visible]);

    // Clicking in the page (with the remote) makes Steam give this browser real
    // focus, and then the controller goes to the page instead of Steam's menus
    // and other plugins. Unless the remote is open, keep handing focus back.
    useEffect(() => {
        if (controlling) return;
        const release = () => {
            try {
                browser.SetFocus?.(false);
            } catch {
                // ignore
            }
        };
        release();
        const timer = setInterval(release, 1000);
        return () => clearInterval(timer);
    }, [controlling, url, visible]);
    useEffect(() => {
        view.LoadURL(url);
    }, [url]);
    useEffect(() => {
        const scale = devicePixels ? getScreen().dpr : 1;
        const b = {
            x: Math.round(bounds.x * scale),
            y: Math.round(bounds.y * scale),
            width: Math.round(bounds.width * scale),
            height: Math.round(bounds.height * scale),
        };
        lastBounds = b;
        browser.SetBounds(b.x, b.y, b.width, b.height);
    }, [bounds.x, bounds.y, bounds.width, bounds.height, devicePixels]);
    useEffect(() => () => {
        view.Destroy();
    }, []);

    return null;
};

/** Width of Steam's side menu and Quick Access Menu when they're open. */
const getObstructions = () => {
    const trees = getGamepadNavigationTrees();
    const widthOf = (id: string) => {
        const win = trees.find((t: any) => t?.id === id)?.m_Root?.m_element?.ownerDocument?.defaultView;
        return win && !win.document.hidden ? win.outerWidth : 0;
    };
    // The on-screen keyboard isn't avoided: the picture is hidden whenever the
    // plugin asks you to type, and Steam can keep the keyboard loaded while it's
    // not showing, which would wrongly block the bottom of the screen.
    return { nav: widthOf("MainNavMenuContainer"), qam: widthOf("QuickAccess-NA") };
};

const useObstructions = () => {
    const [state, setState] = useState(getObstructions());
    useEffect(() => {
        const timer = setInterval(() => {
            setState((cur) => {
                const next = getObstructions();
                return next.nav === cur.nav && next.qam === cur.qam ? cur : next;
            });
        }, 250);
        return () => clearInterval(timer);
    }, []);
    return state;
};

export const computeBounds = (s: State, obs: { nav: number; qam: number }): Rect => {
    const screen = getScreen();
    // Space not covered by Steam's side menu or Quick Access Menu.
    const area = {
        x: obs.nav,
        y: 0,
        width: screen.width - obs.nav - obs.qam,
        height: screen.height,
    };

    if (s.viewMode === ViewMode.Remote) {
        // Big view at the top, leaving the bottom of the screen for the
        // remote's button guide.
        const m = Math.round(screen.height * 0.03);
        // End just above the guide once we know where it is on this screen.
        const guideTop = s.remoteGuideTop ?? screen.height * 0.68;
        const height = Math.round(Math.min(screen.height * 0.75, Math.max(screen.height * 0.3, guideTop - m * 2)));
        return { x: area.x + m, y: m, width: area.width - m * 2, height };
    }

    const margin = Math.round(screen.height * (s.viewMode === ViewMode.Expand ? 0.04 : s.margin));
    const box = { x: area.x + margin, y: area.y + margin, width: area.width - margin * 2, height: area.height - margin * 2 };

    if (s.viewMode === ViewMode.Expand) return box;

    // The picture's real place uses the whole screen, so it doesn't move when
    // Steam's menus open and close.
    const full = { x: margin, y: margin, width: screen.width - margin * 2, height: screen.height - margin * 2 };

    let width = Math.round(screen.width * s.size);
    let height = Math.round(width * ASPECT);
    // Never bigger than the screen.
    if (width > full.width) {
        width = full.width;
        height = Math.round(width * ASPECT);
    }
    if (height > full.height) {
        height = full.height;
        width = Math.round(height / ASPECT);
    }

    // Place anywhere on screen: 0 = left/top edge, 1 = right/bottom edge.
    const [fx, fy] = placeOf(s);
    let x = full.x + fx * Math.max(0, full.width - width);
    const y = full.y + fy * Math.max(0, full.height - height);

    // Only if Steam's Quick Access Menu or side menu would cover the picture,
    // slide it sideways just far enough to stay visible while the menu is open.
    if (obs.qam > 0) {
        const limit = screen.width - obs.qam - margin;
        if (x + width > limit) x = Math.max(margin, limit - width);
    }
    if (obs.nav > 0) {
        const limit = obs.nav + margin;
        if (x < limit) x = Math.min(limit, Math.max(margin, screen.width - obs.qam - margin - width));
    }
    return { x: Math.round(x), y: Math.round(y), width, height };
};

/** Connect to the page as soon as it loads, so scrollbars hide and auto-fill works. */
const useAutoAttach = (
    url: string, autofill: boolean, safe: boolean, dark: string, opacity: number, volume: number | null,
) => {
    useEffect(() => {
        let cancelled = false;
        (async () => {
            await backend.setOptions(autofill, safe, dark, opacity, volume);
            // Safe mode only connects when the remote is used, unless dark mode or
            // transparency need the connection (they don't change the page itself).
            if (safe && dark === "off" && opacity >= 0.999) return;
            const r = await backend.ensureAttached(url, 20);
            if (!cancelled && !r.ok) console.warn("Couch PiP: couldn't connect to page", r.error);
        })();
        return () => {
            cancelled = true;
        };
    }, [url, autofill, safe, dark, opacity, volume]);
};

const Pip = () => {
    const s = useStore();
    useAutoAttach(s.url, s.autofill, s.safe, s.dark, s.opacity, s.volume);
    const obs = useObstructions();
    const bounds = computeBounds(s, s.viewMode === ViewMode.Remote ? { nav: 0, qam: 0 } : obs);
    return (
        <Browser
            url={s.url}
            visible={s.visible}
            bounds={bounds}
            devicePixels={s.useDevicePixels}
            controlling={s.viewMode === ViewMode.Remote}
        />
    );
};

export const PipOuter = () => {
    const { viewMode } = useStore();
    if (viewMode === ViewMode.Closed) return null;
    return (
        <>
            <OverGame />
            <Pip />
        </>
    );
};
