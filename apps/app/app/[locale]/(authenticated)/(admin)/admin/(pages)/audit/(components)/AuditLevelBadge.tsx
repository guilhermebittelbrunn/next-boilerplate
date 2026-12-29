"use client";

import { Badge } from "@repo/design-system/components/ui/badge";
import { getDictionary } from "@repo/internationalization/client";
import { AuditLevel } from "@repo/sdk/src/types";
import { ShieldAlertIcon } from "lucide-react";

export function AuditLevelBadge({ level }: { level: AuditLevel }) {
    const { dictionary } = getDictionary();
    const labels = dictionary.apps.app.pages.admin.auditTrail.list.levelLabels;

    return level === AuditLevel.INFO ? (
        <Badge variant="secondary">{labels[level]}</Badge>
    ) : (
        <Badge variant="warning">
            <ShieldAlertIcon aria-hidden="true" />
            {labels[level]}
        </Badge>
    );
}
