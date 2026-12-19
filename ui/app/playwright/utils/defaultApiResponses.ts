import type { Page } from "@playwright/test";
import { defaultClassification } from "@test/api-mocks/classification";
import { defaultCompetitions } from "@test/api-mocks/competitions";
import { setupCountries } from "@test/api-mocks/countries";
import { resolveDogByIdentificationPayload } from "@test/api-mocks/dogByIdentification";
import { defaultDogs, toDogsPage } from "@test/api-mocks/dogs";
import { defaultExtractionLog } from "@test/api-mocks/extractions";
import { defaultJudges } from "@test/api-mocks/judges";
import { mockAccessToken } from "@test/api-mocks/login";
import { logoutPayload } from "@test/api-mocks/logout";
import { defaultStageDetail } from "@test/api-mocks/stageDetail";
import { defaultStages } from "@test/api-mocks/stages";
import { mockUser } from "@test/api-mocks/user";
import {
  setupNoEventRankings,
  setupNoRanking,
  setupNoRankingResults,
  setupRankingCriteria,
} from "@test/api-mocks/rankings";
import {
  byCountry,
  setRouteResponses,
} from "@test/utils/playwrightMockingUtils";

export default async function defaultApiResponses(page: Page) {
  await Promise.all([
    // Every country filter lists them, logged in or not, from an endpoint that needs no token.
    setupCountries(page),
    // Operator endpoint outside the OAS (Prism does not serve it): pinned off so every suite sees the app.
    setRouteResponses(page, {
      method: "GET",
      payload: { on: false, since: null },
      pathname: "/maintenance",
    }),
    setRouteResponses(page, {
      method: "POST",
      payload: mockAccessToken,
      pathname: "/login",
    }),
    setRouteResponses(page, {
      method: "GET",
      payload: mockUser,
      pathname: "/secured/user",
    }),
    setRouteResponses(page, {
      method: "GET",
      payload: (_match, request) =>
        toDogsPage(
          defaultDogs as unknown as Record<string, unknown>[],
          request.url(),
        ),
      pathname: "/secured/dogs",
    }),
    setRouteResponses(page, {
      method: "GET",
      payload: (_match, request) =>
        byCountry(defaultCompetitions, request.url()),
      pathname: "/secured/competitions",
    }),
    setRouteResponses(page, {
      method: "GET",
      payload: [],
      pathname: "/secured/collections",
    }),
    setRouteResponses(page, {
      method: "GET",
      payload: (_match, request) => byCountry(defaultJudges, request.url()),
      pathname: "/secured/judges",
    }),
    setRouteResponses(page, {
      method: "GET",
      payload: resolveDogByIdentificationPayload,
      pathname: "/secured/dogs/*",
    }),
    setRouteResponses(page, {
      method: "GET",
      payload: [],
      pathname: "/secured/notifications",
    }),
    setRouteResponses(page, {
      method: "PATCH",
      payload: "",
      pathname: "/secured/subscriptions",
      status: 204,
    }),
    setRouteResponses(page, {
      method: "POST",
      payload: {},
      pathname: "/secured/set-notification-setup",
    }),
    setRouteResponses(page, {
      method: "PUT",
      payload: {},
      pathname: "/secured/notification-enabled",
    }),
    setRouteResponses(page, {
      method: "POST",
      payload: logoutPayload,
      pathname: "/secured/logout",
    }),
    setRouteResponses(page, {
      method: "GET",
      payload: defaultStages,
      pathname: "/stages",
    }),
    setRouteResponses(page, {
      method: "GET",
      payload: defaultStageDetail,
      pathname: "/stages/*",
    }),
    setRouteResponses(page, {
      method: "GET",
      payload: defaultExtractionLog,
      pathname: "/extractions",
    }),
    setRouteResponses(page, {
      method: "GET",
      payload: defaultClassification,
      pathname: "/events/*/classification",
    }),
    setRouteResponses(page, {
      method: "PUT",
      payload: "",
      pathname: "/secured/events/*/enroll",
      status: 204,
    }),
  ]);

  // Registered after the others because Playwright matches routes newest first: the "/secured/rankings/*"
  // glob has to go in before the criteria paths, or it would swallow them.
  await setupNoEventRankings(page);
  await setupNoRanking(page);
  await setupNoRankingResults(page);
  await setupRankingCriteria(page);
}
