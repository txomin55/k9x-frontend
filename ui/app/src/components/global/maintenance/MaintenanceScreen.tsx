import { Show } from "solid-js";
import PageSeo from "@/components/common/page-seo/PageSeo";
import { useMaintenance } from "@/stores/maintenance/maintenance";
import { useI18n } from "@/stores/i18n/i18n";
import { formatDateTime } from "@/utils/date";
import { startGoogleInteractiveLogin } from "@/utils/google-auth/googleAuth";
import AtomButton, {
  BUTTON_SIZES,
  BUTTON_TYPES,
} from "@lib/components/atoms/button/AtomButton";
import { AtomLogo } from "@lib/components/atoms/logo/AtomLogo";
import "./styles.css";

/**
 * Shown instead of the whole app to everyone but the support account while maintenance is on. It does
 * not poll by itself: `setupMaintenanceWatch` rechecks the status and the shell swaps back to the app.
 * The login stays reachable so the support account can sign in from here.
 */
export default function MaintenanceScreen() {
  const i18n = useI18n();
  const maintenance = useMaintenance();

  return (
    <main class="maintenance-screen">
      <PageSeo title={i18n.t("MAINTENANCE.SCREEN.META_TITLE")} />
      <section class="maintenance-screen__card" aria-live="polite">
        <AtomLogo
          line1Text={i18n.t("HOME.LOGO.LINE1")}
          line2Text={i18n.t("HOME.LOGO.LINE2")}
        />
        <h1 class="maintenance-screen__title text-heading-lg">
          {i18n.t("MAINTENANCE.SCREEN.TITLE")}
        </h1>
        <p class="maintenance-screen__lead">
          {i18n.t("MAINTENANCE.SCREEN.LEAD")}
        </p>
        <Show when={maintenance.since()}>
          {(since) => (
            <span class="maintenance-screen__since text-caption-md">
              {i18n.t("MAINTENANCE.SCREEN.SINCE", {
                date: formatDateTime(since()),
              })}
            </span>
          )}
        </Show>
        <div class="maintenance-screen__login">
          <span class="text-caption-md">
            {i18n.t("MAINTENANCE.SCREEN.SUPPORT_HINT")}
          </span>
          <AtomButton
            size={BUTTON_SIZES.MD}
            type={BUTTON_TYPES.ACCENT}
            onClick={startGoogleInteractiveLogin}
          >
            {i18n.t("GLOBAL.APP_LAYOUT.LOGIN")}
          </AtomButton>
        </div>
      </section>
    </main>
  );
}
