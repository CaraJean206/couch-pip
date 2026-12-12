// Forgejo updates: the same file in every one of CaraJean206's Decky plugins.
//
// The backend (forgejo_update.py) asks the home Forgejo server for the newest
// build. If it's newer, this shows a toast and an "Update" button, and with
// "Update automatically" on it opens Decky's install prompt by itself (only
// while no game is running). Decky always asks before installing.
import { callable, toaster } from "./decky";
import {
    ButtonItem,
    ConfirmModal,
    Field,
    PanelSection,
    PanelSectionRow,
    Router,
    showModal,
    TextField,
    ToggleField,
} from "@decky/ui";
import { useEffect, useState } from "react";

export interface ForgejoUpdate {
    version: string;
    zip: string;
    sha256: string;
    source: string;
}

export interface ForgejoStatus {
    current: string;
    name: string;
    url: string;
    owner: string;
    auto: boolean;
    latest: string | null;
    update: ForgejoUpdate | null;
    error: string | null;
}

interface ForgejoSettings {
    url: string;
    owner: string;
    auto: boolean;
}

const checkCall = callable<[], ForgejoStatus>("forgejo_check");
const getSettingsCall = callable<[], ForgejoSettings>("forgejo_get_settings");
const setSettingsCall = callable<[url: string, owner: string, auto: boolean], { ok: boolean; error?: string; settings?: ForgejoSettings }>(
    "forgejo_set_settings",
);

// ---- tiny store ----------------------------------------------------------
let status: ForgejoStatus | null = null;
let checking = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

const useForgejo = () => {
    const [, force] = useState(0);
    useEffect(() => {
        const l = () => force((n) => n + 1);
        listeners.add(l);
        return () => {
            listeners.delete(l);
        };
    }, []);
    return { status, checking };
};

export const checkForgejo = async (): Promise<ForgejoStatus | null> => {
    checking = true;
    emit();
    try {
        status = await checkCall();
    } catch (e) {
        status = status ? { ...status, error: String(e) } : null;
    } finally {
        checking = false;
        emit();
    }
    return status;
};

const isValidUpdate = (u: any): u is ForgejoUpdate =>
    !!u &&
    typeof u.version === "string" &&
    /^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(u.version) &&
    typeof u.zip === "string" &&
    /^https?:\/\//.test(u.zip) &&
    typeof u.sha256 === "string" &&
    /^[0-9a-f]{64}$/.test(u.sha256);

export const installForgejoUpdate = (name: string, u: ForgejoUpdate) => {
    if (!isValidUpdate(u)) return Promise.reject(new Error("invalid update"));
    const backend = (window as any).DeckyBackend;
    // Same call as Decky's "Install plugin from URL"; 2 = update. Decky
    // downloads the zip, checks the SHA-256 and asks before installing.
    return backend.call("utilities/install_plugin", u.zip, name, u.version, u.sha256, 2);
};

const inGame = () => {
    try {
        return !!(Router as any).MainRunningApp;
    } catch {
        return false;
    }
};

/** Check 20 s after Steam starts and then every 3 hours. Call from definePlugin. */
export const startForgejoChecks = () => {
    let toasted = "";
    let prompted = "";
    const run = async () => {
        const s = await checkForgejo();
        const u = s?.update;
        if (!s || !u) return;
        if (s.auto && !inGame() && prompted !== u.version) {
            prompted = u.version;
            installForgejoUpdate(s.name, u).catch((e: unknown) => console.warn(`${s.name}: update failed`, e));
        } else if (toasted !== u.version) {
            toasted = u.version;
            toaster.toast({
                title: `${s.name} ${u.version} is available`,
                body: `Open ${s.name} in the Quick Access Menu to update.`,
            });
        }
    };
    const first = setTimeout(run, 20_000);
    const every = setInterval(run, 3 * 60 * 60 * 1000);
    return () => {
        clearTimeout(first);
        clearInterval(every);
    };
};

// ---- server settings dialog ---------------------------------------------
const ServerModal = ({ closeModal, initial }: { closeModal?: () => void; initial: ForgejoSettings }) => {
    const [url, setUrl] = useState(initial.url);
    const [owner, setOwner] = useState(initial.owner);
    const [error, setError] = useState("");
    return (
        <ConfirmModal
            strTitle="Forgejo server"
            strOKButtonText="Save"
            onCancel={closeModal}
            onOK={async () => {
                const r = await setSettingsCall(url, owner, initial.auto);
                if (!r.ok) {
                    // The dialog may already be closing, so say it in a toast too.
                    setError(r.error || "Couldn't save");
                    toaster.toast({ title: "Forgejo server not saved", body: r.error || "Couldn't save" });
                    return;
                }
                closeModal?.();
                checkForgejo();
            }}
        >
            <div style={{ marginBottom: 8 }}>Shared by all your plugins. The repos need to be public on Forgejo.</div>
            <TextField label="Address" description="e.g. http://192.168.1.10:3000" value={url} onChange={(e: any) => setUrl(e.target.value)} />
            <TextField label="Owner" description="Forgejo user or org that holds the plugin repos" value={owner} onChange={(e: any) => setOwner(e.target.value)} />
            {error && <div style={{ color: "#f38ba8", marginTop: 8 }}>{error}</div>}
        </ConfirmModal>
    );
};

const openServerModal = async () => {
    const initial = await getSettingsCall();
    showModal(<ServerModal initial={initial} />);
};

// ---- panel section -------------------------------------------------------
export const ForgejoUpdatesSection = () => {
    const { status: s, checking: busy } = useForgejo();
    useEffect(() => {
        if (!status) checkForgejo();
    }, []);
    const line = busy
        ? "Checking…"
        : !s
          ? ""
          : s.error
            ? s.error
            : s.update
              ? `${s.update.version} is ready`
              : s.latest
                ? "Up to date"
                : "";
    return (
        <PanelSection title="Updates">
            <PanelSectionRow>
                <Field label={`Version ${s?.current ?? ""}`} description={line} />
            </PanelSectionRow>
            {s?.update && (
                <PanelSectionRow>
                    <ButtonItem layout="below" onClick={() => installForgejoUpdate(s.name, s.update!)}>
                        ⬆ Update to {s.update.version}
                    </ButtonItem>
                </PanelSectionRow>
            )}
            <PanelSectionRow>
                <ButtonItem layout="below" disabled={busy} onClick={() => checkForgejo()}>
                    Check for updates
                </ButtonItem>
            </PanelSectionRow>
            <PanelSectionRow>
                <ToggleField
                    label="Update automatically"
                    description="Opens Decky's install prompt when a new version is found (not during a game)"
                    checked={s?.auto ?? true}
                    onChange={async (v: boolean) => {
                        await setSettingsCall(s?.url ?? "", s?.owner ?? "", v);
                        checkForgejo();
                    }}
                />
            </PanelSectionRow>
            <PanelSectionRow>
                <ButtonItem layout="below" onClick={openServerModal}>
                    Forgejo server…
                </ButtonItem>
            </PanelSectionRow>
        </PanelSection>
    );
};
