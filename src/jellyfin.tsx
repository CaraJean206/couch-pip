// Jellyfin built in: sign in once, browse movies and shows from the panel,
// and play them in the picture. (Music is Couch Tunes' job.)
import {
    ButtonItem,
    ConfirmModal,
    DialogButton,
    Focusable,
    ModalRoot,
    PanelSection,
    PanelSectionRow,
    TextField,
    showModal,
} from "@decky/ui";
import { useEffect, useState } from "react";
import { FaPause, FaPlay, FaStepBackward, FaStepForward, FaStop, FaUserFriends, FaVolumeDown, FaVolumeUp } from "react-icons/fa";

import * as backend from "./backend";
import { JfGroup, JfItem, JfNow, JfStatus, JfTogether } from "./backend";
import { toaster } from "./decky";
import { useHidePip } from "./modals";
import { getState, setState } from "./store";
import { ViewMode } from "./util";

let statusCache: JfStatus | null = null;
const statusListeners = new Set<(s: JfStatus) => void>();
const refreshStatus = async () => {
    const s = await backend.jfStatus();
    statusCache = s;
    statusListeners.forEach((l) => l(s));
    return s;
};
const useJfStatus = () => {
    const [s, set] = useState<JfStatus | null>(statusCache);
    useEffect(() => {
        statusListeners.add(set);
        refreshStatus();
        return () => {
            statusListeners.delete(set);
        };
    }, []);
    return s;
};

const notify = (body: string) => {
    try {
        toaster?.toast({ title: "Jellyfin", body });
    } catch {
        // toasts are a convenience only
    }
};

const time = (s: number) => {
    s = Math.max(0, Math.floor(s || 0));
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    return (h ? `${h}:${String(m).padStart(2, "0")}` : `${m}`) + `:${String(sec).padStart(2, "0")}`;
};

/** Pick something to play: work out the list, open it in the picture, start it. */
export const playJellyfin = async (itemId: string, opts: { context?: string; shuffle?: boolean; resume?: boolean } = {}) => {
    const prep = await backend.jfPrepare(itemId, opts.context ?? "", !!opts.shuffle, !!opts.resume);
    if (!prep.ok || !prep.url) {
        notify(prep.error ?? "Couldn't play that");
        return;
    }
    setState((s) => ({
        url: prep.url!,
        viewMode: s.viewMode === ViewMode.Closed || s.viewMode === ViewMode.Remote ? ViewMode.Picture : s.viewMode,
        visible: true,
    }));
    const r = await backend.jfStart(prep.url);
    if (!r.ok) notify(r.error ?? "Couldn't start playing");
    nowListeners.forEach((l) => l());
};

// ---- sign-in -------------------------------------------------------------

const SetupModal = ({ closeModal }: { closeModal?: () => void }) => {
    useHidePip();
    const [server, setServer] = useState(statusCache?.server ?? "");
    const [user, setUser] = useState(statusCache?.user ?? "");
    const [pw, setPw] = useState("");
    const [msg, setMsg] = useState("");
    const [busy, setBusy] = useState(false);
    return (
        <ConfirmModal
            closeModal={closeModal}
            strTitle="Set up Jellyfin"
            strOKButtonText={busy ? "Signing in…" : "Sign in"}
            bOKDisabled={busy}
            onOK={async () => {
                setBusy(true);
                setMsg("");
                const r = await backend.jfLogin(server, user, pw);
                setBusy(false);
                if (r.ok && r.ready) {
                    statusCache = r;
                    statusListeners.forEach((l) => l(r));
                    notify(`Signed in to ${r.serverName || "Jellyfin"} as ${r.user}`);
                    closeModal?.();
                } else {
                    setMsg(r.error ?? "Couldn't sign in");
                }
            }}
        >
            <TextField
                label="Server address"
                description="For example 192.168.1.20:8096"
                value={server}
                focusOnMount
                onChange={(e: { target: { value: string } }) => setServer(e.target.value)}
            />
            <TextField label="User name" value={user} onChange={(e: { target: { value: string } }) => setUser(e.target.value)} />
            <TextField label="Password" bIsPassword value={pw} onChange={(e: { target: { value: string } }) => setPw(e.target.value)} />
            <div style={{ fontSize: 13, opacity: 0.75, marginTop: 8 }}>
                {msg || "Your password isn't saved. Couch PiP keeps only Jellyfin's sign-in key, on this device."}
            </div>
        </ConfirmModal>
    );
};
export const showJellyfinSetup = () => showModal(<SetupModal />);

// ---- browsing --------------------------------------------------------------

