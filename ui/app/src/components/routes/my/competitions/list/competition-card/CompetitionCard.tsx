import { useNavigate } from "@tanstack/solid-router";
import { Show } from "solid-js";
import DenseRow from "@/components/common/dense-row/DenseRow";
import CountryFlag from "@/components/common/country-flag/CountryFlag";
import StatusBadge from "@/components/common/status-badge/StatusBadge";
import type { CompetitionStageDetailResponseDTO } from "@/services/secured/competition-crud/competitionCrud.types";
import type { ExtractionResponseDTO } from "@/services/fetch-stages/fetchStages.types";
import { useI18n } from "@/stores/i18n/i18n";
import { formatStageDateRange } from "@/utils/date";
import "./styles.css";

export interface CompetitionCardProps {
  address?: string;
  country: string;
  id: string;
  name: string;
  stages?: CompetitionStageDetailResponseDTO[];
  status: string;
  extraction?: ExtractionResponseDTO;
}

export default function CompetitionCard(props: CompetitionCardProps) {
  const navigate = useNavigate();
  const i18n = useI18n();

  const dates = () => {
    const stages = props.stages ?? [];
    if (stages.length === 0) return "";
    return formatStageDateRange(
      Math.min(...stages.map((stage) => stage.dateFrom)),
      Math.max(...stages.map((stage) => stage.dateTo)),
    );
  };

  const sub = () =>
    [
      dates(),
      i18n.t("MY.COMPETITIONS.COMPETITION_CARD.STAGES_COUNT", {
        count: props.stages?.length ?? 0,
      }),
      props.address,
    ]
      .filter(Boolean)
      .join(" · ");

  return (
    <DenseRow
      title={props.name}
      primaryLabel={i18n.t("MY.COMPETITIONS.COMPETITION_CARD.INFO")}
      onPrimary={() => navigate({ href: `/my/competitions/${props.id}` })}
      titleStart={
        <CountryFlag country={props.country} alt={`${props.country} flag`} />
      }
      titleEnd={
        <>
          <Show when={props.extraction}>
            <span
              class="competition-card__extraction-mark"
              title={i18n.t("COMMON.EXTRACTION_BANNER.MESSAGE_SHORT")}
            >
              *
            </span>
          </Show>
          <StatusBadge status={props.status} />
        </>
      }
      sub={sub()}
    />
  );
}
