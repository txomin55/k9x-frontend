import type Dexie from "dexie";
import type { Table } from "dexie";

const DATABASE_NAME = "k9x-local-first";
const DATABASE_VERSION = 5;

export const LOCAL_FIRST_STORE_NAMES = {
  pendingTasks: "pending_tasks",
  querySnapshots: "query_snapshots",
  notificationTranslations: "notification_translations",
} as const;

type LocalFirstStoreName =
  (typeof LOCAL_FIRST_STORE_NAMES)[keyof typeof LOCAL_FIRST_STORE_NAMES];

let databasePromise: Promise<Dexie> | undefined;

const loadDatabase = async (): Promise<Dexie> => {
  const { default: Dexie } = await import("dexie");
  const database = new Dexie(DATABASE_NAME);

  database
    .version(DATABASE_VERSION)
    .stores({
      [LOCAL_FIRST_STORE_NAMES.pendingTasks]:
        "id,status,entityId,entityType,timestamp,[status+timestamp]",
      [LOCAL_FIRST_STORE_NAMES.querySnapshots]:
        "id,updatedAt,prefix,[prefix+lastReadAt]",
      [LOCAL_FIRST_STORE_NAMES.notificationTranslations]: "id",
    })
    .upgrade((transaction) =>
      transaction
        .table(LOCAL_FIRST_STORE_NAMES.querySnapshots)
        .toCollection()
        .modify((snapshot) => {
          snapshot.lastReadAt ??= snapshot.updatedAt ?? Date.now();
          const separatorIndex = String(snapshot.id).indexOf(":");
          if (separatorIndex > 0) {
            snapshot.prefix = String(snapshot.id).slice(0, separatorIndex + 1);
          }
        }),
    );

  return database;
};

export const getLocalFirstDatabase = (): Promise<Dexie> => {
  if (!databasePromise) {
    databasePromise = loadDatabase();
  }

  return databasePromise;
};

export const getLocalFirstTable = async <TData, TKey>(
  storeName: LocalFirstStoreName,
): Promise<Table<TData, TKey>> => {
  const database = await getLocalFirstDatabase();
  return database.table<TData, TKey>(storeName);
};

const SESSION_INDEPENDENT_STORE_NAMES: LocalFirstStoreName[] = [
  LOCAL_FIRST_STORE_NAMES.notificationTranslations,
];

export const clearLocalFirstData = async ({
  keepPendingTasks = false,
}: {
  keepPendingTasks?: boolean;
} = {}) => {
  const database = await getLocalFirstDatabase();
  const keptStoreNames = keepPendingTasks
    ? [...SESSION_INDEPENDENT_STORE_NAMES, LOCAL_FIRST_STORE_NAMES.pendingTasks]
    : SESSION_INDEPENDENT_STORE_NAMES;
  await Promise.all(
    database.tables
      .filter(
        (table) => !keptStoreNames.includes(table.name as LocalFirstStoreName),
      )
      .map((table) => table.clear()),
  );
};
