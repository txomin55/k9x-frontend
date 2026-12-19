import { createSignal, Show } from "solid-js";
import { setMaintenance } from "@/services/maintenance/maintenance";
import { useI18n } from "@/stores/i18n/i18n";
import AtomButton, {
  BUTTON_TYPES,
} from "@lib/components/atoms/button/AtomButton";
import "./styles.css";

/**
 * The support account's reminder that everyone else is looking at the maintenance screen, with the
 * switch to end it. The shell mounts it only for the support account while maintenance is on; once the
 * restore succeeds the store goes off and the shell unmounts it.
 */
export default function MaintenanceBanner() {
  const i18n = useI18n();
  const [restoring, setRestoring] = createSignal(false);
  const [error, setError] = createSignal<string>();

  const restore = async () => {
    setRestoring(true);
    setError(undefined);

    try {
      await setMaintenance(false);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setRestoring(false);
    }
  };

  return (
    <div class="maintenance-banner" role="status">
      <span class="maintenance-banner__message text-caption-lg">
        {i18n.t("MAINTENANCE.BANNER.MESSAGE")}
      </span>
      <div class="maintenance-banner__actions">
        <AtomButton
          type={BUTTON_TYPES.WARNING}
          disabled={restoring()}
          onClick={() => void restore()}
        >
          {restoring()
            ? i18n.t("MAINTENANCE.BANNER.RESTORING")
            : i18n.t("MAINTENANCE.BANNER.RESTORE")}
        </AtomButton>
        <Show when={error()}>
          {(message) => (
            <span
              class="maintenance-banner__error text-caption-md"
              role="alert"
            >
              {i18n.t("MAINTENANCE.BANNER.RESTORE_ERROR", {
                message: message(),
              })}
            </span>
          )}
        </Show>
      </div>
    </div>
  );
}
