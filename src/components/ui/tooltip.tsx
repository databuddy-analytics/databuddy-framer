import { Tooltip as TooltipPrimitive } from "@base-ui/react/tooltip";
import { AnimatePresence, motion } from "framer-motion";

import { cn } from "@/lib/utils";

function TooltipProvider({
  delay = 0,
  ...props
}: TooltipPrimitive.Provider.Props) {
  return (
    <TooltipPrimitive.Provider
      data-slot="tooltip-provider"
      delay={delay}
      {...props}
    />
  );
}

function Tooltip({ ...props }: TooltipPrimitive.Root.Props) {
  return (
    <TooltipProvider>
      <TooltipPrimitive.Root data-slot="tooltip" {...props} />
    </TooltipProvider>
  );
}

function TooltipTrigger({ ...props }: TooltipPrimitive.Trigger.Props) {
  return <TooltipPrimitive.Trigger data-slot="tooltip-trigger" {...props} />;
}

const getSlideDirection = (side: string) => {
  switch (side) {
    case "top":
      return { y: 8 };
    case "bottom":
      return { y: -8 };
    case "left":
      return { x: 8 };
    case "right":
      return { x: -8 };
    default:
      return { y: 8 };
  }
};

function TooltipContent({
  className,
  side = "top",
  sideOffset = 8,
  align = "center",
  alignOffset = 0,
  children,
  ...props
}: TooltipPrimitive.Popup.Props &
  Pick<
    TooltipPrimitive.Positioner.Props,
    "align" | "alignOffset" | "side" | "sideOffset"
  >) {
  const slideDirection = getSlideDirection(side);

  return (
    <TooltipPrimitive.Portal>
      <TooltipPrimitive.Positioner
        align={align}
        alignOffset={alignOffset}
        className="isolate z-50"
        side={side}
        sideOffset={sideOffset}
      >
        <AnimatePresence>
          <TooltipPrimitive.Popup
            data-slot="tooltip-content"
            render={
              <motion.div
                initial={{ opacity: 0, scale: 0.9, ...slideDirection }}
                animate={{ opacity: 1, scale: 1, x: 0, y: 0 }}
                exit={{ opacity: 0, scale: 0.9, ...slideDirection }}
                transition={{
                  type: "spring",
                  stiffness: 500,
                  damping: 30,
                  mass: 0.8,
                }}
              />
            }
            className={cn(
              "z-50 w-fit max-w-sm rounded-lg bg-foreground px-4 py-2.5 text-background text-sm shadow-lg",
              className
            )}
            {...props}
          >
            {children}
            <TooltipPrimitive.Arrow className="z-50 size-3 translate-y-[calc(-50%_-_2px)] rotate-45 rounded-[2px] bg-foreground fill-foreground data-[side=bottom]:top-1 data-[side=left]:top-1/2! data-[side=right]:top-1/2! data-[side=left]:-right-1.5 data-[side=top]:-bottom-3 data-[side=right]:-left-1.5 data-[side=left]:-translate-y-1/2 data-[side=right]:-translate-y-1/2" />
          </TooltipPrimitive.Popup>
        </AnimatePresence>
      </TooltipPrimitive.Positioner>
    </TooltipPrimitive.Portal>
  );
}

export { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider };
