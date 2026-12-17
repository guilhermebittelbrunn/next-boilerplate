import { getDictionary } from "@repo/internationalization/server";
import { redirect } from "next/navigation";
import { commonHomePath } from "@/shared/lib/localePath";

export default async function Home() {
    const { locale } = await getDictionary();
    redirect(commonHomePath(locale));
}
