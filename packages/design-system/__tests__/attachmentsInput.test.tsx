import {
    type AttachmentItem,
    AttachmentsInput,
    type AttachmentsInputProps,
} from "@repo/design-system/components/ui/attachments-input";
import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
} from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

const texts = {
    choose: "Choose",
    drop: "or drop",
    dropActive: "Drop now",
    hint: "PDF only",
    queued: "Queued",
    uploading: "Uploading",
    checking: "Checking",
    retry: "Retry",
    retryFile: "Retry {name}",
    download: "Download {name}",
    remove: "Remove {name}",
    cancel: "Cancel {name}",
    progress: "Upload of {name}",
    attached: "{name} attached.",
    limitReached: "Limit reached",
    errors: {
        tooLarge: "Too large",
        typeNotAllowed: "Bad type",
        empty: "Empty",
        overflow: "{count} left out",
        overflowOne: "1 left out",
        failed: "Failed",
    },
};

const MAX_SIZE = 8;
const MAX_FILES = 3;
const PERCENT = 42;
const DONE = 100;
const RETRY_NAME_RE = /Retry/;

const pdf = (name: string, content = "%PDF") =>
    new File([content], name, { type: "application/pdf" });

const stored = (name: string): AttachmentItem => ({
    id: name,
    name,
    contentType: "application/pdf",
    size: 4,
});

type Pending = {
    file: File;
    signal: AbortSignal;
    resolve: () => void;
    reject: (error: Error) => void;
    progress: (percent: number) => void;
};

function renderField(props: Partial<AttachmentsInputProps> = {}) {
    const calls: Pending[] = [];
    const onValue = vi.fn();
    const onUploadingChange = vi.fn();
    const upload = vi.fn<AttachmentsInputProps["upload"]>(
        (file, { signal, onProgress }) =>
            new Promise((resolve, reject) => {
                calls.push({
                    file,
                    signal,
                    reject,
                    progress: onProgress,
                    resolve: () => resolve(stored(file.name)),
                });
            })
    );

    function Controlled() {
        const [value, setValue] = useState(props.value ?? []);
        return (
            <AttachmentsInput
                accept={{ "application/pdf": ["pdf"] }}
                formatSize={(bytes) => `${bytes} B`}
                label="Attachments"
                maxFiles={MAX_FILES}
                maxSizeBytes={MAX_SIZE}
                onUploadingChange={onUploadingChange}
                texts={texts}
                upload={upload}
                {...props}
                onChange={(next) => {
                    onValue(next);
                    setValue(next);
                }}
                value={value}
            />
        );
    }
    render(<Controlled />);

    return { calls, upload, onValue, onUploadingChange };
}

const pick = (...files: File[]) =>
    fireEvent.change(screen.getByTestId("attachments-picker"), {
        target: { files },
    });

const settle = (run: () => void) =>
    act(async () => {
        run();
        await Promise.resolve();
    });

const button = (name: string) => screen.getByRole("button", { name });

afterEach(cleanup);

