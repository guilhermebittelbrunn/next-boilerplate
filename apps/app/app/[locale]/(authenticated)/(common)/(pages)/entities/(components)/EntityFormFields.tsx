"use client";

import { HookFormAttachments } from "@repo/design-system/components/form/hookform/hookformAttachments";
import { HookFormDateInput } from "@repo/design-system/components/form/hookform/hookformDateInput";
import { HookFormImageUpload } from "@repo/design-system/components/form/hookform/hookformImageUpload";
import { HookFormInput } from "@repo/design-system/components/form/hookform/hookformInput";
import { HookFormRadioGroup } from "@repo/design-system/components/form/hookform/hookformRadioGroup";
import { HookFormSelect } from "@repo/design-system/components/form/hookform/hookformSelect";
import { HookFormSwitch } from "@repo/design-system/components/form/hookform/hookformSwitch";
import { HookFormTextarea } from "@repo/design-system/components/form/hookform/hookformTextarea";
import type { AttachmentsInputProps } from "@repo/design-system/components/ui/attachments-input";
import type { RadioOption } from "@repo/design-system/components/ui/radio-group-input";
import { cn } from "@repo/design-system/lib/utils";
import { getDictionary } from "@repo/internationalization/client";
import { EntityType } from "@repo/sdk/src/types";
import {
    ATTACHMENT_FORMATS,
    attachmentMaxBytes,
    attachmentPolicy,
} from "@repo/shared/utils/helpers/attachmentPolicy";
import { type ReactNode, useMemo } from "react";
import { useFormatDisplayDateTime } from "@/shared/lib/formatDisplayDateTime";
import { formatFileSize } from "@/shared/lib/formatFileSize";
import { isStorageEnabled } from "@/shared/lib/storageEnabled";
import {
    entityGenreUnset,
    entityGenreValues,
} from "../(validations)/entityFormSchema";

type UploadPhotoHandler = (
    file: File,
    onProgress: (percent: number) => void
) => Promise<{ path: string; url: string }>;

export type EntityAttachmentsField = Pick<
    AttachmentsInputProps,
    | "upload"
    | "onUploadingChange"
    | "downloadableIds"
    | "onDownload"
    | "disabled"
>;

const acceptedAttachments = Object.fromEntries(
    attachmentPolicy.types.map((type) => [
        type,
        ATTACHMENT_FORMATS[type].extensions,
    ])
);

type EntityFormFieldsProps = {
    mode: "create" | "update";
    createdAtLabel?: string;
    createdAtValue?: string | null;
    /** Displayable URL of the stored reference; the field itself keeps the reference. */
    photoPreviewUrl?: string | null;
    uploadPhoto?: UploadPhotoHandler;
    photoDisabled?: boolean;
    attachments?: EntityAttachmentsField;
};

function FieldGroupTitle({
    children,
    first = false,
}: {
    children: ReactNode;
    first?: boolean;
}) {
    return (
        <h2
            className={cn(
                "col-span-1 font-semibold text-sm tracking-tight md:col-span-2",
                !first && "mt-1 border-border border-t pt-6"
            )}
        >
            {children}
        </h2>
    );
}

