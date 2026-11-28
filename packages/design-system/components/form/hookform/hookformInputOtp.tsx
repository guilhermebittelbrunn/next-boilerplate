"use client";

import { REGEXP_ONLY_DIGITS } from "input-otp";
import type { ComponentProps } from "react";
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
import { InputOTP, InputOTPGroup, InputOTPSlot } from "../../ui/input-otp";

type InputOTPProps = ComponentProps<typeof InputOTP>;

type HookFormInputOTPProps<T extends FieldValues> = Omit<
    InputOTPProps,
    "value" | "onChange" | "maxLength" | "render" | "children" | "name"
> & {
    control?: Control<T>;
    name: Path<T>;
    label: string;
    /** Number of characters, one box each. */
    length: number;
    /** Defaults to digits only; pass a pattern to accept letters too. */
    pattern?: string;
    controllerProps?: Omit<ControllerProps<T>, "name" | "control" | "render">;
};

export function HookFormInputOTP<T extends FieldValues>({
    control,
    name,
    label,
    length,
    pattern = REGEXP_ONLY_DIGITS,
    controllerProps,
    ...rest
}: HookFormInputOTPProps<T>): React.ReactElement {
    const { formState } = useFormContext();
    const slotIndexes = Array.from({ length }, (_, index) => index);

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
                        </FormLabel>
                        <FormControl>
                            <InputOTP
                                autoComplete="one-time-code"
                                inputMode="numeric"
                                maxLength={length}
                                pattern={pattern}
                                readOnly={formState.isSubmitting}
                                {...rest}
                                name={field.name}
                                onBlur={field.onBlur}
                                onChange={field.onChange}
                                ref={field.ref}
                                value={field.value ?? ""}
                            >
                                <InputOTPGroup>
                                    {slotIndexes.map((index) => (
                                        <InputOTPSlot
                                            aria-invalid={Boolean(errorMessage)}
                                            className="h-11 w-11 text-base tabular-nums"
                                            index={index}
                                            key={index}
                                        />
                                    ))}
                                </InputOTPGroup>
                            </InputOTP>
                        </FormControl>
                        <FormMessage message={errorMessage} />
                    </FormItem>
                );
            }}
            {...controllerProps}
        />
    );
}
