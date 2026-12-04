import { API_URL, ApiError, UNREACHABLE, safeJson } from "@/api/request";

/** Upload uses XMLHttpRequest rather than fetch because fetch can't report
 *  upload progress yet. Resolves once the server has parsed and stored it. */
export function uploadFiles(
    token: string,
    files: File[],
    onProgress: (fraction: number) => void
): Promise<void> {
    return new Promise((resolve, reject) => {
        const form = new FormData();
        for (const f of files) form.append("files", f); // constants.FileFormHeader

        const xhr = new XMLHttpRequest();
        xhr.open("POST", API_URL + "/api/upload");
        xhr.setRequestHeader("Authorization", `Bearer ${token}`);
        xhr.upload.onprogress = (e) => {
            if (e.lengthComputable) onProgress(e.loaded / e.total);
        };
        xhr.onload = () => {
            if (xhr.status >= 200 && xhr.status < 300) return resolve();
            const data = safeJson(xhr.responseText) as {
                error?: string;
            } | null;
            reject(new ApiError(xhr.status, data?.error ?? "Upload failed"));
        };
        xhr.onerror = () => reject(new ApiError(0, UNREACHABLE));
        xhr.send(form);
    });
}
