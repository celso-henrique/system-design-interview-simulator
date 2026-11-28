"use client";

import { Excalidraw } from "@excalidraw/excalidraw";
import "@excalidraw/excalidraw/index.css";
import type { ExcalidrawInitialDataState } from "@excalidraw/excalidraw/types";
import type { Scene } from "@/lib/interview/types";

type Props = {
  initialScene?: Scene;
  onChange: (scene: Scene) => void;
  readOnly?: boolean;
};

export default function Whiteboard({ initialScene, onChange, readOnly = false }: Props) {
  return (
    <div style={{ height: "min(70vh, 720px)", minHeight: 400, width: "100%" }}>
      <Excalidraw
        initialData={initialScene as ExcalidrawInitialDataState | undefined}
        viewModeEnabled={readOnly}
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
