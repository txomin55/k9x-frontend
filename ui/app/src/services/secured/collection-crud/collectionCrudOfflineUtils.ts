import {
  getPersistedQuerySnapshot,
  removeQuerySnapshot,
  saveQuerySnapshot,
} from "@/utils/local-first/query_snapshots/querySnapshotsStore";
import {
  COLLECTIONS_SNAPSHOT_ID,
  getCollectionByIdQueryKey,
  getCollectionSnapshotId,
} from "@/services/secured/collection-crud/collectionCrudConstants";
import type {
  CollectionResponseDTO,
  CollectionRollbackPayload,
  CollectionsResponseDTO,
} from "@/services/secured/collection-crud/collectionCrud.types";
import { queryClient } from "@/utils/http/query-client";
import type {
  PendingTask,
  PendingTaskMethod,
} from "@/utils/local-first/pending_tasks/pendingTasksStore";
import {
  type PendingTaskHandler,
  registerPendingTaskHandler,
} from "@/utils/local-first/pending_tasks/pendingTasksRunner";
import {
  mergeCollectionByIdWithDraft,
  replaceCollectionByIdDraft,
  upsertCollectionByIdDraft,
} from "@/services/secured/collection-crud/collectionsDrafStore";
import { createCommitEntityMutation } from "@/services/secured/crudOfflineShared";

export const saveCollectionsSnapshot = (
  collections: CollectionsResponseDTO[],
) => saveQuerySnapshot(COLLECTIONS_SNAPSHOT_ID, collections);

export const saveCollectionSnapshot = (
  id: string,
  collection: CollectionResponseDTO,
) => saveQuerySnapshot(getCollectionSnapshotId(id), collection);

const getBaseCollectionByIdFromCache = (id: string) =>
  queryClient.getQueryData<CollectionResponseDTO>(
    getCollectionByIdQueryKey(id),
  );

export const getVisibleCollectionById = (id: string) =>
  mergeCollectionByIdWithDraft(id, getBaseCollectionByIdFromCache(id));

export const readCollectionSnapshot = (id: string) =>
  getPersistedQuerySnapshot<CollectionResponseDTO>(getCollectionSnapshotId(id));

export const createCollectionRollbackPayload = async (
  collectionId: string,
  previousCollectionFromCache?: CollectionResponseDTO | null,
): Promise<CollectionRollbackPayload> => ({
  collectionId,
  previousCollection:
    previousCollectionFromCache ??
    (await readCollectionSnapshot(collectionId)) ??
    null,
});

export const commitCollectionMutationSuccess = async ({
  eventId,
  method,
}: {
  eventId: string;
  method: PendingTaskMethod;
}) => {
  const visibleCollection = getVisibleCollectionById(eventId);

  if (!visibleCollection || method !== "PUT") {
    return;
  }

  queryClient.setQueryData<CollectionResponseDTO>(
    getCollectionByIdQueryKey(eventId),
    visibleCollection,
  );

  const nextBaseCollection = getBaseCollectionByIdFromCache(eventId);

  replaceCollectionByIdDraft(eventId, visibleCollection, nextBaseCollection);
  await saveCollectionSnapshot(
    eventId,
    nextBaseCollection ?? visibleCollection,
  );
};

const rollbackCollectionPayload = async (
  rollbackPayload: CollectionRollbackPayload,
) => {
  const baseCollection = getBaseCollectionByIdFromCache(
    rollbackPayload.collectionId,
  );

  if (rollbackPayload.previousCollection) {
    queryClient.setQueryData<CollectionResponseDTO>(
      getCollectionByIdQueryKey(rollbackPayload.collectionId),
      rollbackPayload.previousCollection,
    );
    await saveCollectionSnapshot(
      rollbackPayload.collectionId,
      rollbackPayload.previousCollection,
    );
    replaceCollectionByIdDraft(
      rollbackPayload.collectionId,
      rollbackPayload.previousCollection,
      baseCollection,
    );
    return;
  }

  queryClient.setQueryData<CollectionResponseDTO | undefined>(
    getCollectionByIdQueryKey(rollbackPayload.collectionId),
    undefined,
  );
  await removeQuerySnapshot(
    getCollectionSnapshotId(rollbackPayload.collectionId),
  );
  replaceCollectionByIdDraft(
    rollbackPayload.collectionId,
    null,
    baseCollection,
  );
};

export const commitCollectionMutation =
  createCommitEntityMutation<CollectionRollbackPayload>(
    "collection",
    rollbackCollectionPayload,
  );

const isCollectionRollbackPayload = (
  rollbackPayload: unknown,
): rollbackPayload is CollectionRollbackPayload =>
  typeof rollbackPayload === "object" &&
  rollbackPayload !== null &&
  "collectionId" in rollbackPayload;

const rollbackCollectionTask = async (task: PendingTask) => {
  if (!isCollectionRollbackPayload(task.rollbackPayload)) {
    return;
  }

  await rollbackCollectionPayload(task.rollbackPayload);
};

const commitCollectionTask = async (task: PendingTask) => {
  if (!isCollectionRollbackPayload(task.rollbackPayload)) {
    return;
  }

  await commitCollectionMutationSuccess({
    eventId: task.rollbackPayload.collectionId,
    method: task.method,
  });
};

const collectionPendingTaskHandler: PendingTaskHandler = {
  onHttpError: rollbackCollectionTask,
  onSuccess: commitCollectionTask,
};

registerPendingTaskHandler("collection", collectionPendingTaskHandler);

export const applyCollectionUpsert = (
  collectionId: string,
  collection: CollectionResponseDTO,
) => {
  queryClient.setQueryData<CollectionResponseDTO>(
    getCollectionByIdQueryKey(collectionId),
    collection,
  );
  upsertCollectionByIdDraft(collectionId, collection);
  void saveCollectionSnapshot(collectionId, collection);
};

export const projectCollectionCompetitorDisqualified = (
  collectionId: string,
  dogIdentification: string,
) => {
  const previous = getVisibleCollectionById(collectionId);

  if (!previous) {
    return;
  }

  applyCollectionUpsert(collectionId, {
    ...previous,
    obdx: {
      competitors: previous.obdx.competitors.map((competitorScores) =>
        competitorScores.competitor.dog.id === dogIdentification
          ? {
              ...competitorScores,
              competitor: {
                ...competitorScores.competitor,
                scoresAllowed: false,
              },
            }
          : competitorScores,
      ),
    },
  });
};
