import { CaretDownIcon } from "@phosphor-icons/react";
import { framer, useIsAllowedTo } from "framer-plugin";
import { useCallback, useEffect, useRef, useState } from "react";
import "./framer.css";
import "./App.css";

import { Checkbox } from "./components/ui/checkbox";
import { LabelWithTooltip } from "./components/ui/label";
import { useCustomCode } from "./hooks/use-custom-code";
import { useComponentFile } from "./hooks/use-component-file";
import { installComponents, removeComponents } from "./lib/components";
import {
  getDatabuddyDashboardUrl,
  isValidHttpUrl,
  removeScript,
  updateScript,
} from "./lib/script";
import {
  getDefaultValue,
  loadSettings,
  type Settings,
  saveSetting,
} from "./lib/settings";
import type { TrackingFields } from "./types/tracking-options";
import { trackingOptions } from "./util/integration";

framer.showUI({
  position: "top right",
  width: 300,
  height: 460,
});

interface OptionRowProps {
  option: TrackingFields;
  checked: boolean;
  disabled?: boolean;
  onChange: (id: string, checked: boolean) => void;
}

function OptionRow({ option, checked, disabled, onChange }: OptionRowProps) {
  return (
    <div className="option-row">
      <LabelWithTooltip
        className={disabled ? "disabled" : ""}
        tooltip={option.description}
      >
        {option.label}
      </LabelWithTooltip>
      <Checkbox
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(option.id, e.target.checked)}
      />
    </div>
  );
}

interface SectionProps {
  title: string;
  options: TrackingFields[];
  settings: Settings;
  disabled?: boolean;
  onChange: (id: string, checked: boolean) => void;
}

function Section({
  title,
  options,
  settings,
  disabled,
  onChange,
}: SectionProps) {
  const enabledCount = options.filter((option) => {
    const value = settings[option.id];
    return value === "true" || (value === null && option.default);
  }).length;

  return (
    <div className="section">
      <div className="section-header">
        <span className="section-title">{title}</span>
        <span className="section-count">
          {enabledCount}/{options.length}
        </span>
      </div>
      {options.map((option) => {
        const value = settings[option.id];
        const checked =
          value === null ? getDefaultValue(option.id) : value === "true";
        return (
          <OptionRow
            checked={checked}
            disabled={disabled}
            key={option.id}
            onChange={onChange}
            option={option}
          />
        );
      })}
    </div>
  );
}

