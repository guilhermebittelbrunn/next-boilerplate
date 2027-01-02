"use client";

import { Button } from "@repo/design-system/components/ui/button";
import { Progress } from "@repo/design-system/components/ui/progress";
import { cn } from "@repo/design-system/lib/utils";
import { CircleAlert, Download, FileText, Image as ImageIcon, X } from "lucide-react";
import {
  type ChangeEvent,
  type DragEvent,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";

const FULL_PERCENT = 100;

export type AttachmentItem = {
  id: string;
  name: string;
  contentType: string;
  size: number;
};

/** `{name}` and `{count}` are filled here; every other value arrives already formatted. */
export type AttachmentsInputTexts = {
  choose: string;
  drop: string;
  dropActive: string;
  hint: string;
  queued: string;
  uploading: string;
  checking: string;
  retry: string;
  retryFile: string;
  download: string;
  remove: string;
  cancel: string;
  progress: string;
  attached: string;
  limitReached: string;
  errors: {
    tooLarge: string;
    typeNotAllowed: string;
    empty: string;
    overflow: string;
    overflowOne: string;
    failed: string;
  };
};

export type AttachmentsInputProps = {
  id?: string;
  "aria-describedby"?: string;
  label?: string;
  error?: string;
  disabled?: boolean;
  /** Only files the server has already accepted. This is the form value. */
  value?: AttachmentItem[];
  onChange?: (value: AttachmentItem[]) => void;
  onBlur?: () => void;
  /** MIME type to the extensions it goes by. */
  accept: Record<string, readonly string[]>;
  maxSizeBytes: number;
  maxFiles: number;
  /** Injected by the app: the design system does not know the SDK. */
  upload: (
    file: File,
    options: {
      contentType: string;
      signal: AbortSignal;
      onProgress: (percent: number) => void;
    }
  ) => Promise<AttachmentItem>;
  onUploadingChange?: (uploading: boolean) => void;
  /** Ids the server can already hand back; only these get a download button. */
  downloadableIds?: readonly string[];
  onDownload?: (item: AttachmentItem) => void;
  formatSize: (bytes: number) => string;
  texts: AttachmentsInputTexts;
  className?: string;
};

type PendingFile = {
  key: string;
  file: File;
  contentType: string;
  status: "queued" | "uploading" | "error";
  percent: number;
  message?: string;
  /** A file refused here would be refused again, so it offers no retry. */
  refused: boolean;
};

// A function, because `$&` in a file name would be read as a replacement pattern.
const named = (template: string, name: string) =>
  template.replace("{name}", () => name);

const carriesFiles = (transfer: DataTransfer | null) =>
  Boolean(transfer?.types?.includes("Files"));

function resolveType(file: File, accept: AttachmentsInputProps["accept"]) {
  if (file.type) {
    return file.type;
  }
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  return (
    Object.keys(accept).find((type) => accept[type]?.includes(extension)) ?? ""
  );
}

export function AttachmentsInput({
  id,
  "aria-describedby": ariaDescribedBy,
  label,
  error,
  disabled = false,
  value = [],
  onChange,
  onBlur,
  accept,
  maxSizeBytes,
  maxFiles,
  upload,
  onUploadingChange,
  downloadableIds = [],
  onDownload,
  formatSize,
  texts,
  className,
}: AttachmentsInputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const labelId = `${inputId}-label`;
  const hintId = `${inputId}-hint`;

  const [pending, setPending] = useState<PendingFile[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [isDragging, setIsDragging] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const chooseRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const controllers = useRef(new Map<string, AbortController>());
  /** Keeps a row's key when it moves from pending to done, so focus stays on it. */
  const rowKeys = useRef(new Map<string, string>());
  const nextKey = useRef(0);
  const focusRow = useRef<number | null>(null);

  // Uploads settle long after the render that started them, so they read the latest.
  const latest = useRef({ value, onChange, onBlur, onUploadingChange });
  latest.current = { value, onChange, onBlur, onUploadingChange };

  const commit = (next: AttachmentItem[]) => {
    latest.current.value = next;
    latest.current.onChange?.(next);
  };

  const patch = (key: string, changes: Partial<PendingFile>) =>
    setPending((current) =>
      current.map((item) =>
        item.key === key ? { ...item, ...changes } : item
      )
    );

  const drop = (key: string) =>
    setPending((current) => current.filter((item) => item.key !== key));

  async function send(item: PendingFile) {
    const controller = new AbortController();
    controllers.current.set(item.key, controller);
    patch(item.key, { status: "uploading", percent: 0, message: undefined });

    try {
      const uploaded = await upload(item.file, {
        contentType: item.contentType,
        signal: controller.signal,
        onProgress: (percent) => patch(item.key, { percent }),
      });
      if (controller.signal.aborted) {
        return;
      }
      rowKeys.current.set(uploaded.id, item.key);
      drop(item.key);
      commit([...latest.current.value, uploaded]);
      setAnnouncement(named(texts.attached, uploaded.name));
    } catch (uploadError) {
      if (controller.signal.aborted) {
        return;
      }
      const message =
        uploadError instanceof Error && uploadError.message
          ? uploadError.message
          : texts.errors.failed;
      patch(item.key, { status: "error", message });
      setAnnouncement(`${item.file.name}: ${message}`);
    } finally {
      controllers.current.delete(item.key);
      latest.current.onBlur?.();
    }
  }

  const activeKey = pending.find((item) => item.status === "uploading")?.key;
  const queued = pending.find((item) => item.status === "queued");

  // One at a time: parallel uploads split the bandwidth and multiply server memory.
  // biome-ignore lint/correctness/useExhaustiveDependencies: keyed on what starts an upload.
  useEffect(() => {
    if (!activeKey && queued && !controllers.current.has(queued.key)) {
      send(queued);
    }
  }, [activeKey, queued?.key]);

  const isBusy = pending.some((item) => item.status !== "error");

  useEffect(() => {
    latest.current.onUploadingChange?.(isBusy);
  }, [isBusy]);

  useEffect(() => {
    const running = controllers.current;
    // A file dropped beside the target would otherwise make the browser leave the page.
    const refuseDrag = (event: globalThis.DragEvent) => {
      if (event.defaultPrevented || !carriesFiles(event.dataTransfer)) {
        return;
      }
      event.preventDefault();
      if (event.dataTransfer) {
        event.dataTransfer.dropEffect = "none";
      }
    };
    window.addEventListener("dragover", refuseDrag);
    window.addEventListener("drop", refuseDrag);

    return () => {
      window.removeEventListener("dragover", refuseDrag);
      window.removeEventListener("drop", refuseDrag);
      for (const controller of running.values()) {
        controller.abort();
      }
      latest.current.onUploadingChange?.(false);
    };
  }, []);

  const rowCount = value.length + pending.length;

  // biome-ignore lint/correctness/useExhaustiveDependencies: runs once the removed row is gone.
  useEffect(() => {
    if (focusRow.current === null) {
      return;
    }
    const buttons = listRef.current?.querySelectorAll<HTMLButtonElement>(
      "[data-attachment-remove]"
    );
    (buttons?.[focusRow.current] ?? chooseRef.current)?.focus();
    focusRow.current = null;
  }, [rowCount]);

  const occupied = value.length + pending.filter((item) => !item.refused).length;
  const isFull = occupied >= maxFiles;
  const blocked = disabled || isFull;

  const refusalOf = (file: File, contentType: string) => {
    if (!accept[contentType]) {
      return texts.errors.typeNotAllowed;
    }
    if (file.size === 0) {
      return texts.errors.empty;
    }
    return file.size > maxSizeBytes ? texts.errors.tooLarge : undefined;
  };

  function addFiles(files: File[]) {
    if (blocked || files.length === 0) {
      return;
    }
    let free = maxFiles - occupied;
    let left = 0;
    const added: PendingFile[] = [];

    for (const file of files) {
      const contentType = resolveType(file, accept);
      const message = refusalOf(file, contentType);
      if (!message && free <= 0) {
        left += 1;
        continue;
      }
      if (!message) {
        free -= 1;
      }
      nextKey.current += 1;
      added.push({
        key: `file-${nextKey.current}`,
        file,
        contentType,
        status: message ? "error" : "queued",
        percent: 0,
        message,
        refused: Boolean(message),
      });
    }

    const overflow =
      left === 0
        ? null
        : left === 1
          ? texts.errors.overflowOne
          : texts.errors.overflow.replace("{count}", String(left));
    setNotice(overflow);
    setPending((current) => [...current, ...added]);
    setAnnouncement(
      [
        added.some((item) => !item.refused) ? texts.uploading : null,
        ...added
          .filter((item) => item.refused)
          .map((item) => `${item.file.name}: ${item.message}`),
        overflow,
      ]
        .filter(Boolean)
        .join(". ")
    );
    latest.current.onBlur?.();
  }

  const handleInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    // Clearing lets the same file be picked again, which would otherwise report nothing.
    event.target.value = "";
    addFiles(files);
  };

  const handleDragOver = (event: DragEvent) => {
    if (blocked || !carriesFiles(event.dataTransfer)) {
      return;
    }
    event.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (event: DragEvent) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setIsDragging(false);
    }
  };

  const handleDrop = (event: DragEvent) => {
    event.preventDefault();
    setIsDragging(false);
    addFiles(Array.from(event.dataTransfer.files));
  };

  const removeRow = (index: number, key: string, doneId?: string) => {
    focusRow.current = index;
    setNotice(null);
    if (doneId) {
      commit(latest.current.value.filter((item) => item.id !== doneId));
      latest.current.onBlur?.();
      return;
    }
    controllers.current.get(key)?.abort();
    drop(key);
  };

  const rows = [
    ...value.map((item) => ({
      key: rowKeys.current.get(item.id) ?? item.id,
      name: item.name,
      size: item.size,
      contentType: item.contentType,
      done: item,
      waiting: undefined as PendingFile | undefined,
    })),
    ...pending.map((item) => ({
      key: item.key,
      name: item.file.name,
      size: item.file.size,
      contentType: item.contentType,
      done: undefined as AttachmentItem | undefined,
      waiting: item as PendingFile | undefined,
    })),
  ];

  return (
    <div
      aria-labelledby={label ? labelId : undefined}
      className={cn("grid gap-2", className)}
      data-slot="attachments-input"
      role="group"
    >
      {label ? (
        <span
          className={cn(
            "font-medium text-sm",
            error ? "text-destructive" : "text-foreground"
          )}
          id={labelId}
        >
          {label}
        </span>
      ) : null}

      <input
        accept={Object.entries(accept)
          .flatMap(([type, extensions]) => [
            type,
            ...extensions.map((extension) => `.${extension}`),
          ])
          .join(",")}
        className="hidden"
        data-testid="attachments-picker"
        disabled={blocked}
        multiple
        onChange={handleInputChange}
        ref={inputRef}
        type="file"
      />

      <div
        className={cn(
          "flex flex-col items-center gap-2 rounded-md border border-input border-dashed px-4 py-5 text-center transition-colors",
          isDragging && "border-primary bg-accent",
          error && "border-destructive"
        )}
        data-dragging={isDragging || undefined}
        data-slot="attachments-dropzone"
        onDragEnter={handleDragOver}
        onDragLeave={handleDragLeave}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
      >
        <div className="flex flex-wrap items-center justify-center gap-2">
          <Button
            aria-describedby={[hintId, ariaDescribedBy]
              .filter(Boolean)
              .join(" ")}
            className="pointer-coarse:h-11"
            disabled={blocked}
            id={inputId}
            onClick={() => inputRef.current?.click()}
            ref={chooseRef}
            type="button"
            variant="outline"
          >
            {texts.choose}
          </Button>
          <span className="pointer-coarse:hidden text-muted-foreground text-sm">
            {isDragging ? texts.dropActive : texts.drop}
          </span>
        </div>
        <p className="text-muted-foreground text-xs" id={hintId}>
          {isFull ? texts.limitReached : texts.hint}
        </p>
      </div>

      {notice ? <p className="text-destructive text-sm">{notice}</p> : null}

      {rows.length > 0 ? (
        <ul className="divide-y" ref={listRef}>
          {rows.map((row, index) => {
            const { waiting, done } = row;
            const failed = waiting?.status === "error";
            const sending = waiting?.status === "uploading";
            const Icon = failed
              ? CircleAlert
              : row.contentType.startsWith("image/")
                ? ImageIcon
                : FileText;
            let status: string | null = null;
            if (waiting?.status === "queued") {
              status = texts.queued;
            } else if (sending) {
              status =
                waiting.percent >= FULL_PERCENT
                  ? texts.checking
                  : `${texts.uploading} ${waiting.percent}%`;
            }

            return (
              <li className="flex items-center gap-3 py-2" key={row.key}>
                <Icon
                  aria-hidden="true"
                  className={cn(
                    "size-4 shrink-0 text-muted-foreground",
                    failed && "text-destructive"
                  )}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:gap-3">
                    <span className="truncate text-sm sm:flex-1" title={row.name} dir="auto">
                      {row.name}
                    </span>
                    <span className="shrink-0 text-muted-foreground text-xs tabular-nums">
                      {formatSize(row.size)}
                      {status ? <span className="ml-3">{status}</span> : null}
                    </span>
                  </div>
                  {sending ? (
                    <Progress
                      aria-label={named(texts.progress, row.name)}
                      className="mt-1.5 h-1"
                      value={waiting.percent}
                    />
                  ) : null}
                  {failed ? (
                    <p className="break-words text-destructive text-xs">
                      {waiting.message}
                    </p>
                  ) : null}
                </div>
                {failed && !waiting.refused ? (
                  <Button
                    aria-label={named(texts.retryFile, row.name)}
                    className="pointer-coarse:h-11"
                    disabled={disabled}
                    onClick={(event) => {
                      // This button leaves with the error, so focus moves first.
                      event.currentTarget.parentElement
                        ?.querySelector<HTMLButtonElement>(
                          "[data-attachment-remove]"
                        )
                        ?.focus();
                      patch(waiting.key, { status: "queued" });
                    }}
                    size="xs"
                    type="button"
                    variant="outline"
                  >
                    {texts.retry}
                  </Button>
                ) : null}
                {done && onDownload && downloadableIds.includes(done.id) ? (
                  <Button
                    aria-label={named(texts.download, row.name)}
                    className="pointer-coarse:size-11"
                    onClick={() => onDownload(done)}
                    size="icon-sm"
                    type="button"
                    variant="ghost"
                  >
                    <Download aria-hidden="true" />
                  </Button>
                ) : null}
                <Button
                  aria-label={named(
                    done || failed ? texts.remove : texts.cancel,
                    row.name
                  )}
                  className="pointer-coarse:size-11"
                  data-attachment-remove
                  disabled={disabled}
                  onClick={() => removeRow(index, row.key, done?.id)}
                  size="icon-sm"
                  type="button"
                  variant="ghost"
                >
                  <X aria-hidden="true" />
                </Button>
              </li>
            );
          })}
        </ul>
      ) : null}

      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </div>
  );
}
