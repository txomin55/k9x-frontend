import { createMemo, getOwner } from "solid-js";
import { rawRequest } from "@/utils/http/client";
import type { BlobResponse } from "@/utils/http/client.types";
import { downloadBlob } from "@/utils/download/downloadBlob";
import { defineQuery } from "@/utils/http/query-factory";
import type { TanstackCreateQuery } from "@/utils/http/query-factory.types";
import {
  applyApiEventRemoval,
  applyApiEventUpsert,
  commitApiEventMutation,
  commitApiEventMutationSuccess,
  createApiEventRollbackPayload,
} from "@/services/secured/event-crud/eventCrudOfflineUtils";
import {
  type CompetitionResponseDTO,
  getCachedCompetitions,
} from "@/services/secured/competition-crud/competitionCrud";
import { getVisibleCompetitions } from "@/services/secured/competition-crud/competitionCrudOfflineUtils";
import {
  applyCollectionUpsert,
  getVisibleCollectionById,
} from "@/services/secured/collection-crud/collectionCrudOfflineUtils";
import type { CollectionResponseDTO } from "@/services/secured/collection-crud/collectionCrud.types";
import { translate } from "@/stores/i18n/i18n";
import { COMPETITOR_STATUS, EVENT_STATUS } from "@/utils/event";
import { defaultEnrollmentDeadline, oneWeekFromNow } from "@/utils/date";
import { generateEntityId } from "@/utils/id/generateEntityId";
import {
  EMPTY_FEDERATION_CONFIGURATION,
  getConfigurationsFromCache,
} from "@/services/secured/configurations/configurations";
import type {
  CreateEventRequestDTO,
  Discipline,
  EventCompetitorDetail,
  EventCompetitorRequestDTO,
  EventConfigurationDetailResponseDTO,
  EventDetailRawResponseDTO,
  EventDetailResponseDTO,
  EventExerciseDetailResponseDTO,
  EventExerciseRequestDTO,
  EventJudgeDetailRequestDTO,
  EventJudgeDetailResponseDTO,
  UpdateEventNotCompetingRequestDTO,
  UpdateEventRequestDTO,
} from "@/services/secured/event-crud/eventCrud.types";
import {
  normalizeEventDetailResponse,
  SCORE_CALCULATION,
} from "@/services/secured/event-crud/eventCrud.types";
import type { IdNameDTO } from "@/services/secured/judge-crud/judgeCrud.types";
import { getCachedAwards } from "@/services/secured/award-crud/awardCrud";
import { queryClient } from "@/utils/http/query-client";

const fetchEventById = (id: string) =>
  rawRequest<EventDetailRawResponseDTO>({
    path: `/secured/events/${id}`,
  }).then(normalizeEventDetailResponse);

const eventByIdQuery = defineQuery({
  fetcher: fetchEventById,
  queryKey: (id: string) => ["event", id] as const,
});

export const getEventByIdQueryKey = (id: string) =>
  eventByIdQuery.options(id).queryKey;

export const getCachedEventById = (id: string) =>
  queryClient.getQueryData<EventDetailResponseDTO>(getEventByIdQueryKey(id));

export const prefetchEventById = (id: string) => {
  const { queryFn, queryKey } = eventByIdQuery.options(id);

  return queryClient.fetchQuery({ queryFn, queryKey, staleTime: 0 });
};

export const useEventById = (id: string, options?: TanstackCreateQuery) =>
  eventByIdQuery.useQuery([id], {
    staleTime: options?.staleTime,
    gcTime: options?.gcTime,
    refetchOnMount: options?.refetchOnMount,
    enabled: !!id && id !== "new",
  });

const EXPORT_FALLBACK_FILE_NAME = "event.xlsx";

/**
 * Downloads the event workbook. The request must go through `rawRequest` rather than a plain link so it
 * carries the bearer token, hence the blob round-trip instead of navigating to the URL.
 */
export const exportEventById = async (
  id: string,
  includeClassification = false,
) => {
  const query = includeClassification ? "?include_classification=true" : "";
  const { blob, fileName } = await rawRequest<BlobResponse>({
    path: `/secured/events/${id}/export${query}`,
    responseType: "blob",
  });

  downloadBlob(blob, fileName ?? EXPORT_FALLBACK_FILE_NAME);
};

