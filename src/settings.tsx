import { ButtonItem, Focusable, DialogButton, PanelSection, PanelSectionRow, SliderField, ToggleField } from "@decky/ui";
import { useEffect, useState } from "react";
import { FaBackward, FaExpand, FaForward, FaGamepad, FaPlay, FaTimes, FaTv, FaVolumeDown, FaVolumeUp } from "react-icons/fa";

import * as backend from "./backend";
import { showAddressModal, showSourcesModal } from "./modals";
import { lastBounds, viewFunctions } from "./pip";
import { JellyfinSection } from "./jellyfin";
import { findSteamInput, showRemote } from "./remote";
import { VERSION, checkForUpdate, installUpdate } from "./updates";
import { getState, setState, useStore } from "./store";
import { MARGINS, POSITION_LABELS, POSITION_XY, Position, ViewMode, getScreen, hostOf, placeOf, spotAt } from "./util";

const nearestIndex = (list: { value: number }[], v: number) =>
    list.reduce((best, item, i) => (Math.abs(item.value - v) < Math.abs(list[best].value - v) ? i : best), 0);

// 3×3 grid of spots, laid out like the screen.
const GRID: Position[][] = [
    [Position.TopLeft, Position.Top, Position.TopRight],
    [Position.Left, Position.Center, Position.Right],
    [Position.BottomLeft, Position.Bottom, Position.BottomRight],
];

const PositionGrid = () => {
    const s = useStore();
    const [fx, fy] = placeOf(s);
    const current = spotAt(fx, fy);
    return (
        <div style={{ width: "100%" }}>
            <div style={{ fontSize: 14, marginBottom: 6 }}>
                Position: <b>{current !== null ? POSITION_LABELS[current] : "Custom"}</b>
            </div>
            <Focusable
                flow-children="grid"
                style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr 1fr",
                    gap: 4,
                    aspectRatio: "16 / 9",
                    padding: 4,
                    borderRadius: 6,
                    border: "2px solid rgba(255,255,255,0.25)",
                    background: "rgba(0,0,0,0.25)",
                }}
            >
                {GRID.flat().map((p) => (
                    <DialogButton
                        key={p}
                        onClick={() => setState({ position: p, posX: POSITION_XY[p][0], posY: POSITION_XY[p][1] })}
                        style={{
                            minWidth: 0,
                            minHeight: 0,
                            height: "100%",
                            padding: 0,
                            background: p === current ? "#1a9fff" : undefined,
                            color: p === current ? "#fff" : undefined,
                        }}
                    >
                        {p === current ? "■" : ""}
                    </DialogButton>
                ))}
            </Focusable>
            <div style={{ fontSize: 11, opacity: 0.6, marginTop: 4 }}>
                If the picture would be under this menu, it slides aside until you close the menu.
            </div>
        </div>
    );
};

const iconButton = { minWidth: 0, padding: "10px 0", flex: 1, display: "flex", justifyContent: "center" };

const MediaRow = () => {
    const [msg, setMsg] = useState("");
    const act = async (action: string, amount = 0) => {
        const r = await backend.withPage(getState().url, () =>
            action === "volume" ? backend.changeVolume(amount) : backend.media(action, amount),
        );
        setMsg(r.ok ? String(r.result ?? "") : r.error ?? "");
    };
    return (
        <>
            <PanelSectionRow>
                <Focusable style={{ display: "flex", gap: 6 }} flow-children="horizontal">
                    <DialogButton style={iconButton} onClick={() => act("seek", -10)}><FaBackward /></DialogButton>
                    <DialogButton style={iconButton} onClick={() => act("toggle")}><FaPlay /></DialogButton>
                    <DialogButton style={iconButton} onClick={() => act("seek", 10)}><FaForward /></DialogButton>
                    <DialogButton style={iconButton} onClick={() => act("volume", -0.1)}><FaVolumeDown /></DialogButton>
                    <DialogButton style={iconButton} onClick={() => act("volume", 0.1)}><FaVolumeUp /></DialogButton>
                    <DialogButton style={iconButton} onClick={() => act("fill")}><FaExpand /></DialogButton>
                </Focusable>
            </PanelSectionRow>
            {msg && (
                <PanelSectionRow>
                    <div style={{ fontSize: 12, opacity: 0.7, padding: "0 4px" }}>{msg}</div>
                </PanelSectionRow>
            )}
        </>
    );
};

