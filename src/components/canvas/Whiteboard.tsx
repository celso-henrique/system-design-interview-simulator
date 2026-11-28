"use client";

import { useSyncExternalStore } from "react";
import { Excalidraw } from "@excalidraw/excalidraw";
import "@excalidraw/excalidraw/index.css";
import type { ExcalidrawInitialDataState } from "@excalidraw/excalidraw/types";
import type { Scene } from "@/lib/interview/types";

const DARK = "(prefers-color-scheme: dark)";
const subscribeTheme = (callback: () => void) => { const query = window.matchMedia(DARK); query.addEventListener("change", callback); return () => query.removeEventListener("change", callback); };

type Props = {
  initialScene?: Scene;
  onChange: (scene: Scene) => void;
  readOnly?: boolean;
};

export default function Whiteboard({ initialScene, onChange, readOnly = false }: Props) {
  // Follow the OS theme like the rest of the app instead of a white canvas inside a dark page.
  const dark = useSyncExternalStore(subscribeTheme, () => window.matchMedia(DARK).matches, () => false);
  return (
    <div style={{ height: "var(--board-h, 480px)", width: "100%" }}>
      <Excalidraw
        initialData={initialScene as ExcalidrawInitialDataState | undefined}
        viewModeEnabled={readOnly}
        theme={dark ? "dark" : "light"}
        onChange={(elements, appState) => onChange({
          elements: [...elements],
          appState: {
            viewBackgroundColor: appState.viewBackgroundColor,
            gridSize: appState.gridSize,
            theme: appState.theme,
          },
        })}
        UIOptions={{ canvasActions: { saveToActiveFile: false, loadScene: false, export: false } }}
      />
    </div>
  );
}
