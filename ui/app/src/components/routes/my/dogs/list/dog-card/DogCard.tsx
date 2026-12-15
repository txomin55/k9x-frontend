import DenseRow, {
  DenseRowRemoveAction,
} from "@/components/common/dense-row/DenseRow";
import CountryFlag from "@/components/common/country-flag/CountryFlag";
import SexIcon from "@/components/common/sex-icon/SexIcon";
import { useI18n } from "@/stores/i18n/i18n";
import type { Dog } from "@/services/secured/dog-crud/dogCrud.types";

type DogCardProps = {
  dog: Dog;
  onEdit: () => void;
  onDelete: () => void;
};

export default function DogCard(props: DogCardProps) {
  const i18n = useI18n();

  return (
    <DenseRow
      title={props.dog.name}
      primaryLabel={i18n.t("MY.DOGS.DOG_CARD.EDIT")}
      onPrimary={props.onEdit}
      titleStart={
        <CountryFlag
          country={props.dog.country.id}
          alt={props.dog.country.name}
        />
      }
      titleEnd={<SexIcon sex={props.dog.sex} />}
      sub={[props.dog.breed.name, props.dog.handler]
        .filter(Boolean)
        .join(" · ")}
      remove={
        <DenseRowRemoveAction
          label={i18n.t("MY.DOGS.DOG_CARD.DELETE")}
          itemName={props.dog.name}
          onConfirm={props.onDelete}
        />
      }
    />
  );
}