export function EntityFormFields({
    mode,
    createdAtLabel,
    createdAtValue,
    photoPreviewUrl,
    uploadPhoto,
    photoDisabled,
    attachments,
}: EntityFormFieldsProps) {
    const { dictionary, locale } = getDictionary();
    const formatDateTime = useFormatDisplayDateTime();
    const entitiesForm = dictionary.apps.app.pages.common.entities.form;
    const entitiesList = dictionary.apps.app.pages.common.entities.list;
    const canUploadPhoto = Boolean(uploadPhoto) && isStorageEnabled();

    const attachmentTexts = useMemo(() => {
        const copy = entitiesForm.attachments;
        const formats = new Intl.ListFormat(locale, {
            type: "disjunction",
        }).format(
            attachmentPolicy.types.map((type) => ATTACHMENT_FORMATS[type].label)
        );
        const fill = (template: string) =>
            template
                .replace("{formats}", formats)
                .replace("{size}", formatFileSize(attachmentMaxBytes(), locale))
                .replace("{count}", String(attachmentPolicy.maxFiles));

        return {
            ...copy,
            hint: fill(copy.hint),
            limitReached: fill(copy.limitReached),
            errors: {
                ...copy.errors,
                tooLarge: fill(copy.errors.tooLarge),
                typeNotAllowed: fill(copy.errors.typeNotAllowed),
            },
        };
    }, [entitiesForm.attachments, locale]);

    const typeOptions = [
        {
            value: EntityType.FRANCHISE,
            label: entitiesList.typeLabels.franchise,
        },
        {
            value: EntityType.CUSTOMER,
            label: entitiesList.typeLabels.customer,
        },
        {
            value: EntityType.COLLABORATOR,
            label: entitiesList.typeLabels.collaborator,
        },
    ];

    const genreOptions = useMemo<RadioOption[]>(
        () => [
            {
                value: entityGenreUnset,
                label: entitiesForm.genreUnset,
            },
            ...entityGenreValues.map((g) => ({
                value: g,
                label: entitiesForm.genreOptions[g],
            })),
        ],
        [entitiesForm.genreOptions, entitiesForm.genreUnset]
    );

    return (
        <div className="contents">
            {mode === "update" && createdAtValue && createdAtLabel ? (
                <p className="col-span-1 text-muted-foreground text-sm tabular-nums md:col-span-2">
                    {createdAtLabel}: {formatDateTime(createdAtValue)}
                </p>
            ) : null}

            <FieldGroupTitle first>
                {entitiesForm.sections.identity}
            </FieldGroupTitle>

            <div className="col-span-1">
                <HookFormInput
                    autoComplete="off"
                    label={entitiesForm.name}
                    name="name"
                    placeholder={entitiesForm.name}
                    required
                    type="text"
                />
            </div>

            <div className="col-span-1">
                <HookFormSelect
                    label={entitiesForm.type}
                    name="type"
                    options={typeOptions}
                    placeholder={entitiesForm.type}
                    required
                    searchable={false}
                />
            </div>

            <div className="col-span-1 md:col-span-2">
                <HookFormTextarea
                    label={entitiesForm.description}
                    name="description"
                    rows={4}
                />
            </div>

            <div className="col-span-1 md:col-span-2">
                {canUploadPhoto && uploadPhoto ? (
                    <HookFormImageUpload
                        disabled={photoDisabled}
                        label={entitiesForm.photoUpload.label}
                        name="photo"
                        previewSrc={photoPreviewUrl}
                        texts={entitiesForm.photoUpload}
                        upload={uploadPhoto}
                    />
                ) : (
                    <div className="flex flex-col gap-2">
                        <HookFormInput
                            label={entitiesForm.photo}
                            name="photo"
                            placeholder={entitiesForm.photoPlaceholder}
                            type="url"
                        />
                        <p className="text-muted-foreground text-xs">
                            {entitiesForm.photoHint}
                        </p>
                    </div>
                )}
            </div>

            <FieldGroupTitle>{entitiesForm.sections.profile}</FieldGroupTitle>

            <div className="col-span-1">
                <HookFormRadioGroup
                    label={entitiesForm.genre}
                    name="genre"
                    options={genreOptions}
                />
            </div>

            <div className="col-span-1">
                <HookFormDateInput
                    captionLayout="dropdown"
                    label={entitiesForm.birthdate}
                    name="birthdate"
                />
            </div>

            {attachments && isStorageEnabled() ? (
                <>
                    <FieldGroupTitle>
                        {entitiesForm.sections.documents}
                    </FieldGroupTitle>
                    <div className="col-span-1 md:col-span-2">
                        <HookFormAttachments
                            {...attachments}
                            accept={acceptedAttachments}
                            formatSize={(bytes) =>
                                formatFileSize(bytes, locale)
                            }
                            label={attachmentTexts.label}
                            maxFiles={attachmentPolicy.maxFiles}
                            maxSizeBytes={attachmentMaxBytes()}
                            name="attachments"
                            texts={attachmentTexts}
                        />
                    </div>
                </>
            ) : null}

            {mode === "update" ? (
                <>
                    <FieldGroupTitle>
                        {entitiesForm.sections.status}
                    </FieldGroupTitle>
                    <div className="col-span-1 md:col-span-2">
                        <HookFormSwitch
                            description={entitiesForm.enabled}
                            label={entitiesForm.enabled}
                            name="enabled"
                        />
                    </div>
                </>
            ) : null}
        </div>
    );
}