interface Screen {
    title: string;
    view: string;
    parent?: string;
    term?: string;
    playable?: { id: string; label: string }; // a "Play all / Shuffle" header for albums, playlists, seasons, artists
}

const HOME: Record<string, { title: string; entries: { label: string; screen: Screen }[] }> = {
    movies: {
        title: "Movies",
        entries: [
            { label: "Continue watching", screen: { title: "Continue watching", view: "resume" } },
            { label: "Recently added", screen: { title: "Recently added", view: "recent_movies" } },
            { label: "All movies", screen: { title: "Movies", view: "movies" } },
        ],
    },
    shows: {
        title: "TV shows",
        entries: [
            { label: "Next up", screen: { title: "Next up", view: "nextup" } },
            { label: "Continue watching", screen: { title: "Continue watching", view: "resume" } },
            { label: "All shows", screen: { title: "TV shows", view: "shows" } },
        ],
    },
};

const CONTAINERS = new Set(["MusicAlbum", "MusicArtist", "Playlist", "Series", "Season", "BoxSet", "Folder", "CollectionFolder"]);

const ResumeModal = ({ closeModal, item, context }: { closeModal?: () => void; item: JfItem; context?: string }) => {
    useHidePip();
    return (
        <ConfirmModal
            closeModal={closeModal}
            strTitle={item.name}
            strDescription={`You stopped at ${time(item.resume)}${item.runtime ? ` of ${time(item.runtime)}` : ""}.`}
            strOKButtonText={`Resume from ${time(item.resume)}`}
            strMiddleButtonText="Start over"
            onMiddleButton={() => {
                closeModal?.();
                playJellyfin(item.id, { context, resume: false });
            }}
            onOK={() => playJellyfin(item.id, { context, resume: true })}
        />
    );
};

const BrowserModal = ({ closeModal, section }: { closeModal?: () => void; section: keyof typeof HOME }) => {
    useHidePip();
    const home = HOME[section];
    const [stack, setStack] = useState<Screen[]>([]);
    const [items, setItems] = useState<JfItem[]>([]);
    const [total, setTotal] = useState(0);
    const [msg, setMsg] = useState("");
    const [term, setTerm] = useState("");
    const top = stack[stack.length - 1];

    const load = async (sc: Screen, start = 0) => {
        setMsg("Loading…");
        const r = await backend.jfBrowse(sc.view, sc.parent ?? "", sc.term ?? "", start);
        if (!r.ok) {
            setMsg(r.error ?? "Couldn't load");
            return;
        }
        setItems((old) => (start ? [...old, ...(r.items ?? [])] : r.items ?? []));
        setTotal(r.total ?? 0);
        setMsg(r.items?.length || start ? "" : "Nothing here yet.");
    };

    useEffect(() => {
        if (top) load(top);
        else {
            setItems([]);
            setMsg("");
        }
    }, [stack]);

    const push = (sc: Screen) => setStack((s) => [...s, sc]);
    const pop = () => (stack.length ? setStack((s) => s.slice(0, -1)) : closeModal?.());
    const play = (id: string, opts: { context?: string; shuffle?: boolean } = {}) => {
        closeModal?.();
        playJellyfin(id, opts);
    };

    const open = (it: JfItem) => {
        if (CONTAINERS.has(it.type)) {
            const playable = ["MusicAlbum", "MusicArtist", "Playlist", "Season"].includes(it.type)
                ? { id: it.id, label: it.type === "Season" ? "Play season" : "Play all" }
                : undefined;
            push({ title: it.name, view: "children", parent: it.id, playable });
            return;
        }
        const context = top?.view === "children" && top.parent && it.type !== "Movie" ? top.parent : "";
        if ((it.type === "Movie" || it.type === "Episode") && it.resume > 30) {
            closeModal?.();
            showModal(<ResumeModal item={it} context={context} />);
            return;
        }
        play(it.id, { context });
    };

    const row = { width: "100%", marginBottom: 6, textAlign: "left" as const, padding: "8px 12px" };
    const label = (it: JfItem) => {
        const extra = it.type === "Episode" && it.played ? " ✓" : "";
        const resume = it.resume > 30 && it.runtime ? ` · ${Math.round((it.resume / it.runtime) * 100)}% watched` : "";
        return (
            <>
                <div style={{ fontSize: 15, fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                    {it.name}
                    {extra}
                </div>
                {(it.sub || resume) && <div style={{ fontSize: 12, opacity: 0.7 }}>{it.sub}{resume}</div>}
            </>
        );
    };

    return (
        <ModalRoot closeModal={closeModal} onCancel={pop}>
            <div style={{ fontSize: 22, fontWeight: 600, marginBottom: 12 }}>
                {top ? top.title : home.title}
            </div>
            <Focusable style={{ display: "flex", flexDirection: "column", maxHeight: "62vh", overflowY: "auto" }}>
                {stack.length > 0 && (
                    <DialogButton style={row} onClick={pop}>
                        ‹ Back
                    </DialogButton>
                )}
                {!top && (
                    <>
                        {home.entries.map((e) => (
                            <DialogButton key={e.label} style={row} onClick={() => push(e.screen)}>
                                {e.label}
                            </DialogButton>
                        ))}
                        <div style={{ display: "flex", gap: 8, alignItems: "flex-end", marginTop: 6 }}>
                            <div style={{ flexGrow: 1 }}>
                                <TextField
                                    label="Search"
                                    value={term}
                                    onChange={(e: { target: { value: string } }) => setTerm(e.target.value)}
                                />
                            </div>
                            <DialogButton
                                style={{ width: 110, minWidth: 0 }}
                                onClick={() => term.trim() && push({ title: `“${term.trim()}”`, view: "search", term })}
                            >
                                Search
                            </DialogButton>
                        </div>
                    </>
                )}
                {top?.playable && items.length > 0 && (
                    <Focusable style={{ display: "flex", gap: 8, marginBottom: 6 }} flow-children="horizontal">
                        <DialogButton style={{ flexGrow: 1 }} onClick={() => play(top.playable!.id)}>
                            {top.playable.label}
                        </DialogButton>
                        <DialogButton style={{ flexGrow: 1 }} onClick={() => play(top.playable!.id, { shuffle: true })}>
                            Shuffle
                        </DialogButton>
                    </Focusable>
                )}
                {top &&
                    items.map((it) => (
                        <DialogButton key={it.id} style={row} onClick={() => open(it)}>
                            {label(it)}
                        </DialogButton>
                    ))}
                {top && items.length < total && !msg && (
                    <DialogButton style={row} onClick={() => load(top, items.length)}>
                        Show more ({total - items.length})
                    </DialogButton>
                )}
            </Focusable>
            {msg && <div style={{ opacity: 0.7, fontSize: 14, marginTop: 8 }}>{msg}</div>}
        </ModalRoot>
    );
};

export const showJellyfinBrowser = (section: keyof typeof HOME) => showModal(<BrowserModal section={section} />);

// ---- watch together (SyncPlay) ------------------------------------------------

const isJfPage = (url: string) => /#couchpip-(music|video)$/.test(url);

/** Open the picture on the server's page (keeping what's playing) and return its address. */
const openTogetherPage = async (): Promise<string | null> => {
    const cur = getState().url;
    if (isJfPage(cur) && getState().viewMode !== ViewMode.Closed) return cur;
    const r = await backend.jfTogetherUrl();
    if (!r.ok || !r.url) {
        notify(r.error ?? "Set up Jellyfin first");
        return null;
    }
    setState((s) => ({ url: r.url!, viewMode: s.viewMode === ViewMode.Closed ? ViewMode.Picture : s.viewMode }));
    return r.url;
};

const TogetherModal = ({ closeModal }: { closeModal?: () => void }) => {
    useHidePip();
    const [groups, setGroups] = useState<JfGroup[]>([]);
    const [info, setInfo] = useState<JfTogether | null>(null);
    const [name, setName] = useState("Movie night");
    const [msg, setMsg] = useState("Connecting…");
    const refresh = async () => {
        const i = await backend.jfTogether("info", "", "");
        if (i.ok) setInfo(i.result);
        const r = await backend.jfTogether("list", "", "");
        if (r.ok) {
            setGroups(r.result ?? []);
            setMsg("");
        } else setMsg(r.error ?? "Couldn't reach the server");
    };

    useEffect(() => {
        let timer: any = null;
        (async () => {
            const u = await openTogetherPage();
            if (!u) {
                setMsg("Set up Jellyfin first.");
                return;
            }
            const r = await backend.jfTogether("info", "", u); // opens the player in the picture
            if (!r.ok) {
                setMsg(r.error ?? "Couldn't open the player");
                return;
            }
            await refresh();
            timer = setInterval(refresh, 3000);
        })();
        return () => clearInterval(timer);
    }, []);

    const act = async (action: "create" | "join" | "leave", arg = "") => {
        setMsg(action === "leave" ? "Leaving…" : "Joining…");
        const r = await backend.jfTogether(action, arg, "");
        if (!r.ok) {
            setMsg(r.error ?? "That didn't work");
            return;
        }
        setTimeout(() => refresh(), 600);
    };

    const row = { width: "100%", marginBottom: 6, textAlign: "left" as const, padding: "8px 12px" };
    const inGroup = info?.group;
    return (
        <ModalRoot closeModal={closeModal} onCancel={closeModal}>
            <div style={{ fontSize: 22, fontWeight: 600, marginBottom: 6 }}>Watch together</div>
            <div style={{ fontSize: 13, opacity: 0.75, marginBottom: 12 }}>
                Everyone in a group sees the same thing at the same moment, and anyone can pause, skip or pick what's next.
                Friends join from their own Jellyfin app or website with SyncPlay.
            </div>
            <Focusable style={{ display: "flex", flexDirection: "column", maxHeight: "56vh", overflowY: "auto" }}>
                {inGroup && (
                    <>
                        <div style={{ fontSize: 15, marginBottom: 8 }}>
                            In <b>{inGroup.name}</b> with {info!.people.join(", ") || "just you"}
                            {info!.state ? ` · ${info!.state.toLowerCase()}` : ""}
                        </div>
                        <DialogButton
                            style={row}
                            onClick={() => {
                                closeModal?.();
                                showJellyfinBrowser("movies");
                            }}
                        >
                            Pick a movie for everyone…
                        </DialogButton>
                        <DialogButton
                            style={row}
                            onClick={() => {
                                closeModal?.();
                                showJellyfinBrowser("shows");
                            }}
                        >
                            Pick a show for everyone…
                        </DialogButton>
                        <DialogButton style={row} onClick={() => act("leave")}>
                            Leave the group
                        </DialogButton>
                    </>
                )}
                {!inGroup && (
                    <>
                        {groups.map((g) => (
                            <DialogButton key={g.id} style={row} onClick={() => act("join", g.id)}>
                                <div style={{ fontSize: 15, fontWeight: 600 }}>Join {g.name}</div>
                                <div style={{ fontSize: 12, opacity: 0.7 }}>
                                    {g.people.join(", ") || "Nobody yet"} · {g.state.toLowerCase()}
                                </div>
                            </DialogButton>
                        ))}
                        <div style={{ display: "flex", gap: 8, alignItems: "flex-end", marginTop: 6 }}>
                            <div style={{ flexGrow: 1 }}>
                                <TextField
                                    label="New group name"
                                    value={name}
                                    onChange={(e: { target: { value: string } }) => setName(e.target.value)}
                                />
                            </div>
                            <DialogButton style={{ width: 150, minWidth: 0 }} onClick={() => act("create", name.trim() || "Movie night")}>
                                Start group
                            </DialogButton>
                        </div>
                    </>
                )}
            </Focusable>
            {(msg || info?.note) && <div style={{ opacity: 0.7, fontSize: 14, marginTop: 8 }}>{msg || info?.note}</div>}
        </ModalRoot>
    );
};

export const showTogether = () => showModal(<TogetherModal />);

// ---- panel section -----------------------------------------------------------

const nowListeners = new Set<() => void>();

const NowPlaying = () => {
    const [now, setNow] = useState<JfNow | null>(null);
    useEffect(() => {
        let stop = false;
        const tick = async () => {
            if (getState().viewMode === ViewMode.Closed || !/#couchpip-(music|video)$/.test(getState().url)) {
                setNow(null);
                return;
            }
            const r = await backend.jfControl("status");
            if (!stop) setNow(r.ok && r.result ? r.result : null);
        };
        tick();
        const t = setInterval(tick, 2000);
        nowListeners.add(tick);
        return () => {
            stop = true;
            clearInterval(t);
            nowListeners.delete(tick);
        };
    }, []);
    const together = now?.together?.group ? now.together : null;
    if (!now || (!now.kind && !now.error && !together)) return null;
    const act = async (a: "toggle" | "next" | "prev" | "stop" | "volUp" | "volDown") => {
        const done = await backend.jfControl(a);
        // Keep the picture's saved level in step (it tops out at 100%; the
        // Jellyfin player keeps its own boost above that).
        const m = done.ok && typeof done.result === "string" ? /Volume (\d+)%/.exec(done.result) : null;
        if (m) setState({ volume: Math.min(1, Number(m[1]) / 100) });
        const r = await backend.jfControl("status");
        setNow(r.ok && r.result ? r.result : null);
    };
    const btn = { minWidth: 0, flex: 1, padding: "6px 0", display: "flex", justifyContent: "center" } as const;
    return (
        <>
            {together && (
                <PanelSectionRow>
                    <div style={{ fontSize: 12, padding: "0 4px", color: "#cba6f7" }}>
                        <FaUserFriends style={{ marginRight: 6 }} />
                        Together in {together.group!.name}: {together.people.join(", ")}
                        {together.note ? ` · ${together.note}` : ""}
                    </div>
                </PanelSectionRow>
            )}
            {now.kind && (
                <PanelSectionRow>
                    <div style={{ fontSize: 13, lineHeight: 1.35, padding: "0 4px" }}>
                        <div style={{ fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{now.title}</div>
                        <div style={{ opacity: 0.7 }}>
                            {now.sub ? `${now.sub} · ` : ""}
                            {time(now.pos ?? 0)} / {time(now.dur ?? 0)}
                            {(now.count ?? 0) > 1 ? ` · ${(now.index ?? 0) + 1} of ${now.count}` : ""}
                        </div>
                        {now.told && (
                            <div style={{ fontSize: 11, opacity: now.told.endsWith("OK") ? 0.5 : 0.9, color: now.told.endsWith("OK") ? undefined : "#f38ba8" }}>
                                Told Jellyfin: {now.told}
                            </div>
                        )}
                    </div>
                </PanelSectionRow>
            )}
            {now.kind && (
                <PanelSectionRow>
                    <Focusable style={{ display: "flex", gap: 6 }} flow-children="horizontal">
                        <DialogButton style={btn} onClick={() => act("prev")}><FaStepBackward /></DialogButton>
                        <DialogButton style={btn} onClick={() => act("toggle")}>{now.playing ? <FaPause /> : <FaPlay />}</DialogButton>
                        <DialogButton style={btn} onClick={() => act("next")}><FaStepForward /></DialogButton>
                        <DialogButton style={btn} onClick={() => act("stop")}><FaStop /></DialogButton>
                    </Focusable>
                </PanelSectionRow>
            )}
            {now.kind && (
                <PanelSectionRow>
                    <Focusable style={{ display: "flex", gap: 6, alignItems: "center" }} flow-children="horizontal">
                        <DialogButton style={btn} onClick={() => act("volDown")}><FaVolumeDown /></DialogButton>
                        <div style={{ flex: 1, textAlign: "center", fontSize: 13, color: (now.volume ?? 100) > 100 ? "#cba6f7" : undefined }}>
                            {now.volume ?? 100}%{(now.volume ?? 100) > 100 ? " boost" : ""}
                        </div>
                        <DialogButton style={btn} onClick={() => act("volUp")}><FaVolumeUp /></DialogButton>
                    </Focusable>
                </PanelSectionRow>
            )}
            {now.error && (
                <PanelSectionRow>
                    <div style={{ fontSize: 12, opacity: 0.75, padding: "0 4px" }}>{now.error}</div>
                </PanelSectionRow>
            )}
        </>
    );
};

export const JellyfinSection = () => {
    const st = useJfStatus();
    if (!st) return null;
    if (!st.ready) {
        return (
            <PanelSection title="Jellyfin">
                <PanelSectionRow>
                    <ButtonItem layout="below" description="Play your movies and shows in the picture" onClick={showJellyfinSetup}>
                        Set up Jellyfin…
                    </ButtonItem>
                </PanelSectionRow>
            </PanelSection>
        );
    }
    return (
        <PanelSection title="Jellyfin">
            <NowPlaying />
            <PanelSectionRow>
                <ButtonItem layout="below" onClick={() => showJellyfinBrowser("movies")}>
                    Movies…
                </ButtonItem>
            </PanelSectionRow>
            <PanelSectionRow>
                <ButtonItem layout="below" onClick={() => showJellyfinBrowser("shows")}>
                    TV shows…
                </ButtonItem>
            </PanelSectionRow>
            <PanelSectionRow>
                <ButtonItem layout="below" description="Watch in sync with a friend (Jellyfin SyncPlay)" onClick={showTogether}>
                    <FaUserFriends style={{ marginRight: 8 }} />
                    Watch together…
                </ButtonItem>
            </PanelSectionRow>
            <PanelSectionRow>
                <ButtonItem
                    layout="below"
                    description={`${st.user} on ${st.serverName || st.server}`}
                    onClick={async () => {
                        const r = await backend.jfLogout();
                        statusCache = r;
                        statusListeners.forEach((l) => l(r));
                    }}
                >
                    Sign out of Jellyfin
                </ButtonItem>
            </PanelSectionRow>
        </PanelSection>
    );
};
