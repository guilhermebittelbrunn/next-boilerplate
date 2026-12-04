import { ModeToggle } from "@repo/design-system/components/ui/mode-toggle";
import { LanguageSwitcher } from "./LanguageSwitcher";

export function PreferenceControls() {
    return (
        <div className="flex shrink-0 items-center gap-1">
            <LanguageSwitcher
                showLabel={false}
                triggerProps={{ className: "rounded-md", size: "icon" }}
            />
            <ModeToggle />
        </div>
    );
}
