import { cn } from '@repo/design-system/lib/utils';
import type { ComponentProps } from 'react';

type LabelProps = ComponentProps<'label'> & {
    required?: boolean;
    invalid?: boolean;
};

export function Label({
    children,
    className,
    invalid,
    required,
    ...props
}: LabelProps) {
    return (
        <label
            className={cn(
                'block text-sm font-medium',
                invalid ? 'text-destructive' : 'text-foreground',
                className
            )}
            {...props}
        >
            {children}
            {required ? (
                <span aria-hidden="true" className="text-destructive">
                    {' *'}
                </span>
            ) : null}
        </label>
    );
}
