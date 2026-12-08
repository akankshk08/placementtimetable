// The app imports the backend from here. "@backend" resolves to the Supabase
// implementation in every normal build (see vite.config.ts).
export { backend, backendConfigured } from "@backend";
export { UserFacingError } from "./backend.types";
export type { Query, Filter, AuthUser } from "./backend.types";
