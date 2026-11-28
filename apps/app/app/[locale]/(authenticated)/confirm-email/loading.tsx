import { Card } from "@repo/design-system/components/ui/card";
import { Skeleton } from "@repo/design-system/components/ui/skeleton";
import { FormSkeleton } from "@/shared/components/ui/FormSkeleton";

export default function Loading() {
    return (
        <div className="flex min-h-dvh w-full items-center justify-center bg-background px-4 py-10 sm:px-8">
            <div className="flex w-full max-w-[440px] flex-col gap-6">
                <Skeleton className="h-5 w-48" />
                <Card className="gap-6 p-6 sm:p-8">
                    <Skeleton className="h-4 w-full" />
                    <FormSkeleton columns={1} fields={1} />
                </Card>
            </div>
        </div>
    );
}
