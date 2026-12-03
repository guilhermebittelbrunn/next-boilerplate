import { Button } from "@base-ui/react";
import { cn } from "@repo/design-system/lib/utils";
import { getDictionary } from "@repo/internationalization/client";
import { EyeIcon, EyeOffIcon } from "lucide-react";
import { useState } from "react";
import {
    type Control,
    type ControllerProps,
    type FieldValues,
    type Path,
    useFormContext,
} from "react-hook-form";
import {
    FormControl,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from "../../ui/form";
import { Input, type InputProps } from "../../ui/input";
import { useSubmitEnterGuard } from "./useSubmitEnterGuard";

interface HookFormInputPasswordProps<T extends FieldValues> extends InputProps {
    control?: Control<T>;
    name: Path<T>;
    label: string;
    required?: boolean;
    controllerProps?: Omit<ControllerProps<T>, "name" | "control" | "render">;
    hidden?: boolean;
}

export function HookFormInputPassword<T extends FieldValues>(
    props: HookFormInputPasswordProps<T>
) {
    const {
        control,
        name,
        label,
        controllerProps,
        required = false,
        hidden = false,
        ...rest
    } = props;
    const { formState } = useFormContext();
    const guardSubmitEnter = useSubmitEnterGuard();
    const { dictionary } = getDictionary();
    const passwordToggleCopy = dictionary.components.inputPassword;
    const [showPassword, setShowPassword] = useState(false);

    const toggleShowPassword = () => setShowPassword(!showPassword);

    if (hidden) {
        return null;
    }

    return (
        <FormField
            control={control}
            name={name}
            render={({ field, fieldState }) => {
                const errorMessage = fieldState.error?.message;

                return (
                    <FormItem>
                        <FormLabel invalid={Boolean(errorMessage)}>
                            {label}
                            {required ? (
                                <span
                                    aria-hidden="true"
                                    className="text-destructive"
                                >
                                    {" *"}
                                </span>
                            ) : null}
                        </FormLabel>
                        <div className="relative">
                            <FormControl>
                                <Input
                                    aria-required={required}
                                    className={cn(
                                        "pr-10",
                                        errorMessage && "border-destructive"
                                    )}
                                    placeholder="••••••••"
                                    readOnly={formState.isSubmitting}
                                    {...field}
                                    {...rest}
                                    onKeyDown={(event) => {
                                        guardSubmitEnter(event);
                                        rest.onKeyDown?.(event);
                                    }}
                                    type={showPassword ? "text" : "password"}
                                />
                            </FormControl>
                            <Button
                                aria-label={
                                    showPassword
                                        ? passwordToggleCopy.hide
                                        : passwordToggleCopy.show
                                }
                                className="pressable -translate-y-1/2 absolute top-1/2 right-1.5 inline-flex size-7 items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/40"
                                onClick={toggleShowPassword}
                            >
                                {showPassword ? (
                                    <EyeIcon className="h-4 w-4" />
                                ) : (
                                    <EyeOffIcon className="h-4 w-4" />
                                )}
                            </Button>
                        </div>
                        <FormMessage message={errorMessage} />
                    </FormItem>
                );
            }}
            {...controllerProps}
        />
    );
}
