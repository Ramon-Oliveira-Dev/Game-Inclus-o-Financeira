import React, { useEffect, useRef } from "react";
import { Trophy, RefreshCw, ChevronRight } from "lucide-react";
import { GameState } from "../types";
import { getAllAch, getScenarios } from "../data";
import { useSound } from "../hooks/useSound";
import { t } from "../locales";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import { motion } from "framer-motion";
import { verificarObrigacaoNaoCumprida } from "../config/obrigacoesLegais";

interface ResultScreenProps {
  gameState: GameState;
  onViewRanking: () => void;
  onRestart: () => void;
  onAdvance: () => void;
  onRetry: () => void;
}

export function ResultScreen({
  gameState,
  onViewRanking,
  onRestart,
  onAdvance,
  onRetry,
}: ResultScreenProps) {
  const savedRef = useRef(false);

  const { lang } = gameState;
  const { playFinish, playClick, playTick } = useSound();
  const allAch = getAllAch(lang);
  const earned = allAch.filter((a) => a.cond(gameState));

  const titleIndex =
    gameState.score >= 1400
      ? 0
      : gameState.score >= 1000
        ? 1
        : gameState.score >= 600
          ? 2
          : 3;

  const titles = [
    t(lang, "res_t1"),
    t(lang, "res_t2"),
    t(lang, "res_t3"),
    t(lang, "res_t4"),
  ];

  const title = titles[titleIndex];
  const trophy =
    gameState.score >= 1400
      ? "🥇"
      : gameState.score >= 1000
        ? "🏆"
        : gameState.score >= 600
          ? "🎖️"
          : "📋";

  const { user, profile, isGuest, updateProfile, refreshProfile } = useAuth();

  useEffect(() => {
    playFinish();

    if (!savedRef.current) {
      savedRef.current = true;
      const saveScore = async () => {
        // Regra: Convidado NUNCA salva no banco e NUNCA pontua no ranking
        if (isGuest || !user || user.id.startsWith("guest_")) {
          console.log("Acesso como Convidado: Nenhuma informação foi enviada ao ranking ou banco de dados.");
          return;
        }

        if (supabase) {
          try {
            // Busca o maior score anterior ou o score acumulado
            const { data: existingProfile } = await supabase
              .from("profiles")
              .select("score_acumulado")
              .eq("id", user.id)
              .maybeSingle();

            const currentScore = existingProfile?.score_acumulado || profile?.score_acumulado || 0;
            const newTotalScore = Math.max(currentScore, gameState.score);

            // 1. Atualiza na tabela 'profiles' para o Ranking oficial
            const { error: profileErr } = await supabase
              .from("profiles")
              .upsert({
                id: user.id,
                nome: gameState.player || profile?.nome || user.user_metadata?.nome || "Gestor(a)",
                municipio: profile?.municipio || user.user_metadata?.municipio || "Escola Municipal",
                score_acumulado: newTotalScore,
                avatar_url: profile?.avatar_url || null,
                updated_at: new Date().toISOString(),
              });

            if (profileErr) {
              console.warn("Aviso ao salvar pontuação em profiles (modo local ativo):", profileErr.message || profileErr);
            }

            // 2. Atualiza na tabela 'rankings' (como log/backup)
            try {
              await supabase.from("rankings").upsert({
                user_id: user.id,
                player_name: gameState.player || profile?.nome || "Gestor(a)",
                score: gameState.score,
                tags: title,
                updated_at: new Date().toISOString(),
              }, { onConflict: 'user_id' });
            } catch (rErr) {
              console.warn("Aviso na tabela de rankings secundária:", rErr);
            }

            // 3. Sincroniza o contexto de autenticação do app
            await updateProfile({ score_acumulado: newTotalScore });
            await refreshProfile();
          } catch (e: any) {
            console.warn("Aviso ao salvar pontuação (modo local ativo):", e?.message || e);
          }
        }
      };
      saveScore();
    }
  }, [gameState.player, gameState.score, title, isGuest, user]);

  const scenariosDaFase = getScenarios(lang)[gameState.ph] || [];
  const faseConcluida =
    scenariosDaFase.length > 0 &&
    gameState.sc >= scenariosDaFase.length - 1 &&
    gameState.answered;

  const zeroQuality = gameState.qual <= 0;
  const zeroFiscal = gameState.sust <= 0;
  const zeroBudget = gameState.budget <= 0;
  const existeObrigacaoNaoCumprida = faseConcluida
    ? verificarObrigacaoNaoCumprida(
        gameState.ph,
        gameState.decisionHistory,
        scenariosDaFase
      )
    : false;

  const isGameOver =
    zeroQuality || zeroFiscal || (zeroBudget && existeObrigacaoNaoCumprida);
  const isApproved = !isGameOver;

  const sortedAch = [...allAch].sort((a, b) => {
    const aOk = earned.includes(a) ? 1 : 0;
    const bOk = earned.includes(b) ? 1 : 0;
    return bOk - aOk;
  });

  return (
    <div className="w-full p-0 flex flex-col min-h-full">
      <div className="w-full flex-1 flex flex-col py-2.5 md:py-5 px-3 md:px-4">
        <div className="w-full max-w-[720px] mx-auto flex flex-col items-center gap-2.5 md:gap-3.5 flex-1">
          
          {/* 1. Hero Score & Classification Card (Centered Symmetry + Integrated Ranking CTA) */}
          <motion.div
            className="w-full bg-gradient-to-b from-[#0d152a]/90 via-[#0a0f1e]/85 to-[#070b16]/90 backdrop-blur-xl border border-white/10 rounded-2xl px-4 py-3 md:p-5 text-center shrink-0 relative overflow-hidden shadow-[0_8px_30px_rgba(0,0,0,0.45)]"
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", bounce: 0.35, duration: 0.5 }}
          >
            <div className="absolute -top-12 left-1/2 -translate-x-1/2 w-48 h-24 bg-amber-500/10 rounded-full blur-2xl pointer-events-none" />

            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-cyan-500/10 border border-cyan-500/20 text-[9px] md:text-[10px] font-mono font-bold uppercase tracking-widest text-cyan-400 mb-1">
              <span>{t(lang, "hud_phase")} {gameState.ph + 1}</span>
              <span className="opacity-40">&bull;</span>
              <span>{lang === "pt" ? "Relatório de Gestão" : lang === "es" ? "Informe de Gestión" : "Management Report"}</span>
            </div>

            <div className="flex items-center justify-center gap-2.5 my-0.5">
              {!isGameOver && (
                <motion.span
                  className="inline-block leading-none select-none"
                  style={{ fontSize: "clamp(1.75rem, 4.2vh, 2.5rem)", filter: "drop-shadow(0 0 12px rgba(245, 200, 66, 0.3))" }}
                  initial={{ scale: 0.6, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: "spring", bounce: 0.5, delay: 0.15 }}
                >
                  {trophy}
                </motion.span>
              )}

              <motion.div
                className="font-mono font-black select-none leading-none tracking-tight flex items-baseline gap-1"
                initial={{ scale: 0.7, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: "spring", bounce: 0.4, delay: 0.25 }}
              >
                <span
                  style={{
                    fontSize: "clamp(2rem, 5.2vh, 3rem)",
                    background: "linear-gradient(135deg, #fccd33, #ff7e5f)",
                    WebkitBackgroundClip: "text",
                    WebkitTextFillColor: "transparent",
                  }}
                >
                  {gameState.score.toLocaleString("pt-BR")}
                </span>
                <span className="text-[10px] md:text-xs font-mono font-bold text-amber-400/70 uppercase">
                  PTS
                </span>
              </motion.div>
            </div>

            <div className="text-[10px] md:text-xs text-slate-400 font-bold uppercase tracking-wider truncate max-w-md mx-auto">
              {gameState.player}
            </div>

            {!isGameOver ? (
              <div
                className="text-yellow-400 font-black uppercase tracking-wide leading-tight mt-0.5 mb-2.5"
                style={{ fontSize: "clamp(0.8rem, 2vh, 1.1rem)" }}
              >
                {title}
              </div>
            ) : (
              <div
                className="text-red-400 font-black uppercase tracking-wider leading-tight mt-0.5 mb-2.5"
                style={{ fontSize: "clamp(0.8rem, 2vh, 1.1rem)" }}
              >
                {lang === "pt" ? "GESTÃO INVIÁVEL" : lang === "es" ? "GESTIÓN INVIABLE" : "UNVIABLE MANAGEMENT"}
              </div>
            )}

            {/* Centered Ver Ranking Button inside Hero Score Card */}
            <div className="pt-2 border-t border-white/10 flex justify-center">
              <motion.button
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                onMouseEnter={playTick}
                onClick={() => {
                  playClick();
                  onViewRanking();
                }}
                className="group inline-flex items-center justify-center gap-2 px-4 py-1.5 md:px-5 md:py-2 rounded-full bg-gradient-to-r from-amber-500/15 via-yellow-500/25 to-amber-500/15 hover:from-amber-500/30 hover:via-yellow-500/35 hover:to-amber-500/30 border border-amber-400/40 hover:border-amber-300 text-amber-300 hover:text-amber-100 text-[10px] sm:text-xs font-black uppercase tracking-widest shadow-[0_0_18px_rgba(245,158,11,0.2)] hover:shadow-[0_0_25px_rgba(245,158,11,0.45)] transition-all duration-200 cursor-pointer"
              >
                <Trophy className="w-3.5 h-3.5 text-amber-400 group-hover:scale-110 transition-transform" />
                <span>{t(lang, "btn_view_rank")}</span>
                <ChevronRight className="w-3.5 h-3.5 text-amber-400/80 group-hover:translate-x-0.5 transition-transform" />
              </motion.button>
            </div>
          </motion.div>

          {/* 2. Executive KPI Strip (4 Symmetric Columns on Mobile & Desktop) */}
          <div className="grid grid-cols-4 gap-2 md:gap-3 w-full shrink-0">
            <motion.div
              initial={{ y: 12, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.35 }}
              className={`bg-[#0a0f1e]/70 backdrop-blur-md border rounded-xl p-2 md:p-3 text-center flex flex-col justify-between items-center shadow-lg ${
                zeroQuality ? "border-red-500/40" : "border-emerald-500/25"
              }`}
            >
              <div className="text-sm md:text-lg leading-none mb-1">♿</div>
              <div className={`text-xs sm:text-sm md:text-base font-mono font-black leading-none ${zeroQuality ? "text-red-400" : "text-emerald-400"}`}>
                {Math.round(gameState.qual)}%
              </div>
              <div className="text-[8px] sm:text-[9px] md:text-[11px] text-slate-400 font-bold tracking-wider uppercase truncate w-full mt-1">
                {t(lang, "res_qual").split(" ")[0]}
              </div>
              <div className="w-full h-1 bg-white/10 rounded-full overflow-hidden mt-1.5">
                <div
                  className={`h-full rounded-full ${zeroQuality ? "bg-red-500" : "bg-emerald-400"}`}
                  style={{ width: `${Math.min(100, Math.max(0, gameState.qual))}%` }}
                />
              </div>
            </motion.div>

            <motion.div
              initial={{ y: 12, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.42 }}
              className={`bg-[#0a0f1e]/70 backdrop-blur-md border rounded-xl p-2 md:p-3 text-center flex flex-col justify-between items-center shadow-lg ${
                zeroFiscal ? "border-red-500/40" : "border-blue-500/25"
              }`}
            >
              <div className="text-sm md:text-lg leading-none mb-1">⚖️</div>
              <div className={`text-xs sm:text-sm md:text-base font-mono font-black leading-none ${zeroFiscal ? "text-red-400" : "text-blue-400"}`}>
                {Math.round(gameState.sust)}%
              </div>
              <div className="text-[8px] sm:text-[9px] md:text-[11px] text-slate-400 font-bold tracking-wider uppercase truncate w-full mt-1">
                {t(lang, "res_sust").split(" ")[0]}
              </div>
              <div className="w-full h-1 bg-white/10 rounded-full overflow-hidden mt-1.5">
                <div
                  className={`h-full rounded-full ${zeroFiscal ? "bg-red-500" : "bg-blue-400"}`}
                  style={{ width: `${Math.min(100, Math.max(0, gameState.sust))}%` }}
                />
              </div>
            </motion.div>

            <motion.div
              initial={{ y: 12, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.49 }}
              className="bg-[#0a0f1e]/70 backdrop-blur-md border border-white/10 rounded-xl p-2 md:p-3 text-center flex flex-col justify-between items-center shadow-lg"
            >
              <div className="text-sm md:text-lg leading-none mb-1">✅</div>
              <div className="text-xs sm:text-sm md:text-base font-mono font-black text-yellow-400 leading-none">
                {gameState.rights}
              </div>
              <div className="text-[8px] sm:text-[9px] md:text-[11px] text-slate-400 font-bold tracking-wider uppercase truncate w-full mt-1">
                {t(lang, "res_acert")}
              </div>
              <div className="w-full h-1 bg-yellow-500/20 rounded-full overflow-hidden mt-1.5">
                <div className="h-full bg-yellow-400 rounded-full w-full" />
              </div>
            </motion.div>

            <motion.div
              initial={{ y: 12, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.56 }}
              className="bg-[#0a0f1e]/70 backdrop-blur-md border border-purple-500/25 rounded-xl p-2 md:p-3 text-center flex flex-col justify-between items-center shadow-lg"
            >
              <div className="text-sm md:text-lg leading-none mb-1">🔥</div>
              <div className="text-xs sm:text-sm md:text-base font-mono font-black text-purple-400 leading-none">
                x{gameState.maxCombo}
              </div>
              <div className="text-[8px] sm:text-[9px] md:text-[11px] text-slate-400 font-bold tracking-wider uppercase truncate w-full mt-1">
                {t(lang, "res_combo")}
              </div>
              <div className="w-full h-1 bg-purple-500/20 rounded-full overflow-hidden mt-1.5">
                <div
                  className="h-full bg-purple-400 rounded-full"
                  style={{ width: `${Math.min(100, gameState.maxCombo * 20)}%` }}
                />
              </div>
            </motion.div>
          </div>

          {/* 3. Approval / Game Over Diagnostic Panel */}
          <motion.div
            className="w-full text-center shrink-0"
            initial={{ y: 10, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.65 }}
          >
            {isApproved ? (
              <div className="p-3 md:p-3.5 bg-emerald-950/25 border border-emerald-500/40 rounded-xl shadow-[0_0_15px_rgba(16,185,129,0.15)]">
                <h3 className="text-emerald-400 font-extrabold uppercase tracking-wide text-xs md:text-sm">
                  ✅ {lang === "pt"
                    ? "Contas Aprovadas! Sua gestão equilibrou inclusão e responsabilidade fiscal."
                    : lang === "es"
                    ? "¡Cuentas Aprobadas! Su gestión equilibró inclusión y responsabilidad fiscal."
                    : "Accounts Approved! Your management balanced inclusion and fiscal responsibility."}
                </h3>
              </div>
            ) : (
              <div className="p-3 md:p-3.5 bg-red-950/35 border border-red-500/60 rounded-xl shadow-[0_0_20px_rgba(239,68,68,0.2)] text-center">
                <h3 className="text-red-400 font-black uppercase tracking-wider text-xs md:text-sm mb-1">
                  ⚠️ {lang === "pt" ? "GESTÃO INVIÁVEL (GAME OVER)" : lang === "es" ? "GESTIÓN INVIABLE (GAME OVER)" : "UNVIABLE MANAGEMENT (GAME OVER)"}
                </h3>
                <p className="text-red-200/95 text-[11px] md:text-xs leading-snug font-medium">
                  {zeroQuality
                    ? (lang === "pt"
                        ? "A Qualidade da Inclusão chegou a 0% por negligência pedagógica e violação dos direitos humanos dos alunos."
                        : lang === "es"
                        ? "La Calidad de la Inclusión llegó al 0% por negligencia pedagógica y violación de derechos humanos."
                        : "Inclusion Quality reached 0% due to pedagogical neglect and human rights violations.")
                    : zeroFiscal
                    ? (lang === "pt"
                        ? "A Sustentabilidade Fiscal caiu para 0% por colapso financeiro e irregularidades no uso do FUNDEB."
                        : lang === "es"
                        ? "La Sostenibilidad Fiscal cayó al 0% por colapso financiero e uso indebido del FUNDEB."
                        : "Fiscal Sustainability dropped to 0% due to financial collapse and FUNDEB misuse.")
                    : (lang === "pt"
                        ? "O Orçamento foi totalmente zerado (R$ 0,00). A gestão não possui recursos para cumprir as obrigações legais mínimas da lei."
                        : lang === "es"
                        ? "El Presupuesto se agotó totalmente (R$ 0,00). La gestión no posee recursos para cumplir con las exigencias legales."
                        : "Budget fully depleted (R$ 0,00). Management cannot meet basic legal requirements for inclusive education.")}
                </p>
              </div>
            )}
          </motion.div>

          {/* 4. Achievements Section (Responsive Grid - Zero Horizontal Scroll) */}
          <div className="w-full bg-[#0a0f1e]/50 border border-white/5 rounded-2xl p-2.5 md:p-3.5 shrink-0">
            <div className="flex items-center justify-between gap-2 mb-2 px-0.5">
              <div className="flex items-center gap-1.5 text-[10px] md:text-xs font-extrabold text-slate-300 tracking-wider uppercase">
                <span className="text-yellow-400">🏅</span>
                <span>{t(lang, "res_achiev")}</span>
              </div>
              <span className="text-[9px] md:text-[10px] font-mono font-bold text-yellow-400 bg-yellow-500/10 border border-yellow-500/25 px-2 py-0.5 rounded-full">
                {earned.length}/{allAch.length} {lang === "pt" ? "DESBLOQUEADAS" : lang === "es" ? "DESBLOQUEADAS" : "UNLOCKED"}
              </span>
            </div>

            <div className="w-full grid grid-cols-2 sm:grid-cols-3 gap-1.5 md:gap-2">
              {sortedAch.map((a, i) => {
                const ok = earned.includes(a);
                return (
                  <motion.div
                    key={a.name + i}
                    className={`flex items-center gap-2 px-2.5 py-1.5 md:px-3 md:py-2 rounded-xl border text-left min-w-0 transition-all ${
                      ok 
                        ? "bg-gradient-to-r from-yellow-500/15 to-[#0d152a]/80 border-yellow-500/35 shadow-[0_0_12px_rgba(234,179,8,0.1)]" 
                        : "bg-[#080c18]/60 border-white/5 opacity-45"
                    }`}
                    initial={{ scale: 0.95, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ delay: 0.65 + i * 0.05 }}
                  >
                    <div className="text-base md:text-lg shrink-0 leading-none">{ok ? a.icon : "🔒"}</div>
                    <div className="flex-1 min-w-0">
                      <div className={`text-[10px] md:text-xs font-bold leading-tight truncate ${ok ? "text-yellow-400" : "text-slate-500"}`}>
                        {ok ? a.name : "???"}
                      </div>
                      <div className={`text-[8.5px] md:text-[10px] leading-tight truncate mt-0.5 ${ok ? "text-slate-300" : "text-slate-600"}`}>
                        {ok ? a.desc : t(lang, "ach_lock")}
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>

          {/* 5. Primary Pulsing Action Button */}
          <motion.div
            className="flex w-full justify-center mt-auto pt-1 pb-2 md:pb-4 shrink-0"
            initial={{ y: 15, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.9 }}
          >
            {isApproved ? (
              <motion.button
                animate={{
                  scale: [1, 1.025, 1],
                  boxShadow: [
                    "0 0 20px rgba(34,211,238,0.35)",
                    "0 0 38px rgba(34,211,238,0.75)",
                    "0 0 20px rgba(34,211,238,0.35)",
                  ],
                }}
                transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
                className="w-full flex items-center justify-center gap-2.5 px-6 py-3.5 md:px-8 md:py-4 rounded-2xl bg-gradient-to-r from-cyan-400 via-blue-500 to-indigo-500 text-slate-950 text-sm sm:text-base font-black uppercase tracking-widest border border-cyan-300/50 transition-all duration-200 active:scale-95 cursor-pointer"
                onMouseEnter={playTick}
                onClick={() => {
                  playClick();
                  if (gameState.ph + 1 >= getScenarios(lang).length) {
                    onViewRanking();
                  } else {
                    onAdvance();
                  }
                }}
              >
                {gameState.ph + 1 >= getScenarios(lang).length 
                  ? (lang === "pt" ? "CONCLUIR JORNADA" : lang === "es" ? "CONCLUIR JORNADA" : "COMPLETE JOURNEY")
                  : (lang === "pt" 
                      ? `AVANÇAR PARA FASE ${gameState.ph + 2}` 
                      : lang === "es" 
                      ? `AVANZAR A FASE ${gameState.ph + 2}` 
                      : `NEXT PHASE ${gameState.ph + 2}`
                    )
                }
              </motion.button>
            ) : (
              <motion.button
                animate={{
                  scale: [1, 1.025, 1],
                  boxShadow: [
                    "0 0 20px rgba(239,68,68,0.45)",
                    "0 0 40px rgba(249,115,22,0.85)",
                    "0 0 20px rgba(239,68,68,0.45)",
                  ],
                }}
                transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }}
                className="w-full flex items-center justify-center gap-2.5 px-6 py-3.5 md:px-8 md:py-4 rounded-2xl bg-gradient-to-r from-red-600 via-rose-500 to-orange-500 hover:from-red-500 hover:to-orange-400 border-2 border-red-300/60 text-white text-sm sm:text-base font-black uppercase tracking-widest transition-all duration-200 active:scale-95 cursor-pointer"
                onMouseEnter={playTick}
                onClick={() => {
                  playClick();
                  onRetry();
                }}
              >
                <RefreshCw className="w-5 h-5 animate-spin" style={{ animationDuration: "3s" }} />
                <span>
                  {lang === "pt"
                    ? `REFAZER FASE ${gameState.ph + 1}`
                    : lang === "es"
                    ? `REHACER FASE ${gameState.ph + 1}`
                    : `RETRY PHASE ${gameState.ph + 1}`}
                </span>
              </motion.button>
            )}
          </motion.div>
        </div>
      </div>
    </div>
  );
}