export function configuredApiUrl(): string {
    return process.env.NEXT_PUBLIC_API_URL || "";
}
