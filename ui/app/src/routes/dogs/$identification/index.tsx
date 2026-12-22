import AtomButton, {
  BUTTON_TYPES,
} from "@lib/components/atoms/button/AtomButton";
import AtomDialog from "@lib/components/atoms/dialog/AtomDialog";
import AtomSkeleton from "@lib/components/atoms/skeleton/AtomSkeleton";
import { AtomSegmentedControl } from "@lib/components/atoms/segmented-control/AtomSegmentedControl";
import { createFileRoute } from "@tanstack/solid-router";
import {
  createEffect,
  createMemo,
  createSignal,
  For,
  Show,
  Suspense,
  type JSX,
} from "solid-js";
import CountryFlag from "@/components/common/country-flag/CountryFlag";
import Page from "@/components/common/page/Page";
import PageSeo from "@/components/common/page-seo/PageSeo";
import OwnDogForm from "@/components/global/app-shell/layout/navigation/OwnDogForm";
import SexIcon from "@/components/common/sex-icon/SexIcon";
import DogK9xIndex from "@/components/routes/dogs/dog-k9x-index/DogK9xIndex";
import DogK9xRanking from "@/components/routes/dogs/dog-k9x-ranking/DogK9xRanking";
import DogParticipations from "@/components/routes/dogs/dog-participations/DogParticipations";
import {
  prefetchPublicDogIndex,
  prefetchPublicDogParticipations,
  prefetchPublicK9xRanking,
  usePublicDog,
} from "@/services/fetch-dogs/fetchDogs";
import type { PublicDogDetail } from "@/services/fetch-dogs/fetchDogs.types";
import type { IdNameDTO } from "@/services/secured/judge-crud/judgeCrud.types";
import { useAuthUser } from "@/stores/auth/auth";
import { useI18n } from "@/stores/i18n/i18n";
import { formatDateTime } from "@/utils/date";
import { startGoogleInteractiveLogin } from "@/utils/google-auth/googleAuth";
import { useSearchParam } from "@/utils/search-params/useSearchParam";
import "./styles.css";

export const Route = createFileRoute("/dogs/$identification/")({
  component: PublicDogDetailRoute,
});

type Fact = { label: string; value: JSX.Element };

const DOG_DETAIL_TAB_PARAM = "tab";

const DOG_DETAIL_TABS = {
  BIO: "BIO",
  PARTICIPATIONS: "PARTICIPATIONS",
  K9X: "K9X",
} as const;

const TAB_VALUES: string[] = Object.values(DOG_DETAIL_TABS);

/** How many fact rows the real page shows, so the skeleton reserves the same grid. */
const FACT_COUNT = 6;

/**
 * The route component reads no query of its own: reading `.data` is what suspends, and a read owned by
 * the route is captured by the `<Outlet>` boundary, which blanks the whole page instead of showing this
 * skeleton. So the query is created *and* read inside the child below, under this local `<Suspense>`.
 *
 * The participations, the K9X index and its world ranking are only prefetched here — nothing reads them — so they load alongside the dog without
 * holding up its page, and the tab that shows them reads them under a boundary of its own.
 */
function PublicDogDetailRoute() {
  const params = Route.useParams();
  createEffect(() => {
    prefetchPublicDogParticipations(params().identification);
    prefetchPublicDogIndex(params().identification);
    prefetchPublicK9xRanking(params().identification);
  });

  return (
    <Suspense
      fallback={
        <Page>
          <PublicDogDetailSkeleton />
        </Page>
      }
    >
      <PublicDogDetailPage />
    </Suspense>
  );
}

/**
 * The sections are a segmented control rather than tabs so the switcher fits a phone as well as a laptop. The
 * selected one lives in the URL, so a shared link opens the same section.
 *
 * The K9X section puts the dog's place in the world ranking before its index over time: stacked, the ranking
 * comes first; side by side, when there is room for both, it sits on the left. `country` is the dog's, which
 * the ranking can be narrowed to — the skeleton has none yet and offers only the world ranking.
 */
