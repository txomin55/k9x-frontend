import DenseRow, {
  DenseRowRemoveAction,
} from "@/components/common/dense-row/DenseRow";
import type { JudgeResponseDTO } from "@/services/secured/judge-crud/judgeCrud.types";
import CountryFlag from "@/components/common/country-flag/CountryFlag";
import { useI18n } from "@/stores/i18n/i18n";

type JudgeCardProps = {
  judge: JudgeResponseDTO;
  onEdit: () => void;
  onDelete: () => void;
};

export type { JudgeCardProps };

export default function JudgeCard(props: JudgeCardProps) {
  const i18n = useI18n();

  return (
    <DenseRow
      title={props.judge.name}
      primaryLabel={i18n.t("MY.JUDGES.JUDGE_CARD.EDIT")}
      onPrimary={props.onEdit}
      titleStart={<CountryFlag country={props.judge.country} />}
      actions={
        <DenseRowRemoveAction
          label={i18n.t("MY.JUDGES.JUDGE_CARD.DELETE")}
          itemName={props.judge.name}
          onConfirm={props.onDelete}
        />
      }
    />
  );
}