const Diagnostics = () => {
    const s = useStore();
    const [targets, setTargets] = useState<string>("");
    const [shot, setShot] = useState<string>("");
    const screen = getScreen();
    return (
        <PanelSection title="Diagnostics">
            <PanelSectionRow>
                <div style={{ fontSize: 12, lineHeight: 1.5, wordBreak: "break-all" }}>
                    Screen: {screen.width}×{screen.height} CSS px, scale {screen.dpr}
                    {screen.detected ? "" : " (not detected, using Steam Deck size)"}
                    <br />
                    PiP bounds: {lastBounds ? `${lastBounds.x},${lastBounds.y} ${lastBounds.width}×${lastBounds.height}` : "none"}
                    <br />
                    Page: {s.url}
                </div>
            </PanelSectionRow>
            <PanelSectionRow>
                <ToggleField
                    label="Use device pixels"
                    description="Turn on if the picture is the wrong size or in the wrong place."
                    checked={s.useDevicePixels}
                    onChange={(v: boolean) => setState({ useDevicePixels: v })}
                />
            </PanelSectionRow>
            <PanelSectionRow>
                <ButtonItem
                    layout="below"
                    onClick={async () => {
                        const r = await backend.listTargets();
                        if (!r.ok) return setTargets(r.error ?? "error");
                        setTargets(
                            (r.targets ?? [])
                                .filter((t) => t.type === "page")
                                .map((t) => `${t.id === r.attached ? "▶ " : ""}${t.title || "(no title)"} — ${t.url}`)
                                .join("\n"),
                        );
                    }}
                >
                    List browser pages
                </ButtonItem>
            </PanelSectionRow>
            <PanelSectionRow>
                <ButtonItem
                    layout="below"
                    onClick={async () => {
                        const r = await backend.withPage(getState().url, () => backend.fillStatus());
                        setTargets(r.ok ? JSON.stringify(r.result, null, 1) : r.error ?? "error");
                    }}
                >
                    Check video fill
                </ButtonItem>
            </PanelSectionRow>
            <PanelSectionRow>
                <ButtonItem
                    layout="below"
                    description="Shows what the browser itself is drawing in the picture"
                    onClick={async () => {
                        setShot("");
                        setTargets("Taking snapshot…");
                        const r = await backend.withPage(getState().url, () => backend.snapshot());
                        if (r.ok && r.result) {
                            setShot(r.result);
                            setTargets("");
                        } else setTargets(r.error ?? "Snapshot failed");
                    }}
                >
                    Snapshot page
                </ButtonItem>
            </PanelSectionRow>
            {shot && (
                <PanelSectionRow>
                    <img src={shot} style={{ width: "100%", border: "1px solid rgba(255,255,255,0.3)" }} />
                </PanelSectionRow>
            )}
            <PanelSectionRow>
                <ButtonItem
                    layout="below"
                    description="Can Steam's browser play paid streaming services?"
                    onClick={async () => {
                        setTargets("Checking…");
                        const r = await backend.withPage(getState().url, () => backend.drmCheck());
                        setTargets(r.ok ? String(r.result) : r.error ?? "error");
                    }}
                >
                    Check video protection (DRM)
                </ButtonItem>
            </PanelSectionRow>
            <PanelSectionRow>
                <ButtonItem layout="below" onClick={() => setTargets(viewFunctions())}>
                    Browser view functions
                </ButtonItem>
            </PanelSectionRow>
            <PanelSectionRow>
                <ButtonItem
                    layout="below"
                    onClick={() => {
                        const input = findSteamInput();
                        if (!input) return setTargets("Steam Input API not found");
                        const names = new Set<string>();
                        for (let o = input; o && o !== Object.prototype; o = Object.getPrototypeOf(o)) {
                            Object.getOwnPropertyNames(o).forEach((n) => names.add(n));
                        }
                        const list = [...names].filter((n) => /Register|Controller|Pad|Touch|Analog|State/i.test(n)).sort();
                        setTargets(`Steam Input functions (${list.length}):\n` + list.join("\n"));
                    }}
                >
                    Steam input functions
                </ButtonItem>
            </PanelSectionRow>
            <PanelSectionRow>
                <ButtonItem
                    layout="below"
                    onClick={async () => {
                        const r = await backend.listInputDevices();
                        if (!r.ok) return setTargets(r.error ?? "error");
                        const lines = (r.devices ?? []).map(
                            (d) => `${d.name} [${d.events.join(",")}]${d.readable.length ? " readable" : ""}${d.abs && d.abs !== "0" ? " abs=" + d.abs : ""}`,
                        );
                        const hid = (r.hidraw ?? []).map((h) => `${h.dev}${h.readable ? " readable" : ""}`).join(", ");
                        setTargets(`user: ${r.user}\n${lines.join("\n")}\nhidraw: ${hid || "none"}`);
                    }}
                >
                    Controller devices
                </ButtonItem>
            </PanelSectionRow>
            <PanelSectionRow>
                <ToggleField
                    label="Safe mode"
                    description="Don't change the page at all (no scrollbar hiding, fill or mouse). Reloads the page."
                    checked={s.safe}
                    onChange={(v: boolean) => setState({ safe: v })}
                />
            </PanelSectionRow>
            {targets && (
                <PanelSectionRow>
                    <div style={{ fontSize: 11, whiteSpace: "pre-wrap", wordBreak: "break-all", opacity: 0.8 }}>{targets}</div>
                </PanelSectionRow>
            )}
        </PanelSection>
    );
};