const EVENT_PROOF_FALLBACK_FILE_NAME = "event-proof.pdf";

/**
 * Downloads the printable working-booklet proofs of an event: one strip per competitor, in a single PDF. Same
 * blob round-trip as the workbook export, because the request needs the bearer token.
 */
export const downloadEventProof = async (eventId: string) => {
  const { blob, fileName } = await rawRequest<BlobResponse>({
    path: `/secured/events/${eventId}/event-proof`,
    responseType: "blob",
  });

  downloadBlob(blob, fileName ?? EVENT_PROOF_FALLBACK_FILE_NAME);
};

const createId = () => generateEntityId("event");

const toApiExercise = (
  exercise: EventExerciseRequestDTO,
  judgesCatalog: Map<string, IdNameDTO>,
  previousExercise?: EventExerciseDetailResponseDTO,
): EventExerciseDetailResponseDTO => ({
  id: exercise.id ?? previousExercise?.id,
  position: exercise.position ?? previousExercise?.position ?? 0,
  name: previousExercise?.name ?? "",
  tags: exercise.tags ?? previousExercise?.tags ?? [],
  judges:
    exercise.judgesIds?.map(
      (judgeId) =>
        judgesCatalog.get(judgeId) ??
        previousExercise?.judges.find((judge) => judge.id === judgeId) ?? {
          id: judgeId,
          name: "",
        },
    ) ??
    previousExercise?.judges ??
    [],
});

const toApiEventConfiguration = (
  configuration?: EventConfigurationDetailResponseDTO,
  previousConfiguration?: EventConfigurationDetailResponseDTO,
): EventConfigurationDetailResponseDTO => ({
  federation:
    configuration?.federation ??
    previousConfiguration?.federation ??
    EMPTY_FEDERATION_CONFIGURATION,
  id: configuration?.id ?? previousConfiguration?.id ?? "",
  name: configuration?.name ?? previousConfiguration?.name ?? "",
});

const toApiDiscipline = (
  disciplineId?: string,
  previousDiscipline?: Discipline,
): Discipline => ({
  id: disciplineId ?? previousDiscipline?.id ?? "",
  name:
    previousDiscipline && previousDiscipline.id === disciplineId
      ? previousDiscipline.name
      : "",
});

const toApiAwards = (
  awardIds: string[] | undefined,
  disciplineId: string | undefined,
  previousAwards?: IdNameDTO[],
): IdNameDTO[] => {
  if (!awardIds) return previousAwards ?? [];

  const catalogById = new Map(
    (disciplineId ? getCachedAwards(disciplineId) : undefined)?.map((award) => [
      award.id,
      award,
    ]) ?? [],
  );
  const previousById = new Map(
    (previousAwards ?? []).map((award) => [award.id, award]),
  );

  return awardIds.map(
    (id) => catalogById.get(id) ?? previousById.get(id) ?? { id, name: "" },
  );
};

const findConfigurationDetail = (
  discipline: string | undefined,
  configurationId: string | undefined,
): EventConfigurationDetailResponseDTO | undefined => {
  if (!discipline || !configurationId) {
    return undefined;
  }

  const configurations = getConfigurationsFromCache(discipline);

  for (const federation of configurations?.obdx?.federations ?? []) {
    const configuration = federation.configurations.find(
      (entry) => entry.id === configurationId,
    );

    if (configuration) {
      return {
        federation: federation.info,
        id: configuration.id,
        name: configuration.name,
      };
    }
  }

  return undefined;
};

const toApiJudge = (
  judge: EventJudgeDetailRequestDTO,
  previousJudge?: EventJudgeDetailResponseDTO,
): EventJudgeDetailResponseDTO => ({
  collectorEmail: judge.collectorEmail ?? previousJudge?.collectorEmail ?? "",
  id: judge.id ?? previousJudge?.id ?? "",
  mainJudge: judge.mainJudge ?? previousJudge?.mainJudge ?? false,
  name: previousJudge?.name ?? "",
});

