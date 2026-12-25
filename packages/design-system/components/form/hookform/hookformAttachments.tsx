"use client";

import {
    type Control,
    type ControllerProps,
    type FieldValues,
    type Path,
    useFormContext,
} from "react-hook-form";
import {
    AttachmentsInput,
    type AttachmentsInputProps,
} from "../../ui/attachments-input";
import { FormControl, FormField, FormItem, FormMessage } from "../../ui/form";

export type HookFormAttachmentsProps<T extends FieldValues> = Omit<
    AttachmentsInputProps,
    "error" | "onChange" | "value"
> & {
    control?: Control<T>;
    name: Path<T>;
    controllerProps?: Omit<ControllerProps<T>, "name" | "control" | "render">;
};

export function HookFormAttachments<T extends FieldValues>({
    control,
    name,
    controllerProps,
    ...rest
}: HookFormAttachmentsProps<T>): React.ReactElement {
    const { formState } = useFormContext();

    return (
        <FormField
            control={control}
            name={name}
            render={({ field, fieldState }) => {
                const errorMessage = fieldState.error?.message;
                return (
                    <FormItem>
                        <FormControl>
                            <AttachmentsInput
                                {...rest}
                                disabled={
                                    formState.isSubmitting || rest.disabled
                                }
                                error={errorMessage}
                                id={field.name}
                                onBlur={field.onBlur}
                                onChange={field.onChange}
                                value={field.value ?? []}
                            />
                        </FormControl>
                        <FormMessage message={errorMessage} />
                    </FormItem>
                );
            }}
            {...controllerProps}
        />
    );
}