function DogDetailTabs(props: { bio: JSX.Element; country?: IdNameDTO }) {
  const i18n = useI18n();
  const params = Route.useParams();
  const [tabParam, setTabParam] = useSearchParam(
    DOG_DETAIL_TAB_PARAM,
    DOG_DETAIL_TABS.BIO,
  );
  const selectedTab = () =>
    TAB_VALUES.includes(tabParam()) ? tabParam() : DOG_DETAIL_TABS.BIO;

  const controls = createMemo(() => [
    {
      value: DOG_DETAIL_TABS.BIO,
      text: i18n.t("DOGS.DETAIL.TAB_BIO"),
      content: () => props.bio,
    },
    {
      value: DOG_DETAIL_TABS.PARTICIPATIONS,
      text: i18n.t("DOGS.DETAIL.TAB_PARTICIPATIONS"),
      // Built as an element, not a thunk: the segmented control renders a thunk inside its Switch/Match, and
      // a query that suspends in there (even under its own <Suspense>) re-renders forever and freezes the tab.
      content: <DogParticipations identification={params().identification} />,
    },
    {
      value: DOG_DETAIL_TABS.K9X,
      text: i18n.t("DOGS.DETAIL.TAB_K9X"),
      // An element for the same reason as the participations.
      content: (
        <div class="dog-detail__k9x">
          <div class="dog-detail__k9x-ranking">
            <DogK9xRanking
              identification={params().identification}
              country={props.country}
            />
          </div>
          <div class="dog-detail__k9x-index">
            <DogK9xIndex identification={params().identification} />
          </div>
        </div>
      ),
    },
  ]);

  return (
    <AtomSegmentedControl
      title={i18n.t("DOGS.DETAIL.SECTIONS")}
      control={selectedTab()}
      onControlChange={setTabParam}
      controls={controls()}
    />
  );
}

/**
 * Offered only on a dog nobody owns. A signed-in reader asks for it through the same Google Form as «Take
 * ownership» in their own dog list; anyone else is first asked to log in, as the stage page does to enroll.
 */
function DogClaim(props: { identification: string }) {
  const i18n = useI18n();
  const user = useAuthUser();
  const [isOpen, setIsOpen] = createSignal(false);

  return (
    <div class="dog-detail__claim">
      <Show
        when={user()}
        fallback={
          <AtomButton
            type={BUTTON_TYPES.GHOST}
            onClick={startGoogleInteractiveLogin}
          >
            {i18n.t("DOGS.DETAIL.LOGIN_TO_CLAIM")}
          </AtomButton>
        }
      >
        <AtomButton onClick={() => setIsOpen(true)}>
          {i18n.t("DOGS.DETAIL.CLAIM")}
        </AtomButton>
        <AtomDialog
          title={i18n.t("DOGS.DETAIL.CLAIM")}
          content={
            <OwnDogForm
              dogIdentification={props.identification}
              onClose={() => setIsOpen(false)}
            />
          }
          open={isOpen()}
          onOpenChange={setIsOpen}
          trigger={<span aria-hidden />}
        />
      </Show>
    </div>
  );
}

function DogInfoCard(props: { children: JSX.Element }) {
  const i18n = useI18n();

  return (
    <section class="dog-detail__info">
      <h2 class="dog-detail__info-title">{i18n.t("DOGS.DETAIL.INFO")}</h2>
      <div class="dog-detail__info-content">{props.children}</div>
    </section>
  );
}

/**
 * Reuses the real page's boxes so swapping in the data shifts no layout. It carries no `Page` of its own,
 * so it serves both the route-level fallback and the in-page one, where the frame is already on screen.
 */
