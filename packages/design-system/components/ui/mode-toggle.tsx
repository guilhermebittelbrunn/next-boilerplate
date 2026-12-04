"use client";

import { MoonIcon, SunIcon } from "@radix-ui/react-icons";
import { cn } from "@repo/design-system/lib/utils";
import { getDictionary } from "@repo/internationalization/client";
import { useTheme } from "next-themes";
import { Button } from "./button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "./dropdown-menu";

const themeValues = ["light", "dark", "system"] as const;

type ModeToggleProps = {
  triggerProps?: React.ComponentProps<typeof Button>;
};

export const ModeToggle = ({ triggerProps }: ModeToggleProps) => {
  const { theme, setTheme } = useTheme();
  const { dictionary } = getDictionary();
  const modeToggleCopy = dictionary.components.modeToggle;
  const trigger = triggerProps ?? {};

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          {...trigger}
          className={cn("shrink-0 text-foreground", trigger.className)}
          size={trigger.size ?? "icon"}
          variant={trigger.variant ?? "ghost"}
        >
          <SunIcon className="dark:-rotate-90 h-[1.2rem] w-[1.2rem] rotate-0 scale-100 opacity-100 transition-[transform,opacity] duration-200 ease-out motion-reduce:transition-none dark:scale-75 dark:opacity-0" />
          <MoonIcon className="absolute h-[1.2rem] w-[1.2rem] rotate-90 scale-75 opacity-0 transition-[transform,opacity] duration-200 ease-out motion-reduce:transition-none dark:rotate-0 dark:scale-100 dark:opacity-100" />
          <span className="sr-only">{modeToggleCopy.trigger}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuRadioGroup onValueChange={setTheme} value={theme}>
          {themeValues.map((value) => (
            <DropdownMenuRadioItem key={value} value={value}>
              {modeToggleCopy[value]}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
