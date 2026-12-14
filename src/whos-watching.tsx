// "Who's watching?": the family sign-in screen, shared by Couch Tunes and
// Couch PiP (the backend half is jellyfin_signin.py). Saved people are one
// tap; Jellyfin's user list means nobody types a name; a QR code lets a phone
// do the typing; a Quick Connect code works from any signed-in Jellyfin app.
import { DialogButton, Focusable, ModalRoot, TextField, showModal } from "@decky/ui";
import { ReactNode, useEffect, useState } from "react";

import { callable, toaster } from "./decky";
// @ts-ignore: plain JavaScript, vendored (MIT, Kazuhiko Arase)
import qrcode from "./vendor/qrcode.cjs";

interface Person {
    id: string;
    name: string;
    initials: string;
    hasPassword?: boolean;
}
interface Overview {
    ok: boolean;
    error?: string;
    server: string;
    serverName?: string;
    people: Person[]; // saved on this machine
    users: Person[]; // Jellyfin's login-screen list, minus saved people
}
interface Remote {
    ok: boolean;
    error?: string;
    open?: boolean;
    url?: string;
    code?: string;
    qcNote?: string;
    done?: { name: string; via: string } | null;
    secondsLeft?: number;
}
type Result = { ok: boolean; error?: string; name?: string; expired?: boolean };

const api = {
    overview: callable<[], Overview>("who_overview"),
    setServer: callable<[server: string], Overview>("who_set_server"),
    switchTo: callable<[userId: string], Result>("who_switch"),
    pick: callable<[name: string, password: string], Result>("who_pick"),
    forget: callable<[userId: string], Overview>("who_forget"),
    remoteStart: callable<[], Remote>("who_remote_start"),
    remoteStatus: callable<[], Remote>("who_remote_status"),
    remoteStop: callable<[], Remote>("who_remote_stop"),
};

// Catppuccin Mocha accents for the round name badges
const BADGE = ["#cba6f7", "#f5c2e7", "#89b4fa", "#a6e3a1", "#fab387", "#94e2d5", "#f9e2af", "#b4befe"];
const badgeColor = (id: string) => {
    let h = 0;
    for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    return BADGE[h % BADGE.length];
};

