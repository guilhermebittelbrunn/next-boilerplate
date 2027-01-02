"use client";

import { HookFormDateInput } from "@repo/design-system/components/form/hookform/hookformDateInput";
import { HookFormInput } from "@repo/design-system/components/form/hookform/hookformInput";
import { HookFormRadioGroup } from "@repo/design-system/components/form/hookform/hookformRadioGroup";
import { HookFormTextarea } from "@repo/design-system/components/form/hookform/hookformTextarea";
import { getDictionary } from "@repo/internationalization/client";
import { type Locale, locales } from "@repo/internationalization/utils";
import {
    ANNOUNCEMENT_LEVELS,
    ANNOUNCEMENT_MESSAGE_MAX_LENGTH,
} from "@repo/sdk/src/types";
import { useDisplayTimeZone } from "@/shared/providers/DisplayTimeZoneProvider";

export function AnnouncementFormFields({
    defaultLocale,
}: {
    readonly defaultLocale: Locale;
}) {
    const { dictionary } = getDictionary();
    const { level, form } = dictionary.apps.app.pages.admin.announcements;
    const timeZone = useDisplayTimeZone();
    const orderedLocales = [
        defaultLocale,
        ...locales.filter((locale) => locale !== defaultLocale),
    ];

    return (
        <>
            <div className="md:col-span-2">
                <HookFormRadioGroup
                    label={form.fields.level}
                    name="level"
                    options={ANNOUNCEMENT_LEVELS.map((value) => ({
                        value,
                        label: level[value],
                    }))}
                    orientation="horizontal"
                />
            </div>
            {orderedLocales.map((locale) => (
                <div className="md:col-span-2" key={locale}>
                    <HookFormTextarea
                        hint={
                            locale === defaultLocale
                                ? undefined
                                : form.hints.fallback
                        }
                        label={form.fields.messages[locale]}
                        lang={locale}
                        maxLength={ANNOUNCEMENT_MESSAGE_MAX_LENGTH}
                        name={`messages.${locale}`}
                        required={locale === defaultLocale}
                    />
                </div>
            ))}
            <div className="flex flex-col gap-2 md:col-span-2">
                <HookFormInput
                    autoComplete="off"
                    inputMode="url"
                    label={form.fields.link}
                    name="linkUrl"
                    spellCheck={false}
                />
                <p className="text-muted-foreground text-xs">
                    {form.hints.link}
                </p>
            </div>
            <HookFormDateInput
                label={form.fields.startDate}
                name="startDate"
                required
            />
            <HookFormInput
                label={form.fields.startTime}
                name="startTime"
                required
                type="time"
            />
            <HookFormDateInput
                label={form.fields.endDate}
                name="endDate"
                required
            />
            <HookFormInput
                label={form.fields.endTime}
                name="endTime"
                required
                type="time"
            />
            {timeZone ? (
                <p className="text-muted-foreground text-xs md:col-span-2">
                    {form.hints.timeZone.replace("{timeZone}", timeZone)}
                </p>
            ) : null}
        </>
    );
}
