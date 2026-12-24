import { Skeleton } from "@repo/design-system/components/ui/skeleton";
import { PageSkeleton } from "@/shared/components/ui/PageSkeleton";
import { TableSkeleton } from "@/shared/components/ui/TableSkeleton";

export default function Loading() {
    return (
        <PageSkeleton description>
            <div className="flex flex-col gap-6">
                <Skeleton className="h-15.5 w-full sm:max-w-56" />
                <TableSkeleton />
            </div>
        </PageSkeleton>
    );
}
