import { type CodeFile, framer } from "framer-plugin";

export const COMPONENT_FILE_NAME = "Databuddy.tsx";

const COMPONENT_FILE_CONTENT = `import { addPropertyControls, ControlType } from "framer"
import { useEffect, useRef } from "react"

function parseProperties(json) {
    if (!json) return undefined
    try {
        return JSON.parse(json)
    } catch {
        return undefined
    }
}

function fire(eventName, properties) {
    if (!eventName) return
    window.databuddy?.track(eventName, parseProperties(properties))
}

export function TrackClick(props) {
    const handleClick = () => fire(props.eventName, props.properties)
    return (
        <div
            onClickCapture={handleClick}
            style={{ width: "100%", height: "100%", display: "contents" }}
        >
            {props.children}
        </div>
    )
}

TrackClick.displayName = "Track Click"

addPropertyControls(TrackClick, {
    eventName: {
        type: ControlType.String,
        title: "Event",
        defaultValue: "button_clicked",
        placeholder: "button_clicked",
    },
    properties: {
        type: ControlType.String,
        title: "Properties",
        placeholder: '{"plan":"pro"}',
        description: "Optional JSON. Keep keys low-cardinality.",
    },
    children: {
        type: ControlType.ComponentInstance,
        title: "Layer",
    },
})

export function TrackSubmit(props) {
    const handleSubmit = () => fire(props.eventName, props.properties)
    return (
        <div
            onSubmitCapture={handleSubmit}
            style={{ width: "100%", height: "100%", display: "contents" }}
        >
            {props.children}
        </div>
    )
}

TrackSubmit.displayName = "Track Submit"

addPropertyControls(TrackSubmit, {
    eventName: {
        type: ControlType.String,
        title: "Event",
        defaultValue: "form_submitted",
        placeholder: "form_submitted",
    },
    properties: {
        type: ControlType.String,
        title: "Properties",
        placeholder: '{"form":"contact"}',
        description: "Optional JSON. Keep keys low-cardinality.",
    },
    children: {
        type: ControlType.ComponentInstance,
        title: "Form",
    },
})

export function TrackView(props) {
    const ref = useRef(null)
    const fired = useRef(false)
    useEffect(() => {
        const el = ref.current
        if (!el) return
        const observer = new IntersectionObserver(
            ([entry]) => {
                if (entry.isIntersecting && !fired.current) {
                    fired.current = true
                    fire(props.eventName, props.properties)
                }
            },
            { threshold: props.threshold ?? 0.5 }
        )
        observer.observe(el)
        return () => observer.disconnect()
    }, [props.eventName, props.properties, props.threshold])
    return (
        <div
            ref={ref}
            style={{ width: "100%", height: "100%", display: "contents" }}
        >
            {props.children}
        </div>
    )
}

TrackView.displayName = "Track View"

addPropertyControls(TrackView, {
    eventName: {
        type: ControlType.String,
        title: "Event",
        defaultValue: "section_viewed",
        placeholder: "section_viewed",
    },
    properties: {
        type: ControlType.String,
        title: "Properties",
        placeholder: '{"section":"hero"}',
        description: "Optional JSON. Keep keys low-cardinality.",
    },
    threshold: {
        type: ControlType.Number,
        title: "Threshold",
        defaultValue: 0.5,
        min: 0,
        max: 1,
        step: 0.1,
        description: "Portion visible to fire (0-1).",
    },
    children: {
        type: ControlType.ComponentInstance,
        title: "Layer",
    },
})
`;

function findComponentFile(files: readonly CodeFile[]): CodeFile | null {
  return files.find((file) => file.name === COMPONENT_FILE_NAME) ?? null;
}

export interface InstallResult {
  status: "created" | "updated";
  componentCount: number;
}

function countComponents(file: CodeFile): number {
  return file.exports.filter((e) => e.type === "component").length;
}

export async function installComponents(): Promise<InstallResult> {
  const files = await framer.getCodeFiles();
  const existing = findComponentFile(files);
  if (existing) {
    const updated = await existing.setFileContent(COMPONENT_FILE_CONTENT);
    await updated.navigateTo();
    return { status: "updated", componentCount: countComponents(updated) };
  }
  const file = await framer.createCodeFile(
    COMPONENT_FILE_NAME,
    COMPONENT_FILE_CONTENT
  );
  await file.navigateTo();
  return { status: "created", componentCount: countComponents(file) };
}

export async function removeComponents(): Promise<void> {
  const files = await framer.getCodeFiles();
  const existing = findComponentFile(files);
  if (existing) {
    await existing.remove();
  }
}

export function subscribeToComponentFile(
  callback: (file: CodeFile | null) => void
): () => void {
  return framer.subscribeToCodeFiles((files) => {
    callback(findComponentFile(files));
  });
}
