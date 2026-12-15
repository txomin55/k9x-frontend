import type { CollectionsResponseDTO } from "@/services/secured/collection-crud/collectionCrud.types";
import DenseRow from "@/components/common/dense-row/DenseRow";
import { useI18n } from "@/stores/i18n/i18n";
import StatusBadge from "@/components/common/status-badge/StatusBadge";
import DisciplineIcon from "@/components/common/discipline-icon/DisciplineIcon";
import "./styles.css";

type CollectionCardProps = {
  collection: CollectionsResponseDTO;
  onCollect: () => void;
};

export type { CollectionCardProps };

export default function CollectionCard(props: CollectionCardProps) {
  const i18n = useI18n();

  return (
    <DenseRow
      title={props.collection.eventName}
      primaryLabel={i18n.t("MY.COLLECTIONS.COLLECTION_CARD.COLLECT")}
      onPrimary={props.onCollect}
      titleStart={
        <span class="collection-card__discipline">
          <DisciplineIcon disciplineId={props.collection.discipline.id} />
        </span>
      }
      titleEnd={<StatusBadge status={props.collection.status} />}
      sub={[props.collection.competitionName, props.collection.stageName]
        .filter(Boolean)
        .join(" · ")}
    />
  );
}
