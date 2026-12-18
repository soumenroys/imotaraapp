// 🛡️ The HD length guard's stream cutter — see hdMaxBytes in voices.ts.

/** Pass a byte stream through, ending it once `max` bytes have gone (the length guard). */
export function limitStreamBytes(src: ReadableStream<Uint8Array>, max: number, onCut: () => void): ReadableStream<Uint8Array> {
    let sent = 0;
    const reader = src.getReader();
    return new ReadableStream<Uint8Array>({
        async pull(controller) {
            const { done, value } = await reader.read();
            if (done) { controller.close(); return; }
            if (sent + value.byteLength >= max) {
                controller.enqueue(value.subarray(0, Math.max(0, max - sent)));
                sent = max;
                onCut();
                controller.close();
                void reader.cancel().catch(() => {});
                return;
            }
            sent += value.byteLength;
            controller.enqueue(value);
        },
        cancel(reason) { return reader.cancel(reason); },
    });
}