const QrCode = ({ value, size = 200 }: { value: string; size?: number }) => {
    const qr = qrcode(0, "M");
    qr.addData(value);
    qr.make();
    const n: number = qr.getModuleCount();
    const m = 2; // quiet zone
    let d = "";
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c + m} ${r + m}h1v1h-1z`;
    return (
        <svg width={size} height={size} viewBox={`0 0 ${n + 2 * m} ${n + 2 * m}`} shapeRendering="crispEdges" style={{ display: "block" }}>
            <rect width="100%" height="100%" fill="#fff" />
            <path d={d} fill="#000" />
        </svg>
    );
};

const Tile = ({ p, note, onClick }: { p: Person; note?: string; onClick: () => void }) => (
    <DialogButton
        onClick={onClick}
        style={{ width: 150, minWidth: 150, height: 150, padding: 8, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 8 }}
    >
        <div
            style={{
                width: 64, height: 64, borderRadius: "50%", background: badgeColor(p.id), color: "#1e1e2e",
                display: "flex", alignItems: "center", justifyContent: "center", fontSize: 24, fontWeight: 700,
            }}
        >
            {p.initials}
        </div>
        <div style={{ fontSize: 16, maxWidth: 134, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.name}</div>
        {note && <div style={{ fontSize: 11, opacity: 0.7, marginTop: -6 }}>{note}</div>}
    </DialogButton>
);

const Row = ({ children }: { children: ReactNode }) => (
    <Focusable style={{ display: "flex", gap: 8, marginTop: 16, flexWrap: "wrap" }} flow-children="horizontal">
        {children}
    </Focusable>
);

type View =
    | { kind: "list" }
    | { kind: "server" }
    | { kind: "password"; name: string; typed?: boolean }
    | { kind: "phone" }
    | { kind: "remove" };

interface Opts {
    question?: string; // "Who's watching?" / "Who's listening?"
    extra?: ReactNode; // rendered inside the modal (Couch PiP hides its picture with it)
}

const WhoModal = ({ appName, onSignedIn, opts, closeModal }: { appName: string; onSignedIn: () => void; opts: Opts; closeModal?: () => void }) => {
    const [ov, setOv] = useState<Overview | null>(null);
    const [view, setView] = useState<View>({ kind: "list" });
    const [msg, setMsg] = useState("");
    const [busy, setBusy] = useState(false);
    const [server, setServer] = useState("");
    const [name, setName] = useState("");
    const [pw, setPw] = useState("");
    const [remote, setRemote] = useState<Remote | null>(null);

    const load = async () => {
        const o = await api.overview();
        setOv(o);
        setServer(o.server);
        if (!o.server) setView({ kind: "server" });
        if (o.error) setMsg(o.error);
    };
    useEffect(() => {
        load().catch((e) => setMsg(String(e?.message ?? e)));
    }, []);

    const done = (who: string) => {
        try {
            toaster?.toast({ title: appName, body: `Hi ${who}! You're signed in.` });
        } catch {
            // toasts are a convenience only
        }
        onSignedIn();
        closeModal?.();
    };

    const run = async (fn: () => Promise<void>) => {
        if (busy) return;
        setBusy(true);
        setMsg("");
        try {
            await fn();
        } catch (e: any) {
            setMsg(e?.message ?? String(e));
        }
        setBusy(false);
    };

    // The phone page and Quick Connect code live only while this view is open.
    useEffect(() => {
        if (view.kind !== "phone") return;
        let alive = true;
        api.remoteStart().then((r) => alive && setRemote(r));
        const t = setInterval(async () => {
            const r = await api.remoteStatus();
            if (!alive) return;
            setRemote(r);
            if (r.done) {
                alive = false;
                done(r.done.name);
            }
        }, 1500);
        return () => {
            alive = false;
            clearInterval(t);
            api.remoteStop();
        };
    }, [view.kind]);

    const title = { list: opts.question ?? "Who's watching?", server: "Your Jellyfin server", password: "Sign in", phone: "Sign in with your phone", remove: "Remove someone" }[view.kind];
    const back = <DialogButton onClick={() => { setMsg(""); setView({ kind: "list" }); }}>Back</DialogButton>;

    let body: ReactNode = null;
    if (!ov) {
        body = <div style={{ opacity: 0.7 }}>Loading…</div>;
    } else if (view.kind === "server") {
        body = (
            <>
                <TextField
                    label="Server address"
                    description="The address you use for Jellyfin, for example 192.168.1.20:8096. You only set this once."
                    value={server}
                    focusOnMount
                    onChange={(e: { target: { value: string } }) => setServer(e.target.value)}
                />
                <Row>
                    <DialogButton
                        disabled={busy}
                        onClick={() => run(async () => {
                            const o = await api.setServer(server);
                            if (!o.ok) throw new Error(o.error ?? "Couldn't reach that server");
                            setOv(o);
                            setView({ kind: "list" });
                        })}
                    >
                        {busy ? "Checking…" : "Continue"}
                    </DialogButton>
                    {ov.server && back}
                </Row>
            </>
        );
    } else if (view.kind === "list") {
        const none = !ov.people.length && !ov.users.length;
        body = (
            <>
                <Focusable style={{ display: "flex", gap: 10, flexWrap: "wrap" }} flow-children="horizontal">
                    {ov.people.map((p) => (
                        <Tile
                            key={p.id}
                            p={p}
                            onClick={() => run(async () => {
                                const r = await api.switchTo(p.id);
                                if (r.ok) return done(r.name || p.name);
                                if (r.expired) {
                                    setName(p.name);
                                    setPw("");
                                    setView({ kind: "password", name: p.name });
                                }
                                throw new Error(r.error ?? "Couldn't switch");
                            })}
                        />
                    ))}
                    {ov.users.map((u) => (
                        <Tile
                            key={u.id}
                            p={u}
                            note={u.hasPassword ? "New here" : "New here · no password"}
                            onClick={() => {
                                if (!u.hasPassword) {
                                    run(async () => {
                                        const r = await api.pick(u.name, "");
                                        if (!r.ok) throw new Error(r.error ?? "Couldn't sign in");
                                        done(r.name || u.name);
                                    });
                                } else {
                                    setName(u.name);
                                    setPw("");
                                    setMsg("");
                                    setView({ kind: "password", name: u.name });
                                }
                            }}
                        />
                    ))}
                </Focusable>
                {none && (
                    <div style={{ fontSize: 13, opacity: 0.8 }}>
                        Jellyfin isn't listing anyone (people can be hidden from its sign-in screen). Use your phone, or type a name.
                    </div>
                )}
                <Row>
                    <DialogButton onClick={() => setView({ kind: "phone" })}>Sign in with your phone…</DialogButton>
                    <DialogButton onClick={() => { setName(""); setPw(""); setMsg(""); setView({ kind: "password", name: "", typed: true }); }}>
                        Type a name…
                    </DialogButton>
                </Row>
                <Row>
                    {ov.people.length > 0 && <DialogButton onClick={() => setView({ kind: "remove" })}>Remove someone…</DialogButton>}
                    <DialogButton onClick={() => setView({ kind: "server" })}>Change server…</DialogButton>
                    <DialogButton onClick={closeModal}>Close</DialogButton>
                </Row>
                <div style={{ fontSize: 12, opacity: 0.65, marginTop: 12, wordBreak: "break-all" }}>
                    {ov.serverName ? `${ov.serverName} · ` : ""}
                    {ov.server}. Passwords are never saved: each person's Jellyfin sign-in key stays on this machine, so next time it's one tap.
                </div>
            </>
        );
    } else if (view.kind === "password") {
        body = (
            <>
                {view.typed ? (
                    <TextField label="Jellyfin user name" value={name} focusOnMount onChange={(e: { target: { value: string } }) => setName(e.target.value)} />
                ) : (
                    <div style={{ fontSize: 18, marginBottom: 8 }}>{view.name}</div>
                )}
                <TextField
                    label="Password"
                    description="Leave it empty if this account has no password."
                    bIsPassword
                    value={pw}
                    focusOnMount={!view.typed}
                    onChange={(e: { target: { value: string } }) => setPw(e.target.value)}
                />
                <Row>
                    <DialogButton
                        disabled={busy}
                        onClick={() => run(async () => {
                            const r = await api.pick(view.typed ? name : view.name, pw);
                            if (!r.ok) throw new Error(r.error ?? "Couldn't sign in");
                            done(r.name || name);
                        })}
                    >
                        {busy ? "Signing in…" : "Sign in"}
                    </DialogButton>
                    <DialogButton onClick={() => setView({ kind: "phone" })}>Type it on my phone instead…</DialogButton>
                    {back}
                </Row>
            </>
        );
    } else if (view.kind === "phone") {
        body = (
            <>
                <div style={{ display: "flex", gap: 24, alignItems: "flex-start", flexWrap: "wrap" }}>
                    <div style={{ display: "flex", flexDirection: "column", gap: 8, maxWidth: 260 }}>
                        <div style={{ fontWeight: 600 }}>Scan with your phone's camera</div>
                        {remote?.url ? <QrCode value={remote.url} /> : <div style={{ width: 200, height: 200, opacity: 0.6 }}>{remote ? "" : "Getting ready…"}</div>}
                        {remote?.url && <div style={{ fontSize: 12, opacity: 0.75, wordBreak: "break-all" }}>{remote.url}</div>}
                        <div style={{ fontSize: 12, opacity: 0.75 }}>Phone must be on the home Wi-Fi. Pick your name and type your password there.</div>
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: 8, maxWidth: 280 }}>
                        <div style={{ fontWeight: 600 }}>Or use Quick Connect</div>
                        {remote?.code ? (
                            <>
                                <div style={{ fontSize: 44, fontWeight: 700, letterSpacing: 6, color: "#cba6f7" }}>{remote.code}</div>
                                <div style={{ fontSize: 13, opacity: 0.8 }}>
                                    In a Jellyfin app where you're already signed in: open your profile, then Quick Connect, and enter this code.
                                </div>
                            </>
                        ) : (
                            <div style={{ fontSize: 13, opacity: 0.8 }}>{remote?.qcNote || (remote ? "Quick Connect isn't available." : "Asking Jellyfin…")}</div>
                        )}
                        {remote?.code && remote.qcNote && <div style={{ fontSize: 12, opacity: 0.7 }}>{remote.qcNote}</div>}
                    </div>
                </div>
                {remote?.error && <div style={{ color: "#f38ba8", marginTop: 8 }}>{remote.error}</div>}
                <div style={{ fontSize: 12, opacity: 0.6, marginTop: 8 }}>Waiting… this closes by itself once you're in.</div>
                <Row>{back}</Row>
            </>
        );
    } else if (view.kind === "remove") {
        body = (
            <>
                <div style={{ fontSize: 13, opacity: 0.8, marginBottom: 8 }}>Tap someone to remove them from this machine. They can sign in again any time.</div>
                <Focusable style={{ display: "flex", gap: 10, flexWrap: "wrap" }} flow-children="horizontal">
                    {ov.people.map((p) => (
                        <Tile
                            key={p.id}
                            p={p}
                            note="Remove"
                            onClick={() => run(async () => {
                                const o = await api.forget(p.id);
                                setOv(o);
                                onSignedIn(); // refresh the panel in case it was the current person
                                if (!o.people.length) setView({ kind: "list" });
                            })}
                        />
                    ))}
                </Focusable>
                <Row>{back}</Row>
            </>
        );
    }

    return (
        <ModalRoot closeModal={closeModal} onCancel={closeModal}>
            {opts.extra}
            <div style={{ fontSize: 22, fontWeight: 600, marginBottom: 12 }}>{title}</div>
            {body}
            {msg && <div style={{ color: "#f38ba8", marginTop: 10 }}>{msg}</div>}
        </ModalRoot>
    );
};

/** Open the sign-in screen. onSignedIn runs after anyone signs in or switches. */
export const showWhosWatching = (appName: string, onSignedIn: () => void, opts: Opts = {}) =>
    showModal(<WhoModal appName={appName} onSignedIn={onSignedIn} opts={opts} />);