export function App() {
  const customCode = useCustomCode();
  const canEdit = useIsAllowedTo("setCustomCode", "setPluginData");
  const canCreateComponents = useIsAllowedTo("createCodeFile");
  const componentFile = useComponentFile();
  const componentsInstalled = componentFile !== null;
  const [settings, setSettings] = useState<Settings | null>(null);
  const [clientId, setClientId] = useState("");
  const [customDashboardUrl, setCustomDashboardUrl] = useState("");
  const [customApiUrl, setCustomApiUrl] = useState("");
  const [debug, setDebug] = useState(false);
  const [trackingDisabled, setTrackingDisabled] = useState(false);
  const [samplingRate, setSamplingRate] = useState("");
  const [skipPatterns, setSkipPatterns] = useState("");
  const [maskPatterns, setMaskPatterns] = useState("");
  const [showSelfHosted, setShowSelfHosted] = useState(false);
  const clientIdRef = useRef(clientId);
  clientIdRef.current = clientId;

  const isLoading = !customCode || settings === null;
  const isInstalled = customCode?.headEnd?.html != null;

  useEffect(() => {
    loadSettings().then((s) => {
      setSettings(s);
      setClientId(s.clientId ?? "");
      setCustomDashboardUrl(s.customDashboardUrl ?? "");
      setCustomApiUrl(s.customApiUrl ?? "");
      setDebug(s.debug === "true");
      setTrackingDisabled(s.disabled === "true");
      setSamplingRate(s.samplingRate ?? "");
      setSkipPatterns(s.skipPatterns ?? "");
      setMaskPatterns(s.maskPatterns ?? "");
    });
  }, []);

  const handleInstallComponents = useCallback(async () => {
    if (!canCreateComponents) {
      framer.notify("You need edit access to add code files", {
        variant: "warning",
      });
      return;
    }
    try {
      const { status, componentCount } = await installComponents();
      if (componentCount === 0) {
        framer.notify(
          "File created but Framer didn't detect any components — check Databuddy.tsx for errors",
          { variant: "warning" }
        );
        return;
      }
      const verb = status === "created" ? "Created" : "Updated";
      framer.notify(
        `${verb} Databuddy.tsx — ${componentCount} component${componentCount === 1 ? "" : "s"} ready`,
        { variant: "success" }
      );
    } catch (error) {
      framer.notify(
        error instanceof Error ? error.message : "Could not create file",
        { variant: "error" }
      );
    }
  }, [canCreateComponents]);

  const handleRemoveComponents = useCallback(async () => {
    try {
      await removeComponents();
      framer.notify("Databuddy.tsx removed", { variant: "info" });
    } catch (error) {
      framer.notify(
        error instanceof Error ? error.message : "Could not remove file",
        { variant: "error" }
      );
    }
  }, []);

  useEffect(() => {
    framer.setMenu([
      {
        label: "Open Dashboard",
        onAction: async () => {
          const dashboardUrl = await getDatabuddyDashboardUrl();
          window.open(`${dashboardUrl}/${clientIdRef.current}`, "_blank");
        },
      },
      {
        label: componentsInstalled
          ? "Open Tracking Components"
          : "Install Tracking Components",
        onAction: handleInstallComponents,
      },
      ...(componentsInstalled
        ? [
            {
              label: "Remove Tracking Components",
              onAction: handleRemoveComponents,
            } as const,
          ]
        : []),
      { type: "separator" },
      {
        label: "Documentation",
        onAction: () => window.open("https://databuddy.cc/docs", "_blank"),
      },
      {
        label: "Report an issue",
        onAction: () =>
          window.open(
            "https://github.com/databuddy-analytics/databuddy-framer/issues/new",
            "_blank"
          ),
      },
    ]);
  }, [handleInstallComponents, handleRemoveComponents, componentsInstalled]);

  const handleSettingChange = useCallback(
    async (id: string, checked: boolean) => {
      const value = checked ? "true" : "false";
      await saveSetting(id, value);
      setSettings((prev) => (prev ? { ...prev, [id]: value } : null));
      if (isInstalled) {
        await updateScript();
      }
    },
    [isInstalled]
  );

  const handleClientIdChange = useCallback(
    async (value: string) => {
      setClientId(value);
      await saveSetting("clientId", value || null);
      if (isInstalled) {
        await updateScript();
      }
    },
    [isInstalled]
  );

  const saveDashboardUrl = useCallback(async () => {
    if (!isValidHttpUrl(customDashboardUrl)) {
      framer.notify("Dashboard URL must start with http(s)://", {
        variant: "error",
      });
      return;
    }
    await saveSetting("customDashboardUrl", customDashboardUrl || null);
  }, [customDashboardUrl]);

  const saveApiUrl = useCallback(async () => {
    if (!isValidHttpUrl(customApiUrl)) {
      framer.notify("API URL must start with http(s)://", { variant: "error" });
      return;
    }
    await saveSetting("customApiUrl", customApiUrl || null);
    if (isInstalled) {
      await updateScript();
    }
  }, [customApiUrl, isInstalled]);

  const handleDebugChange = useCallback(
    async (checked: boolean) => {
      setDebug(checked);
      await saveSetting("debug", checked ? "true" : "false");
      if (isInstalled) {
        await updateScript();
      }
    },
    [isInstalled]
  );

  const handleDisabledChange = useCallback(
    async (checked: boolean) => {
      setTrackingDisabled(checked);
      await saveSetting("disabled", checked ? "true" : "false");
      if (isInstalled) {
        await updateScript();
      }
    },
    [isInstalled]
  );

  const handleSamplingRateChange = useCallback(
    async (value: string) => {
      setSamplingRate(value);
      await saveSetting("samplingRate", value || null);
      if (isInstalled) {
        await updateScript();
      }
    },
    [isInstalled]
  );

  const handleSkipPatternsChange = useCallback(
    async (value: string) => {
      setSkipPatterns(value);
      await saveSetting("skipPatterns", value || null);
      if (isInstalled) {
        await updateScript();
      }
    },
    [isInstalled]
  );

  const handleMaskPatternsChange = useCallback(
    async (value: string) => {
      setMaskPatterns(value);
      await saveSetting("maskPatterns", value || null);
      if (isInstalled) {
        await updateScript();
      }
    },
    [isInstalled]
  );

  const handleInstall = useCallback(async () => {
    if (!canEdit) {
      framer.notify("You need edit access to configure Databuddy", {
        variant: "warning",
      });
      return;
    }
    try {
      if (isInstalled) {
        await removeScript();
        framer.notify("Databuddy removed", { variant: "info" });
      } else {
        await updateScript();
        framer.notify("Databuddy installed — publish your site to go live", {
          variant: "success",
        });
      }
    } catch (error) {
      framer.notify(
        error instanceof Error ? error.message : "Something went wrong",
        { variant: "error" }
      );
    }
  }, [canEdit, isInstalled]);

  if (isLoading) {
    return (
      <main style={{ alignItems: "center", justifyContent: "center" }}>
        <p style={{ color: "var(--framer-color-text-secondary)" }}>
          Loading...
        </p>
      </main>
    );
  }

  const installDisabled = !(clientId && canEdit);
  let installTitle: string | undefined;
  if (!canEdit) {
    installTitle = "You need edit access to configure Databuddy";
  } else if (!clientId) {
    installTitle = "Enter a Client ID to install";
  }

  let pauseTitle = "Install first to pause";
  if (isInstalled) {
    pauseTitle = trackingDisabled ? "Resume tracking" : "Pause tracking";
  }

  return (
    <main>
      <div className="input-group">
        <label className="input-label" htmlFor="clientId">
          Client ID
        </label>
        <input
          disabled={!canEdit}
          id="clientId"
          onChange={(e) => handleClientIdChange(e.target.value)}
          placeholder="Enter your Databuddy Client ID"
          type="text"
          value={clientId}
        />
      </div>

      <div className="scroll-area">
        <Section
          disabled={!isInstalled}
          onChange={handleSettingChange}
          options={trackingOptions.coreTracking}
          settings={settings}
          title="Core Tracking"
        />

        <Section
          disabled={!isInstalled}
          onChange={handleSettingChange}
          options={trackingOptions.advancedFeatures}
          settings={settings}
          title="Advanced Features"
        />

        <div className="section">
          <div className="section-header">
            <span className="section-title">Filtering</span>
          </div>
          <div className="input-group">
            <LabelWithTooltip
              htmlFor="samplingRate"
              tooltip="Percentage of events to track (0.0 to 1.0). Leave empty for 100%. Use 0.5 to sample 50% of traffic."
            >
              Sampling Rate
            </LabelWithTooltip>
            <input
              disabled={!isInstalled}
              id="samplingRate"
              max="1"
              min="0"
              onChange={(e) => handleSamplingRateChange(e.target.value)}
              placeholder="1.0"
              step="0.1"
              type="number"
              value={samplingRate}
            />
          </div>
          <div className="input-group">
            <LabelWithTooltip
              htmlFor="skipPatterns"
              tooltip={
                'JSON array of paths to exclude from tracking. Supports globs. e.g. ["/admin/*", "/private"]'
              }
            >
              Skip Patterns
            </LabelWithTooltip>
            <input
              disabled={!isInstalled}
              id="skipPatterns"
              onChange={(e) => handleSkipPatternsChange(e.target.value)}
              placeholder='["/admin/*", "/private"]'
              type="text"
              value={skipPatterns}
            />
          </div>
          <div className="input-group">
            <LabelWithTooltip
              htmlFor="maskPatterns"
              tooltip={
                'JSON array of path patterns to anonymize in analytics (e.g. redact IDs from URLs). Supports globs. e.g. ["/users/*", "/orders/*"]'
              }
            >
              Mask Patterns
            </LabelWithTooltip>
            <input
              disabled={!isInstalled}
              id="maskPatterns"
              onChange={(e) => handleMaskPatternsChange(e.target.value)}
              placeholder='["/users/*", "/orders/*"]'
              type="text"
              value={maskPatterns}
            />
          </div>
        </div>

        <div className="section">
          <div className="section-header">
            <span className="section-title">Custom Events</span>
          </div>
          <div className="components-card">
            <ul className="components-list">
              <li>
                <span className="components-name">Track Click</span>
                <span className="components-desc">Wrap a button or layer</span>
              </li>
              <li>
                <span className="components-name">Track Submit</span>
                <span className="components-desc">Wrap a form</span>
              </li>
              <li>
                <span className="components-name">Track View</span>
                <span className="components-desc">Fire on viewport entry</span>
              </li>
            </ul>
            <div className="components-footer">
              {componentsInstalled ? (
                <>
                  <span className="components-footer-hint">
                    Find them in the Assets panel
                  </span>
                  <button
                    className="components-remove"
                    onClick={handleRemoveComponents}
                    type="button"
                  >
                    Remove
                  </button>
                </>
              ) : (
                <button
                  className="framer-button-primary components-install"
                  disabled={!canCreateComponents}
                  onClick={handleInstallComponents}
                  type="button"
                >
                  Add to project
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="section">
          <div className="collapsible">
            <button
              aria-expanded={showSelfHosted}
              className="collapsible-toggle"
              onClick={() => setShowSelfHosted(!showSelfHosted)}
              type="button"
            >
              <span>Self-Hosted</span>
              <CaretDownIcon
                className={`collapsible-caret ${showSelfHosted ? "expanded" : ""}`}
                size={12}
              />
            </button>
            <div
              className={`collapsible-panel ${showSelfHosted ? "open" : ""}`}
            >
              <div className="collapsible-content">
                <div className="input-group">
                  <LabelWithTooltip
                    htmlFor="customDashboardUrl"
                    tooltip="Custom dashboard URL for self-hosted Databuddy instances. Leave empty to use the default hosted dashboard."
                  >
                    Dashboard URL
                  </LabelWithTooltip>
                  <input
                    disabled={!canEdit}
                    id="customDashboardUrl"
                    onBlur={saveDashboardUrl}
                    onChange={(e) => setCustomDashboardUrl(e.target.value)}
                    placeholder="https://app.databuddy.cc/websites"
                    type="url"
                    value={customDashboardUrl}
                  />
                </div>
                <div className="input-group">
                  <LabelWithTooltip
                    htmlFor="customApiUrl"
                    tooltip="Custom ingestion API URL for self-hosted Databuddy instances. Leave empty to use the default."
                  >
                    API URL
                  </LabelWithTooltip>
                  <input
                    disabled={!canEdit}
                    id="customApiUrl"
                    onBlur={saveApiUrl}
                    onChange={(e) => setCustomApiUrl(e.target.value)}
                    placeholder="https://basket.databuddy.cc"
                    type="url"
                    value={customApiUrl}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="option-row option-row-bordered">
          <LabelWithTooltip
            className={isInstalled ? "" : "disabled"}
            tooltip="Log tracking events to the browser console for debugging"
          >
            Debug Mode
          </LabelWithTooltip>
          <Checkbox
            checked={debug}
            disabled={!isInstalled}
            onChange={(e) => handleDebugChange(e.target.checked)}
          />
        </div>
      </div>

      <div className="footer">
        <button
          className={
            isInstalled ? "framer-button-secondary" : "framer-button-primary"
          }
          disabled={installDisabled}
          onClick={handleInstall}
          title={installTitle}
          type="button"
        >
          {isInstalled ? "Remove Script" : "Install Script"}
        </button>
        <button
          className="pause-button"
          disabled={!isInstalled}
          onClick={() => handleDisabledChange(!trackingDisabled)}
          title={pauseTitle}
          type="button"
        >
          {trackingDisabled ? "Resume" : "Pause"}
        </button>
      </div>
    </main>
  );
}
