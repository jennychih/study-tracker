import { contextBridge, ipcRenderer } from 'electron'

contextBridge.exposeInMainWorld('ipc', {
  invoke: (channel: string, payload?: unknown) => ipcRenderer.invoke(channel, payload),
})
