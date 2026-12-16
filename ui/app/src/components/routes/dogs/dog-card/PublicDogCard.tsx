import { Show } from "solid-js";
import DenseRow from "@/components/common/dense-row/DenseRow";
import CountryFlag from "@/components/common/country-flag/CountryFlag";
import SexIcon from "@/components/common/sex-icon/SexIcon";
import k9xLogo from "@/assets/miscelaneous/k9x-logo.svg";
import K9xScore from "@/components/routes/dogs/dog-card/K9xScore";
import type { PublicDog } from "@/services/fetch-dogs/fetchDogs.types";
import { useI18n } from "@/stores/i18n/i18n";
import "./styles.css";

export default function PublicDogCard(props: {
  dog: PublicDog;
  onSeeDetails: () => void;
}) {
  const i18n = useI18n();

  return (
    <DenseRow
      title={props.dog.name}
      primaryLabel={i18n.t("DOGS.INDEX.SEE_DETAILS")}
      onPrimary={props.onSeeDetails}
      titleStart={
        <>
          <Show when={props.dog.position}>
            {(position) => (
              <span class="public-dog-card__position">
                #{position()}
                <Show when={props.dog.tied}>
                  <span class="public-dog-card__tied">=</span>
                </Show>
              </span>
            )}
          </Show>
          <CountryFlag
            country={props.dog.country?.id ?? ""}
            alt={props.dog.country?.name}
          />
        </>
      }
      titleEnd={
        <Show when={props.dog.sex}>
          <SexIcon sex={props.dog.sex!} />
        </Show>
      }
      sub={[props.dog.breed?.name, props.dog.handler]
        .filter(Boolean)
        .join(" · ")}
      trailing={
        <span class="public-dog-card__score">
          <K9xScore rank={props.dog.rank} />
          <img
            class="public-dog-card__score-icon"
            src={k9xLogo}
            alt={i18n.t("DOGS.INDEX.SCORE")}
          />
        </span>
      }
    />
  );
}
