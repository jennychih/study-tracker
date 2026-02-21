interface Window {
  ipc: {
    invoke(channel: string, payload?: unknown): Promise<unknown>
  }
}
