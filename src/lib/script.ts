import { framer } from "framer-plugin";

const SETTING_PREFIX = "databuddy-";

const attributeMap: Record<string, string> = {
  hashChanges: "data-track-hash-changes",
  dataAttributes: "data-track-attributes",
  outboundLinks: "data-track-outgoing-links",
  interactions: "data-track-interactions",
  performance: "data-track-performance",
  webVitals: "data-track-web-vitals",
  errors: "data-track-errors",
  usePixel: "data-use-pixel",
  ignoreBotDetection: "data-ignore-bot-detection",
};

const SCRIPT_URL = "https://cdn.databuddy.cc/databuddy.js";
const DEBUG_SCRIPT_URL = "https://cdn.databuddy.cc/databuddy-debug.js";
const DEFAULT_DASHBOARD_URL = "https://app.databuddy.cc/websites";

export function isValidHttpUrl(value: string): boolean {
  if (!value) {
    return true;
  }
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export async function getDatabuddyDashboardUrl(): Promise<string> {
  const customUrl = await framer.getPluginData(
    `${SETTING_PREFIX}customDashboardUrl`
  );
  return customUrl || DEFAULT_DASHBOARD_URL;
}

async function createDataAttributes(): Promise<string> {
  const attributes: string[] = [];

  for (const [settingId, dataAttr] of Object.entries(attributeMap)) {
    const value = await framer.getPluginData(`${SETTING_PREFIX}${settingId}`);
    if (value === "true") {
      attributes.push(`${dataAttr}="true"`);
    }
  }

  return attributes.join("\n    ");
}

function escapeAttr(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function attr(name: string, value: string): string {
  return `\n    ${name}="${escapeAttr(value)}"`;
}

export async function createScript(): Promise<string> {
  const clientId =
    (await framer.getPluginData(`${SETTING_PREFIX}clientId`)) ?? "";

  if (!clientId) {
    return "";
  }

  const customApiUrl = await framer.getPluginData(
    `${SETTING_PREFIX}customApiUrl`
  );
  const isDisabled = await framer.getPluginData(`${SETTING_PREFIX}disabled`);
  const isDebug = await framer.getPluginData(`${SETTING_PREFIX}debug`);
  const scriptUrl = isDebug === "true" ? DEBUG_SCRIPT_URL : SCRIPT_URL;
  const dataAttributes = await createDataAttributes();
  const attrString = dataAttributes ? `\n    ${dataAttributes}` : "";

  const samplingRaw = await framer.getPluginData(
    `${SETTING_PREFIX}samplingRate`
  );
  const samplingNumber = samplingRaw ? Number(samplingRaw) : Number.NaN;
  const includeSampling =
    Number.isFinite(samplingNumber) &&
    samplingNumber >= 0 &&
    samplingNumber < 1;

  const skipPatterns = await framer.getPluginData(
    `${SETTING_PREFIX}skipPatterns`
  );
  const maskPatterns = await framer.getPluginData(
    `${SETTING_PREFIX}maskPatterns`
  );

  const apiUrlAttr =
    customApiUrl && isValidHttpUrl(customApiUrl)
      ? attr("data-api-url", customApiUrl)
      : "";
  const disabledAttr =
    isDisabled === "true" ? `\n    data-disabled="true"` : "";
  const samplingAttr = includeSampling
    ? attr("data-sampling-rate", String(samplingNumber))
    : "";
  const skipAttr = skipPatterns ? attr("data-skip-patterns", skipPatterns) : "";
  const maskAttr = maskPatterns ? attr("data-mask-patterns", maskPatterns) : "";

  return `<script
    src="${scriptUrl}"${attr("data-client-id", clientId)}${apiUrlAttr}${disabledAttr}${samplingAttr}${skipAttr}${maskAttr}${attrString}
    crossorigin="anonymous"
    async
></script>`;
}

export async function updateScript(): Promise<void> {
  const script = await createScript();

  await framer.setCustomCode({
    html: script,
    location: "headEnd",
  });
}

export async function removeScript(): Promise<void> {
  await framer.setCustomCode({
    html: null,
    location: "headEnd",
  });
}
