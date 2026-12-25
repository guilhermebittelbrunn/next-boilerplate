import { FormSkeleton } from "@/shared/components/ui/FormSkeleton";
import { PageSkeleton } from "@/shared/components/ui/PageSkeleton";

export default function Loading() {
    return (
        <PageSkeleton description width="narrow">
            <div className="rounded-xl bg-card p-5 shadow-card sm:p-6">
                <FormSkeleton columns={1} fields={2} />
            </div>
        </PageSkeleton>
    );
}
