/// <reference types="vite/client" />
declare module "@backend" {
  export const backend: import("./api/backend.types").Backend;
  export const backendConfigured: boolean;
}