describe("AttachmentsInput", () => {
    it("sends one file at a time and keeps every one that finishes", async () => {
        const { calls, upload, onValue, onUploadingChange } = renderField();

        pick(pdf("a.pdf"), pdf("b.pdf"));

        expect(upload).toHaveBeenCalledTimes(1);
        expect(screen.getByText("Queued")).toBeTruthy();
        await settle(() => calls[0]?.resolve());
        await waitFor(() => expect(upload).toHaveBeenCalledTimes(2));
        await settle(() => calls[1]?.resolve());

        expect(onValue).toHaveBeenLastCalledWith([
            stored("a.pdf"),
            stored("b.pdf"),
        ]);
        expect(onUploadingChange).toHaveBeenLastCalledWith(false);
    });

    it("shows the percentage and then that the file is being checked", async () => {
        const { calls } = renderField();

        pick(pdf("a.pdf"));
        await settle(() => calls[0]?.progress(PERCENT));

        expect(screen.getByText("Uploading 42%")).toBeTruthy();
        expect(
            screen.getByRole("progressbar").getAttribute("aria-valuenow")
        ).toBe("42");
        await settle(() => calls[0]?.progress(DONE));
        expect(screen.getByText("Checking")).toBeTruthy();
    });

    it("refuses type, size and empty files without sending them", () => {
        const { upload } = renderField();

        pick(
            new File(["x"], "a.docx", { type: "application/msword" }),
            pdf("big.pdf", "123456789"),
            pdf("empty.pdf", "")
        );

        expect(upload).not.toHaveBeenCalled();
        expect(screen.getByText("Bad type")).toBeTruthy();
        expect(screen.getByText("Too large")).toBeTruthy();
        expect(screen.getByText("Empty")).toBeTruthy();
        expect(
            screen.queryByRole("button", { name: RETRY_NAME_RE })
        ).toBeNull();
    });

    it("resolves an empty browser type from the extension", () => {
        const { upload } = renderField();

        pick(new File(["%PDF"], "scan.PDF", { type: "" }));

        expect(upload.mock.calls[0]?.[1].contentType).toBe("application/pdf");
    });

    it("takes what fits and says how many were left out", () => {
        renderField({ value: [stored("a.pdf"), stored("b.pdf")] });

        pick(pdf("c.pdf"), pdf("d.pdf"), pdf("e.pdf"));

        expect(screen.getByText("2 left out")).toBeTruthy();
        expect(screen.getByText("Limit reached")).toBeTruthy();
        expect((button("Choose") as HTMLButtonElement).disabled).toBe(true);
    });

    it("aborts a cancelled upload without reporting an error", async () => {
        const { calls, onValue, onUploadingChange } = renderField();

        pick(pdf("a.pdf"));
        fireEvent.click(button("Cancel a.pdf"));
        await settle(() => calls[0]?.reject(new Error("canceled")));

        expect(calls[0]?.signal.aborted).toBe(true);
        expect(screen.queryByText("canceled")).toBeNull();
        expect(onValue).not.toHaveBeenCalled();
        expect(onUploadingChange).toHaveBeenLastCalledWith(false);
    });

    it("keeps a failed upload on screen and sends it again on retry", async () => {
        const { calls, upload } = renderField();

        pick(pdf("a.pdf"));
        await settle(() => calls[0]?.reject(new Error("Storage said no")));
        expect(screen.getByText("Storage said no")).toBeTruthy();

        fireEvent.click(button("Retry a.pdf"));

        expect(document.activeElement).toBe(button("Cancel a.pdf"));

        await waitFor(() => expect(upload).toHaveBeenCalledTimes(2));
    });

    it("moves focus to the next remove button, then to the picker", () => {
        renderField({ value: [stored("a.pdf"), stored("b.pdf")] });

        fireEvent.click(button("Remove a.pdf"));
        expect(document.activeElement).toBe(button("Remove b.pdf"));

        fireEvent.click(button("Remove b.pdf"));
        expect(document.activeElement).toBe(button("Choose"));
    });

    it("accepts a drop and keeps a stray one from leaving the page", () => {
        const { upload } = renderField();
        const dataTransfer = { types: ["Files"], files: [pdf("a.pdf")] };

        expect(fireEvent.drop(document.body, { dataTransfer })).toBe(false);
        fireEvent.drop(screen.getByText("PDF only"), { dataTransfer });

        expect(upload).toHaveBeenCalledTimes(1);
    });

    it("still downloads while disabled, and only what is already saved", () => {
        const onDownload = vi.fn();
        renderField({
            disabled: true,
            value: [stored("a.pdf"), stored("b.pdf")],
            downloadableIds: ["a.pdf"],
            onDownload,
        });

        fireEvent.click(button("Download a.pdf"));

        expect(onDownload).toHaveBeenCalledWith(stored("a.pdf"));
        expect(
            screen.queryByRole("button", { name: "Download b.pdf" })
        ).toBeNull();
        expect((button("Remove a.pdf") as HTMLButtonElement).disabled).toBe(
            true
        );
    });

    it("keeps dollar signs of a file name in the accessible names", () => {
        renderField({ value: [stored("a$&$$.pdf")] });

        expect(button("Remove a$&$$.pdf")).toBeTruthy();
    });
});
