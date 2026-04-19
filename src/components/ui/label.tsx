import { InfoIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { Tooltip, TooltipContent, TooltipTrigger } from "./tooltip";

interface LabelWithTooltipProps {
  htmlFor?: string;
  children: ReactNode;
  tooltip: ReactNode;
  className?: string;
}

export function LabelWithTooltip({
  htmlFor,
  children,
  tooltip,
  className,
}: LabelWithTooltipProps) {
  return (
    <label className={`label-tooltip ${className ?? ""}`} htmlFor={htmlFor}>
      <span>{children}</span>
      <Tooltip>
        <TooltipTrigger render={<InfoIcon className="info-icon" />} />
        <TooltipContent className="tooltip-large" side="top">
          <p>{tooltip}</p>
        </TooltipContent>
      </Tooltip>
    </label>
  );
}