const UpdateBanner = () => {
    const { update } = useStore();
    if (!update) return null;
    return (
        <PanelSection>
            <PanelSectionRow>
                <ButtonItem layout="below" onClick={() => installUpdate(update)}>
                    ⬆ Update to {update.version}
                </ButtonItem>
            </PanelSectionRow>
        </PanelSection>
    );
};

const VersionRow = () => {
    const [msg, setMsg] = useState("");
    return (
        <PanelSection>
            <PanelSectionRow>
                <ButtonItem
                    layout="below"
                    description={msg || `Version ${VERSION}`}
                    onClick={async () => {
                        setMsg("Checking…");
                        try {
                            const u = await checkForUpdate();
                            setMsg(u ? `Version ${u.version} is available` : `Version ${VERSION} is the newest`);
                        } catch (e: any) {
                            setMsg(`Couldn't check: ${e?.message ?? e}`);
                        }
                    }}
                >
                    Check for updates
                </ButtonItem>
            </PanelSectionRow>
        </PanelSection>
    );
};

export const Settings = () => {
    const s = useStore();
    const open = s.viewMode !== ViewMode.Closed;

    // Opening the panel shows the picture again if it was hidden by a modal.
    useEffect(() => {
        setState({ visible: true });
    }, []);

    if (!open) {
        return (
            <>
            <UpdateBanner />
            <PanelSection>
                <PanelSectionRow>
                    <ButtonItem layout="below" onClick={() => setState({ viewMode: ViewMode.Picture, visible: true })}>
                        <FaTv style={{ marginRight: 8 }} />
                        Open {hostOf(s.url)}
                    </ButtonItem>
                </PanelSectionRow>
                <PanelSectionRow>
                    <ButtonItem layout="below" onClick={showSourcesModal}>
                        Choose what to watch…
                    </ButtonItem>
                </PanelSectionRow>
            </PanelSection>
            <JellyfinSection />
            <VersionRow />
            </>
        );
    }

        const marginIndex = nearestIndex(MARGINS, s.margin);

    return (
        <>
            <UpdateBanner />
            <PanelSection>
                <PanelSectionRow>
                    <ButtonItem layout="below" onClick={showRemote}>
                        <FaGamepad style={{ marginRight: 8 }} />
                        Control page with controller
                    </ButtonItem>
                </PanelSectionRow>
                <MediaRow />
                <PanelSectionRow>
                    <ButtonItem
                        layout="below"
                        onClick={() => {
                            backend.detach();
                            setState({ viewMode: ViewMode.Closed });
                        }}
                    >
                        <FaTimes style={{ marginRight: 8 }} />
                        Close picture
                    </ButtonItem>
                </PanelSectionRow>
                <PanelSectionRow>
                    <ButtonItem layout="below" label="Watching" description={hostOf(s.url)} onClick={showSourcesModal}>
                        Change…
                    </ButtonItem>
                </PanelSectionRow>
                <PanelSectionRow>
                    <ButtonItem layout="below" onClick={showAddressModal}>
                        Go to address…
                    </ButtonItem>
                </PanelSectionRow>
                <PanelSectionRow>
                    <ToggleField
                        label="Large"
                        description="Fill most of the screen"
                        checked={s.viewMode === ViewMode.Expand}
                        onChange={(v: boolean) => setState({ viewMode: v ? ViewMode.Expand : ViewMode.Picture })}
                    />
                </PanelSectionRow>
                <PanelSectionRow>
                    <ToggleField
                        label="Fill window when a video plays"
                        description="Hides the rest of the website. Press Menu in the remote to switch back."
                        checked={s.autofill}
                        onChange={(v: boolean) => setState({ autofill: v })}
                    />
                </PanelSectionRow>
            </PanelSection>

            <JellyfinSection />

            <PanelSection title="Look">
                <PanelSectionRow>
                    <ToggleField
                        label="Dark mode"
                        description="Sites with a dark theme use it, like YouTube"
                        checked={s.dark !== "off"}
                        onChange={(v: boolean) => setState({ dark: v ? "prefer" : "off" })}
                    />
                </PanelSectionRow>
                {s.dark !== "off" && (
                    <PanelSectionRow>
                        <ToggleField
                            label="Force dark on every site"
                            description="Also darkens sites without a dark theme. Some may look odd."
                            checked={s.dark === "force"}
                            onChange={(v: boolean) => setState({ dark: v ? "force" : "prefer" })}
                        />
                    </PanelSectionRow>
                )}
                <PanelSectionRow>
                    <SliderField
                        label="Transparency"
                        description="See your game through the picture. 0% = solid"
                        value={Math.round((1 - s.opacity) * 100)}
                        min={0}
                        max={70}
                        step={5}
                        showValue
                        valueSuffix="%"
                        resetValue={0}
                        onChange={(v: number) => setState({ opacity: 1 - v / 100 })}
                    />
                </PanelSectionRow>
            </PanelSection>

            <PanelSection title="Music visualizer">
                <PanelSectionRow>
                    <ToggleField
                        label="Music visualizer"
                        description={
                            s.safe
                                ? "Turn off Safe mode to use it"
                                : "Bars that move with the music, for Jellyfin, YouTube and other sites"
                        }
                        checked={s.viz}
                        disabled={s.safe}
                        onChange={(v: boolean) => setState({ viz: v })}
                    />
                </PanelSectionRow>
                {s.viz && !s.safe && (
                    <>
                        <PanelSectionRow>
                            <ToggleField
                                label="Music player"
                                description="Hide the website and show a slim see-through player with the bars along the bottom. Turn off to use the remote."
                                checked={s.vizOnly}
                                onChange={(v: boolean) => setState({ vizOnly: v })}
                            />
                        </PanelSectionRow>
                        {!s.vizOnly && (
                        <PanelSectionRow>
                            <SliderField
                                label="Visualizer height"
                                description="Share of the picture's height"
                                value={Math.round(s.vizHeight * 100)}
                                min={10}
                                max={100}
                                step={5}
                                showValue
                                valueSuffix="%"
                                resetValue={35}
                                onChange={(v: number) => setState({ vizHeight: v / 100 })}
                            />
                        </PanelSectionRow>
                        )}
                    </>
                )}
            </PanelSection>

            {s.viewMode === ViewMode.Picture && (
                <PanelSection title="Picture">
                    <PanelSectionRow>
                        <PositionGrid />
                    </PanelSectionRow>
                    <PanelSectionRow>
                        <SliderField
                            label="Size"
                            description="Width of the picture as a share of the screen"
                            value={Math.round(s.size * 100)}
                            min={10}
                            max={80}
                            step={1}
                            showValue
                            valueSuffix="%"
                            resetValue={28}
                            onChange={(v: number) => setState({ size: v / 100 })}
                        />
                    </PanelSectionRow>
                    <PanelSectionRow>
                        <SliderField
                            label="Edge spacing"
                            value={marginIndex}
                            min={0}
                            max={MARGINS.length - 1}
                            step={1}
                            notchCount={MARGINS.length}
                            notchTicksVisible
                            notchLabels={MARGINS.map((x, i) => ({ label: x.label, notchIndex: i, value: i }))}
                            onChange={(i: number) => setState({ margin: MARGINS[i].value })}
                        />
                    </PanelSectionRow>
                    <PanelSectionRow>
                        <SliderField
                            label="Left ↔ right"
                            description="0% = left edge, 100% = right edge"
                            value={Math.round(placeOf(s)[0] * 100)}
                            min={0}
                            max={100}
                            step={1}
                            showValue
                            valueSuffix="%"
                            onChange={(v: number) => setState({ posX: v / 100, posY: placeOf(getState())[1] })}
                        />
                    </PanelSectionRow>
                    <PanelSectionRow>
                        <SliderField
                            label="Up ↕ down"
                            description="0% = top edge, 100% = bottom edge"
                            value={Math.round(placeOf(s)[1] * 100)}
                            min={0}
                            max={100}
                            step={1}
                            showValue
                            valueSuffix="%"
                            onChange={(v: number) => setState({ posY: v / 100, posX: placeOf(getState())[0] })}
                        />
                    </PanelSectionRow>
                </PanelSection>
            )}

            <PanelSection>
                <PanelSectionRow>
                    <ToggleField
                        label="Show diagnostics"
                        checked={s.showDiagnostics}
                        onChange={(v: boolean) => setState({ showDiagnostics: v })}
                    />
                </PanelSectionRow>
            </PanelSection>

            {s.showDiagnostics && <Diagnostics />}
            <VersionRow />
        </>
    );
};
