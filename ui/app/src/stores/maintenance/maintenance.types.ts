/** What `GET /maintenance` and `PUT /secured/admin/maintenance` answer. */
export type MaintenanceStatusDTO = {
  on: boolean;
  /** Epoch milliseconds when maintenance was switched on; `null` while it is off. */
  since: number | null;
};

export type MaintenanceState = MaintenanceStatusDTO;

/**
 * What the shell renders while maintenance is on:
 * - `app`: the normal app (maintenance is off, or the login flow is running).
 * - `pending`: maintenance is on but the session is still being resolved, so it is not known yet
 *   whether this is the support account; nothing is rendered to avoid flashing the wrong screen.
 * - `support`: the support account; the app plus the maintenance banner.
 * - `blocked`: everyone else; the full-page maintenance screen.
 */
export type MaintenanceView = "app" | "pending" | "support" | "blocked";
