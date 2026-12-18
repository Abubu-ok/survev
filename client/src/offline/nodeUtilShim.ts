// Minimal browser stand-in for "node:util", used by the server logger and map code
// when they're bundled into the offline game worker.

export function styleText(_format: string | string[], text: string): string {
    return text;
}
