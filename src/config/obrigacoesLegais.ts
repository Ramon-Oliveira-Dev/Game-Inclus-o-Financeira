// PROVISÓRIO: aguardando confirmação da autora
import { Scenario } from "../types";

export const OBRIGACOES_LEGAIS_PROVISORIAS: Record<number, string[]> = {
  0: ["M1F1C1", "M1F1C2", "M1F1C3"], // Fase 1 (ph 0)
  1: ["M1F2C2"],                     // Fase 2 (ph 1)
  3: ["M2F4C1", "M2F4C4"],           // Fase 4 (ph 3)
  7: ["M3F8C4"],                     // Fase 8 (ph 7)
  8: ["M3F9C1", "M3F9C5"],           // Fase 9 (ph 8)
  9: ["M4F10C1"],                    // Fase 10 (ph 9)
};

/**
 * Verifica se há ao menos uma obrigação legal obrigatória da fase atual não cumprida.
 * Critério provisório: um cenário obrigatório é considerado cumprido se o jogador
 * o respondeu na fase e a opção escolhida NÃO possui `flagOmissao: true`.
 */
export function verificarObrigacaoNaoCumprida(
  ph: number,
  decisionHistory: string[] | undefined,
  scenariosDaFase: Scenario[]
): boolean {
  const listaObrigacoes = OBRIGACOES_LEGAIS_PROVISORIAS[ph] || [];
  if (listaObrigacoes.length === 0) return false;

  const historico = decisionHistory || [];

  for (const scenarioId of listaObrigacoes) {
    const scIdx = scenariosDaFase.findIndex((s) => s.id === scenarioId);
    const scenario = scIdx >= 0 ? scenariosDaFase[scIdx] : undefined;

    // Prefixo com o ID real do cenário (ex: "M2F4C1_") ou formato legado ("M4F1C1_")
    const realPrefix = `${scenarioId}_`;
    const legacyPrefix = scIdx >= 0 ? `M${ph + 1}F1C${scIdx + 1}_` : null;

    // Busca a última decisão registrada para este cenário (caso tenha havido retry da fase)
    let chosenLetter: string | null = null;
    for (let i = historico.length - 1; i >= 0; i--) {
      const entry = historico[i];
      if (entry.startsWith(realPrefix)) {
        chosenLetter = entry.slice(realPrefix.length);
        break;
      }
      if (legacyPrefix && entry.startsWith(legacyPrefix)) {
        chosenLetter = entry.slice(legacyPrefix.length);
        break;
      }
    }

    // Se o cenário obrigatório não foi respondido, a obrigação não foi cumprida
    if (!chosenLetter) {
      return true;
    }

    // Verifica se a opção escolhida tem flagOmissao: true
    if (scenario) {
      const chosenOpt = scenario.opts.find((o) => o.l === chosenLetter);
      if (!chosenOpt || chosenOpt.flagOmissao === true) {
        return true;
      }
    }
  }

  return false;
}