const toApiCompetitor = (
  competitor: EventCompetitorRequestDTO,
  previousCompetitor?: EventCompetitorDetail,
): EventCompetitorDetail => {
  return {
    dogIdentification:
      competitor.dogIdentification ??
      previousCompetitor?.dogIdentification ??
      "",
    origin: previousCompetitor?.origin ?? "",
    name: previousCompetitor?.name ?? "",
    owner: previousCompetitor?.owner ?? "",
    handler: previousCompetitor?.handler ?? "",
    team: previousCompetitor?.team ?? "",
    country: previousCompetitor?.country ?? "",
    breed: previousCompetitor?.breed ?? "",
    position: competitor.position ?? previousCompetitor?.position ?? 0,
    competitorNumber:
      competitor.competitorNumber ?? previousCompetitor?.competitorNumber ?? 0,
    accepted: competitor.accepted ?? previousCompetitor?.accepted ?? false,
    status: competitor.accepted
      ? COMPETITOR_STATUS.ENROLLED
      : (previousCompetitor?.status ?? ""),
    notCompeting: previousCompetitor?.notCompeting ?? false,
    bih: competitor.bih ?? previousCompetitor?.bih ?? false,
    primer: competitor.primer ?? previousCompetitor?.primer ?? "",
    reserve: competitor.reserve ?? previousCompetitor?.reserve ?? false,
  };
};

const mergeApiEventWithPayload = (
  payload: CreateEventRequestDTO | UpdateEventRequestDTO,
  previousEvent?: EventDetailResponseDTO,
  context?: {
    eventId?: string;
    stageId?: string;
    stageDateFrom?: number;
  },
): EventDetailResponseDTO => {
  const isCreatePayload = "id" in payload && "stageId" in payload;
  const updatePayload = "configurationId" in payload ? payload : null;
  const createPayload = isCreatePayload ? payload : null;
  const nextEventId =
    (isCreatePayload ? payload.id : context?.eventId) ??
    previousEvent?.id ??
    createId();
  const nextStageId =
    (isCreatePayload ? payload.stageId : context?.stageId) ??
    previousEvent?.stage?.id ??
    "";
  const previousCompetitorsById = new Map(
    (previousEvent?.competitors ?? []).map((competitor) => [
      competitor.dogIdentification,
      competitor,
    ]),
  );
  const previousExercisesById = new Map(
    (previousEvent?.exercises ?? []).map((exercise) => [exercise.id, exercise]),
  );
  const resolvedConfiguration = updatePayload?.configurationId
    ? findConfigurationDetail(
        previousEvent?.discipline?.id,
        updatePayload.configurationId,
      )
    : undefined;
  const nextStageName = previousEvent?.stage?.name ?? "";
  const nextStatus = previousEvent?.status ?? EVENT_STATUS.DRAFT;
  const nextDiscipline = toApiDiscipline(
    createPayload?.disciplineId,
    previousEvent?.discipline,
  );
  const nextJudges =
    updatePayload?.judges.map((judge, index) =>
      toApiJudge(judge, previousEvent?.judges?.[index]),
    ) ??
    previousEvent?.judges ??
    [];
  const judgesCatalog = new Map(nextJudges.map((judge) => [judge.id, judge]));

  const nextCore = {
    awards: toApiAwards(
      updatePayload?.awards,
      nextDiscipline.id,
      previousEvent?.awards,
    ),
    competitors:
      updatePayload?.competitors.map((competitor) =>
        toApiCompetitor(
          competitor,
          competitor.dogIdentification
            ? previousCompetitorsById.get(competitor.dogIdentification)
            : undefined,
        ),
      ) ??
      previousEvent?.competitors ??
      [],
    configuration: toApiEventConfiguration(
      resolvedConfiguration,
      previousEvent?.configuration,
    ),
    discipline: nextDiscipline,
    enrollmentDeadline:
      updatePayload?.enrollmentDeadline ??
      previousEvent?.enrollmentDeadline ??
      (context?.stageDateFrom !== undefined
        ? defaultEnrollmentDeadline(context.stageDateFrom)
        : oneWeekFromNow()),
    exercises:
      updatePayload?.exercises.map((exercise) =>
        toApiExercise(
          exercise,
          judgesCatalog,
          exercise.id ? previousExercisesById.get(exercise.id) : undefined,
        ),
      ) ??
      previousEvent?.exercises ??
      [],
    id: nextEventId,
    judges: nextJudges,
    name: payload.name ?? previousEvent?.name ?? "",
    scoreCalculation:
      updatePayload?.scoreCalculation ??
      previousEvent?.scoreCalculation ??
      SCORE_CALCULATION.AVG,
    category: updatePayload?.category ?? previousEvent?.category,
    commissioner: updatePayload?.commissioner ?? previousEvent?.commissioner,
    stage: {
      id: nextStageId,
      name: nextStageName,
    },
    status: nextStatus,
  };

  return {
    ...nextCore,
    obdx: nextCore,
  };
};