function PublicDogDetailSkeleton() {
  return (
    <div class="dog-detail">
      <div class="dog-detail__heading">
        <AtomSkeleton width="60%" height="var(--text-heading-sm)" />
      </div>
      <DogDetailTabs
        bio={
          <DogInfoCard>
            <dl class="dog-detail__facts">
              <For each={Array.from({ length: FACT_COUNT })}>
                {() => (
                  <div class="dog-detail__fact">
                    <dt class="text-caption-sm">
                      <AtomSkeleton width="50%" />
                    </dt>
                    <dd class="text-body-sm">
                      <AtomSkeleton width="80%" />
                    </dd>
                  </div>
                )}
              </For>
            </dl>
          </DogInfoCard>
        }
      />
    </div>
  );
}

function PublicDogDetailPage() {
  const i18n = useI18n();
  const params = Route.useParams();
  const dogQuery = usePublicDog(() => params().identification);
  const dog = () => dogQuery.data;

  /**
   * "No such dog" is only true once the request is done: a query that is still pending — or errored, which
   * does not suspend — would otherwise flash the not-found message over a dog that does exist.
   */
  const isResolved = () => !dogQuery.isPending && !dogQuery.isFetching;

  /** A field nobody filled in is shown as a dash, so every dog reads as the same shape. */
  const orDash = (value: string | null | undefined) =>
    value?.trim() ? value : "—";

  const facts = (detail: PublicDogDetail): Fact[] => [
    {
      label: i18n.t("DOGS.DETAIL.BREED"),
      value: orDash(detail.breed?.name),
    },
    {
      label: i18n.t("DOGS.DETAIL.COUNTRY"),
      value: (
        <span class="dog-detail__country">
          <CountryFlag
            country={detail.country?.id}
            alt={detail.country?.name}
          />
          <span>{orDash(detail.country?.name)}</span>
        </span>
      ),
    },
    { label: i18n.t("DOGS.DETAIL.HANDLER"), value: orDash(detail.handler) },
    { label: i18n.t("DOGS.DETAIL.TEAM"), value: orDash(detail.team) },
    { label: i18n.t("DOGS.DETAIL.ORIGIN"), value: orDash(detail.origin) },
    {
      label: i18n.t("DOGS.DETAIL.LAST_UPDATE"),
      value: detail.lastUpdate ? formatDateTime(detail.lastUpdate) : "—",
    },
  ];

  return (
    <Page>
      <Show when={dog() || isResolved()} fallback={<PublicDogDetailSkeleton />}>
        <Show
          when={dog()}
          fallback={
            <p class="dog-detail__empty">{i18n.t("DOGS.DETAIL.NOT_FOUND")}</p>
          }
        >
          {(detail) => (
            <div class="dog-detail">
              <PageSeo
                title={i18n.t("DOGS.DETAIL.META_TITLE", {
                  name: detail().name,
                })}
                description={i18n.t("DOGS.DETAIL.META_DESCRIPTION", {
                  name: detail().name,
                })}
              />
              <div class="dog-detail__heading">
                <span class="dog-detail__name">{detail().name}</span>
                <Show when={detail().sex}>
                  <SexIcon sex={detail().sex ?? undefined} />
                </Show>
                <Show when={detail().image}>
                  <img
                    class="dog-detail__image"
                    src={detail().image}
                    alt={detail().name}
                    loading="lazy"
                    decoding="async"
                  />
                </Show>
              </div>
              <Show when={!detail().owner?.trim()}>
                <DogClaim identification={detail().identification} />
              </Show>
              <DogDetailTabs
                country={detail().country}
                bio={
                  <DogInfoCard>
                    <dl class="dog-detail__facts">
                      <For each={facts(detail())}>
                        {(fact) => (
                          <div class="dog-detail__fact">
                            <dt class="text-caption-sm">{fact.label}</dt>
                            <dd class="text-body-sm">{fact.value}</dd>
                          </div>
                        )}
                      </For>
                    </dl>
                  </DogInfoCard>
                }
              />
            </div>
          )}
        </Show>
      </Show>
    </Page>
  );
}