const createDefaultApiEvent = (stageId: string): CreateEventRequestDTO => ({
  disciplineId: "",
  id: createId(),
  name: translate("MY.COMPETITIONS.EVENT_DETAIL.DEFAULT_EVENT"),
  stageId,
});

const findEventContextInCompetition = (
  competition: CompetitionResponseDTO | undefined,
  stageId: string,
  eventId?: string,
) => {
  const stage = competition?.stages?.find(
    (entry) => String(entry.id) === String(stageId),
  );

  if (!stage || !competition) {
    return null;
  }

  return {
    competitionId: competition.id,
    event: eventId
      ? (stage.events.find((entry) => String(entry.id) === String(eventId)) ??
        null)
      : null,
    stage,
  };
};

const findEventContext = (
  competitions: CompetitionResponseDTO[] | undefined,
  stageId: string,
  competitionId?: string,
  eventId?: string,
) => {
  if (competitionId) {
    const directContext = findEventContextInCompetition(
      competitions?.find((entry) => String(entry.id) === String(competitionId)),
      stageId,
      eventId,
    );

    if (directContext) {
      return directContext;
    }
  }

  for (const competition of competitions ?? []) {
    const context = findEventContextInCompetition(
      competition,
      stageId,
      eventId,
    );

    if (context) {
      return context;
    }
  }

  return null;
};

const projectEventNotCompeting = (
  event: EventDetailResponseDTO,
  payload: UpdateEventNotCompetingRequestDTO,
): EventDetailResponseDTO => {
  const nextCore = {
    ...event,
    competitors: event.competitors.map((competitor) =>
      competitor.dogIdentification === payload.dogIdentification
        ? { ...competitor, notCompeting: payload.notCompeting }
        : competitor,
    ),
  };

  return {
    ...nextCore,
    obdx: nextCore,
  };
};

const projectCollectionNotCompeting = (
  collection: CollectionResponseDTO,
  payload: UpdateEventNotCompetingRequestDTO,
): CollectionResponseDTO => ({
  ...collection,
  obdx: {
    competitors: collection.obdx.competitors.map((competitorScores) =>
      competitorScores.competitor.dog.id === payload.dogIdentification
        ? {
            ...competitorScores,
            competitor: {
              ...competitorScores.competitor,
              status: payload.notCompeting
                ? COMPETITOR_STATUS.NOT_COMPETING
                : COMPETITOR_STATUS.ENROLLED,
              notCompeting: payload.notCompeting,
            },
          }
        : competitorScores,
    ),
  },
});

export const updateApiEventNotCompeting = (
  eventId: string,
  payload: UpdateEventNotCompetingRequestDTO,
) => {
  const previousEvent = getCachedEventById(eventId) ?? null;

  if (previousEvent) {
    queryClient.setQueryData(
      getEventByIdQueryKey(eventId),
      projectEventNotCompeting(previousEvent, payload),
    );
  }

  const previousCollection = getVisibleCollectionById(eventId);

  if (previousCollection) {
    applyCollectionUpsert(
      eventId,
      projectCollectionNotCompeting(previousCollection, payload),
    );
  }

  void (async () => {
    await commitApiEventMutation({
      entityId: eventId,
      method: "PUT",
      payload,
      onCommitted: () =>
        commitApiEventMutationSuccess({
          competitionId: "",
          eventId,
          method: "PUT",
          stageId: "",
        }),
      rollbackPayload: await createApiEventRollbackPayload({
        competitionId: "",
        entityId: eventId,
        previousEvent,
        stageId: "",
      }),
      url: `/secured/obdx/events/${eventId}/not-competing`,
    });
  })();
};

export const useApiEvent = () => {
  const getEvent = (_competitionId: string, _stageId: string, id: string) => {
    if (!getOwner()) {
      return () => getCachedEventById(id);
    }

    const eventQuery = useEventById(id, {
      staleTime: Number.POSITIVE_INFINITY,
      refetchOnMount: false,
    });

    return createMemo(() => eventQuery.data);
  };

  const createApiEvent = (
    payload: CreateEventRequestDTO,
    options?: { competitionId?: string },
  ) => {
    if (!payload.stageId) {
      throw new Error("createApiEvent requires a stageId");
    }

    const previousCompetitionsFromCache = getVisibleCompetitions();
    const context = findEventContext(
      previousCompetitionsFromCache,
      payload.stageId,
      options?.competitionId,
    );

    if (!context) {
      throw new Error(`Stage ${payload.stageId} not found`);
    }

    const draftApiEvent = mergeApiEventWithPayload(payload, undefined, {
      stageDateFrom: context.stage.dateFrom,
    });

    applyApiEventUpsert(context.competitionId, payload.stageId, draftApiEvent);

    void (async () => {
      await commitApiEventMutation({
        entityId: draftApiEvent.id,
        method: "POST",
        payload: {
          disciplineId: payload.disciplineId,
          id: draftApiEvent.id,
          name: draftApiEvent.name,
          stageId: draftApiEvent.stage.id,
        },
        onCommitted: () =>
          commitApiEventMutationSuccess({
            competitionId: context.competitionId,
            eventId: draftApiEvent.id,
            method: "POST",
            stageId: draftApiEvent.stage.id,
          }),
        rollbackPayload: await createApiEventRollbackPayload({
          competitionId: context.competitionId,
          entityId: draftApiEvent.id,
          previousCompetitionsFromCache,
          previousEvent: null,
          stageId: draftApiEvent.stage.id,
        }),
        url: "/secured/events",
      });
    })();
  };

  const updateApiEvent = (
    stageId: string,
    id: string,
    payload: UpdateEventRequestDTO,
    options?: { competitionId?: string },
  ) => {
    const previousCompetitionsFromCache = getVisibleCompetitions();
    const context = findEventContext(
      previousCompetitionsFromCache,
      stageId,
      options?.competitionId,
      id,
    );

    if (!context) {
      throw new Error(`Stage ${stageId} not found`);
    }

    const previousEvent = getCachedEventById(id) ?? null;
    const nextApiEvent = mergeApiEventWithPayload(
      payload,
      previousEvent ??
        (context.event as unknown as EventDetailResponseDTO) ??
        undefined,
      { eventId: id, stageId },
    );

    applyApiEventUpsert(context.competitionId, stageId, nextApiEvent);

    void (async () => {
      await commitApiEventMutation({
        entityId: nextApiEvent.id,
        method: "PUT",
        payload,
        onCommitted: () =>
          commitApiEventMutationSuccess({
            competitionId: context.competitionId,
            eventId: nextApiEvent.id,
            method: "PUT",
            stageId: nextApiEvent.stage.id,
          }),
        rollbackPayload: await createApiEventRollbackPayload({
          competitionId: context.competitionId,
          entityId: nextApiEvent.id,
          previousCompetitionsFromCache,
          previousEvent,
          stageId,
        }),
        url: `/secured/obdx/events/${nextApiEvent.id}`,
      });
    })();
  };

  const deleteApiEvent = (
    id: string,
    stageId: string,
    options?: { competitionId?: string },
  ) => {
    const previousCompetitionsFromCache = getCachedCompetitions();
    const context = findEventContext(
      previousCompetitionsFromCache,
      stageId,
      options?.competitionId,
      id,
    );

    if (!context) {
      throw new Error(`Stage ${stageId} not found`);
    }

    const previousEvent = getCachedEventById(id) ?? null;

    applyApiEventRemoval(context.competitionId, stageId, id);

    void (async () => {
      await commitApiEventMutation({
        entityId: id,
        method: "DELETE",
        onCommitted: () =>
          commitApiEventMutationSuccess({
            competitionId: context.competitionId,
            eventId: id,
            method: "DELETE",
            stageId,
          }),
        rollbackPayload: await createApiEventRollbackPayload({
          competitionId: context.competitionId,
          entityId: id,
          previousCompetitionsFromCache,
          previousEvent,
          stageId,
        }),
        url: `/secured/events/${id}`,
      });
    })();
  };

  return {
    createApiEvent,
    createDefaultApiEvent,
    deleteApiEvent,
    getEvent,
    updateApiEvent,
  };
};
