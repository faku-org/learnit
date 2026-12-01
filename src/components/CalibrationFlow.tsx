import { useState, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Check,
  ChevronRight,
  Loader2,
  RotateCcw,
  TrendingUp,
  TrendingDown,
  Minus,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  generateCalibrationStage,
  type CalibrationLevel,
  type CalibrationProbeLevel,
  type CalibrationQuestion,
} from "@/lib/api";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import "@/lib/i18n";
import { isLanguagePath } from "@/lib/domains";
import { ContentBlocks } from "@/components/blocks/ContentBlocks";
import { InlineText } from "@/components/blocks/InlineText";

const containerVariants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.07 } },
};
const itemVariants = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { duration: 0.28, ease: "easeOut" as const } },
};

type ProjectionAnswers = {
  motivation?: string;
  dailyTime: string;
  priorExposure: string;
  selfRating: string;
};

// The projective questions ask the same four things whatever the subject, but
// the ANSWERS cannot: "travel and tourism", "a few words and phrases", and
// "fluent" are reasons and levels that only exist for a language. A student
// starting Macroeconomics was being offered a menu written for someone learning
// German, so each option set has a language form and a general one.
//
// The language forms are byte-identical to what shipped before, because a
// language path must not regress.

type Option = { value: string; labelKey: string };

const MOTIVATIONS_LANGUAGE: Option[] = [
  { value: "travel", labelKey: "calibration.motivationTravel" },
  { value: "work", labelKey: "calibration.motivationWork" },
  { value: "culture", labelKey: "calibration.motivationCulture" },
  { value: "personal", labelKey: "calibration.motivationPersonal" },
];

// Distinct VALUES, not just distinct labels: motivation is the cold-start prior
// that feeds the learner profile, and "travel" would be a meaningless answer to
// record for someone studying thermodynamics.
const MOTIVATIONS_GENERAL: Option[] = [
  { value: "exam", labelKey: "calibration.motivationExam" },
  { value: "career", labelKey: "calibration.motivationCareer" },
  { value: "course", labelKey: "calibration.motivationCourse" },
  { value: "curiosity", labelKey: "calibration.motivationCuriosity" },
];

const DAILY_TIMES: Option[] = [
  { value: "5-10", labelKey: "calibration.dailyTime5_10" },
  { value: "15-30", labelKey: "calibration.dailyTime15_30" },
  { value: "30-60", labelKey: "calibration.dailyTime30_60" },
  { value: "60+", labelKey: "calibration.dailyTime60Plus" },
];

const PRIOR_EXPOSURES_LANGUAGE: Option[] = [
  { value: "none", labelKey: "calibration.priorNone" },
  { value: "little", labelKey: "calibration.priorLittle" },
  { value: "some", labelKey: "calibration.priorSome" },
  { value: "more", labelKey: "calibration.priorMore" },
];

// Same values, different wording. These four feed `priorExposureToProbeLevel`,
// so the ladder must keep reading exactly the same answers.
const PRIOR_EXPOSURES_GENERAL: Option[] = [
  { value: "none", labelKey: "calibration.priorNoneGeneral" },
  { value: "little", labelKey: "calibration.priorLittleGeneral" },
  { value: "some", labelKey: "calibration.priorSomeGeneral" },
  { value: "more", labelKey: "calibration.priorMoreGeneral" },
];

// Self-qualification, in the student's own words. Indices line up 1:1 with
// CalibrationLevel (see CALIBRATION_LEVEL_INDEX) so the result can be compared
// directly against what the placement test measures.
const SELF_RATINGS_LANGUAGE: Option[] = [
  { value: "poor", labelKey: "calibration.selfRatingPoor" },
  { value: "okay", labelKey: "calibration.selfRatingOkay" },
  { value: "good", labelKey: "calibration.selfRatingGood" },
  { value: "great", labelKey: "calibration.selfRatingGreat" },
];

// Only the top rung is language-specific: nobody is "fluent" in probability.
const SELF_RATINGS_GENERAL: Option[] = [
  ...SELF_RATINGS_LANGUAGE.slice(0, 3),
  { value: "great", labelKey: "calibration.selfRatingGreatGeneral" },
];

/** Both option sets for a mode, so the copy is chosen in exactly one place. */
function optionsFor(languageMode: boolean) {
  return {
    motivations: languageMode ? MOTIVATIONS_LANGUAGE : MOTIVATIONS_GENERAL,
    priorExposures: languageMode ? PRIOR_EXPOSURES_LANGUAGE : PRIOR_EXPOSURES_GENERAL,
    selfRatings: languageMode ? SELF_RATINGS_LANGUAGE : SELF_RATINGS_GENERAL,
    /** Level blurbs talk about alphabets and grammar for a language path. */
    levelDescription: languageMode ? "description" : "descriptionGeneral",
  };
}

// ── Adaptive ladder ───────────────────────────────────────────────────────────

const PROBE_LEVELS: CalibrationProbeLevel[] = [
  "beginner",
  "elementary",
  "intermediate",
  "advanced",
];
const LEVEL_INDEX: Record<CalibrationProbeLevel, number> = {
  beginner: 0,
  elementary: 1,
  intermediate: 2,
  advanced: 3,
};

const MAX_STAGES = 3;

type StageResult = {
  probeLevel: CalibrationProbeLevel;
  correct: number;
  total: number;
};

function priorExposureToProbeLevel(priorExposure: string): CalibrationProbeLevel {
  if (priorExposure === "some") return "elementary";
  if (priorExposure === "more") return "intermediate";
  return "beginner";
}

const SELF_RATING_INDEX: Record<string, number> = { poor: 0, okay: 1, good: 2, great: 3 };

function selfRatingToProbeLevel(selfRating: string): CalibrationProbeLevel {
  return PROBE_LEVELS[SELF_RATING_INDEX[selfRating] ?? 0];
}

/**
 * Combine prior exposure and self-rating into a starting difficulty. Take
 * whichever signal is more confident — understating the start just costs one
 * extra stage climbing the ladder, but understating it twice (from both
 * questions agreeing on "beginner" for someone who is actually intermediate)
 * would waste a whole stage confirming what the student already told us.
 */
function startingProbeLevel(priorExposure: string, selfRating: string): CalibrationProbeLevel {
  const fromExposure = LEVEL_INDEX[priorExposureToProbeLevel(priorExposure)];
  const fromSelf = LEVEL_INDEX[selfRatingToProbeLevel(selfRating)];
  return PROBE_LEVELS[Math.max(fromExposure, fromSelf)];
}

/** Step the difficulty ladder: ace a stage and it climbs, bomb it and it drops. */
function nextProbeLevel(current: CalibrationProbeLevel, pct: number): CalibrationProbeLevel {
  const i = LEVEL_INDEX[current];
  if (pct >= 0.75) return PROBE_LEVELS[Math.min(PROBE_LEVELS.length - 1, i + 1)];
  if (pct <= 0.25) return PROBE_LEVELS[Math.max(0, i - 1)];
  return current;
}

/**
 * Ability estimate on the probe-level scale. Each stage contributes its own
 * difficulty offset by how far above/below 50% the student scored; later stages
 * weigh more because the ladder has converged closer to their true level by then.
 */
function estimateAbility(stages: StageResult[]): number {
  let weighted = 0;
  let weight = 0;
  stages.forEach((s, i) => {
    const w = i + 1;
    const pct = s.total > 0 ? s.correct / s.total : 0;
    weighted += w * (LEVEL_INDEX[s.probeLevel] + pct - 0.5);
    weight += w;
  });
  return weight > 0 ? weighted / weight : 0;
}

function abilityToLevel(ability: number): CalibrationLevel {
  if (ability < 0) return "complete_beginner";
  if (ability < 0.9) return "some_basics";
  if (ability < 1.5) return "elementary";
  return "intermediate";
}

// Shares the 0–3 scale with SELF_RATING_INDEX, so the measured level and the
// student's own self-qualification can be compared directly.
const CALIBRATION_LEVEL_INDEX: Record<CalibrationLevel, number> = {
  complete_beginner: 0,
  some_basics: 1,
  elementary: 2,
  intermediate: 3,
};

type SelfAssessmentVerdict = "matched" | "underestimated" | "overestimated";

function compareSelfAssessment(selfRating: string, level: CalibrationLevel): SelfAssessmentVerdict {
  const selfIdx = SELF_RATING_INDEX[selfRating] ?? 0;
  const measuredIdx = CALIBRATION_LEVEL_INDEX[level];
  if (measuredIdx > selfIdx) return "underestimated";
  if (measuredIdx < selfIdx) return "overestimated";
  return "matched";
}

const LEVEL_KEYS: Record<CalibrationLevel, string> = {
  complete_beginner: "completeBeginner",
  some_basics: "someBasics",
  elementary: "elementary",
  intermediate: "intermediate",
};

const PROBE_LEVEL_KEYS: Record<CalibrationProbeLevel, string> = {
  beginner: "beginner",
  elementary: "elementary",
  intermediate: "intermediate",
  advanced: "advanced",
};

type Step = "projection" | "quiz" | "adapting" | "result";

type Props = {
  /** What is being studied: a language, or any other subject. */
  subject: string;
  /** Root-to-leaf placement. Decides which set of answer options is offered. */
  taxonomy?: string[];
  /** Taxonomy placement, so the server skips re-classifying on every stage. */
  taxonomyLeaf?: string;
  nativeLanguage?: string;
  onComplete: (level: CalibrationLevel, projection: ProjectionAnswers) => void;
  onSkip: () => void;
};

export function CalibrationFlow({
  subject,
  taxonomy,
  taxonomyLeaf,
  nativeLanguage = "english",
  onComplete,
  onSkip,
}: Props) {
  const { t } = useTranslation();
  // Unclassified defaults to the general copy: it reads correctly for a
  // language too, whereas the language copy is nonsense for anything else.
  const options = optionsFor(isLanguagePath(taxonomy));
  const [step, setStep] = useState<Step>("projection");
  const [projection, setProjection] = useState<Partial<ProjectionAnswers>>({});
  const [loading, setLoading] = useState(false);

  const [probeLevel, setProbeLevel] = useState<CalibrationProbeLevel>("beginner");
  const [stage, setStage] = useState(1);
  const [stages, setStages] = useState<StageResult[]>([]);
  const [questions, setQuestions] = useState<CalibrationQuestion[]>([]);
  const [currentQ, setCurrentQ] = useState(0);
  const [answers, setAnswers] = useState<number[]>([]);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [level, setLevel] = useState<CalibrationLevel | null>(null);
  const [direction, setDirection] = useState<"up" | "down" | "same" | null>(null);

  // Accumulated across every stage and every retake, so no item is ever repeated.
  const askedQuestionsRef = useRef<string[]>([]);
  const usedTopicsRef = useRef<string[]>([]);

  const projectionDone = projection.dailyTime && projection.priorExposure && projection.selfRating;

  const loadStage = async (nextStage: number, nextLevel: CalibrationProbeLevel) => {
    setLoading(true);
    try {
      const data = await generateCalibrationStage({
        subject,
        taxonomyLeaf,
        nativeLanguage,
        probeLevel: nextLevel,
        stage: nextStage,
        usedTopics: usedTopicsRef.current,
        askedQuestions: askedQuestionsRef.current.slice(-24),
      });
      askedQuestionsRef.current.push(...data.questions.map((q) => q.question));
      usedTopicsRef.current.push(...data.questions.map((q) => q.topic));
      setQuestions(data.questions);
      setProbeLevel(nextLevel);
      setStage(nextStage);
      setCurrentQ(0);
      setAnswers([]);
      setSelectedOption(null);
      setRevealed(false);
      setStep("quiz");
      return true;
    } catch {
      toast.error(t("calibration.toastQuizError"));
      setStep(nextStage === 1 ? "projection" : "quiz");
      return false;
    } finally {
      setLoading(false);
    }
  };

  const startQuiz = (showAdapting = false) => {
    setStages([]);
    setLevel(null);
    setDirection(null);
    usedTopicsRef.current = [];
    if (showAdapting) setStep("adapting");
    loadStage(
      1,
      startingProbeLevel(projection.priorExposure ?? "none", projection.selfRating ?? "poor"),
    );
  };

  const reveal = (chosenIndex: number) => {
    setAnswers((prev) => [...prev, chosenIndex]);
    setRevealed(true);
  };

  const confirmAnswer = () => {
    if (selectedOption === null) return;
    reveal(selectedOption);
  };

  const dontKnow = () => {
    setSelectedOption(null);
    reveal(-1);
  };

  const finish = (allStages: StageResult[]) => {
    setLevel(abilityToLevel(estimateAbility(allStages)));
    setStep("result");
  };

  const nextQuestion = async () => {
    if (currentQ + 1 < questions.length) {
      setCurrentQ((q) => q + 1);
      setSelectedOption(null);
      setRevealed(false);
      return;
    }

    // Stage complete — score it and decide whether to probe again.
    const correct = answers.filter((a, i) => a === questions[i]?.correctIndex).length;
    const result: StageResult = { probeLevel, correct, total: questions.length };
    const allStages = [...stages, result];
    setStages(allStages);

    const pct = questions.length > 0 ? correct / questions.length : 0;
    const nextLevel = nextProbeLevel(probeLevel, pct);
    // Stop at the ceiling, or once the ladder settles on a level (needs 2+ stages
    // of evidence before we trust that it has converged).
    const converged = nextLevel === probeLevel && allStages.length >= 2;
    if (allStages.length >= MAX_STAGES || converged) {
      finish(allStages);
      return;
    }

    setDirection(
      LEVEL_INDEX[nextLevel] > LEVEL_INDEX[probeLevel]
        ? "up"
        : LEVEL_INDEX[nextLevel] < LEVEL_INDEX[probeLevel]
          ? "down"
          : "same",
    );
    setStep("adapting");
    const ok = await loadStage(allStages.length + 1, nextLevel);
    if (!ok) finish(allStages);
  };

  const totalCorrect = stages.reduce((n, s) => n + s.correct, 0);
  const totalAsked = stages.reduce((n, s) => n + s.total, 0);

  const selfAssessment =
    level && projection.selfRating ? compareSelfAssessment(projection.selfRating, level) : null;
  const selfRatingKey = options.selfRatings.find(
    (r) => r.value === projection.selfRating,
  )?.labelKey;
  const selfRatingLabel = selfRatingKey ? t(selfRatingKey) : undefined;

  return (
    <div className="space-y-4">
      <AnimatePresence mode="wait">
        {/* Projection step */}
        {step === "projection" && (
          <motion.div
            key="projection"
            variants={containerVariants}
            initial="hidden"
            animate="show"
            exit={{ opacity: 0, y: -10 }}
            className="space-y-5"
          >
            <motion.div variants={itemVariants}>
              <p className="text-sm text-muted-foreground mb-1">
                {t("calibration.personalize", { subject })}
              </p>
            </motion.div>

            <ProjectionSection
              title={t("calibration.whyLearning")}
              options={options.motivations}
              value={projection.motivation}
              onChange={(v) => setProjection((p) => ({ ...p, motivation: v }))}
            />
            <ProjectionSection
              title={t("calibration.dailyTimeQuestion")}
              options={DAILY_TIMES}
              value={projection.dailyTime}
              onChange={(v) => setProjection((p) => ({ ...p, dailyTime: v }))}
            />
            <ProjectionSection
              title={t("calibration.priorExposureQuestion", { subject })}
              options={options.priorExposures}
              value={projection.priorExposure}
              onChange={(v) => setProjection((p) => ({ ...p, priorExposure: v }))}
            />
            <ProjectionSection
              title={t("calibration.selfRatingQuestion", { subject })}
              options={options.selfRatings}
              value={projection.selfRating}
              onChange={(v) => setProjection((p) => ({ ...p, selfRating: v }))}
            />

            <motion.div variants={itemVariants} className="flex gap-2 pt-1">
              <Button
                onClick={() => startQuiz()}
                disabled={!projectionDone || loading}
                className="flex-1 gap-2"
              >
                {loading ? (
                  <Loader2 size={15} className="animate-spin" />
                ) : (
                  <ChevronRight size={15} />
                )}
                {loading ? t("calibration.loadingQuiz") : t("calibration.takeQuiz")}
              </Button>
              <Button variant="ghost" onClick={onSkip} className="text-muted-foreground shrink-0">
                {t("common.skip")}
              </Button>
            </motion.div>
          </motion.div>
        )}

        {/* Between stages — the ladder is moving */}
        {step === "adapting" && (
          <motion.div
            key="adapting"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
          >
            <Card>
              <CardContent className="pt-6 pb-6 flex flex-col items-center gap-3 text-center">
                <Loader2 size={20} className="animate-spin text-primary" />
                <div>
                  <p className="text-sm font-medium text-foreground flex items-center justify-center gap-1.5">
                    {direction === "up" && <TrendingUp size={14} className="text-accent" />}
                    {direction === "down" && <TrendingDown size={14} className="text-primary" />}
                    {direction === "same" && <Minus size={14} className="text-muted-foreground" />}
                    {direction === "up"
                      ? t("calibration.adaptingUp")
                      : direction === "down"
                        ? t("calibration.adaptingDown")
                        : direction === "same"
                          ? t("calibration.adaptingSame")
                          : t("calibration.adaptingInitial")}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {direction
                      ? t("calibration.adaptingSubtitle")
                      : t("calibration.adaptingSubtitleInitial")}
                  </p>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}

        {/* Quiz step */}
        {step === "quiz" && questions.length > 0 && (
          <motion.div
            key={`quiz-${stage}-${currentQ}`}
            variants={containerVariants}
            initial="hidden"
            animate="show"
            exit={{ opacity: 0, y: -10 }}
            className="space-y-4"
          >
            <motion.div variants={itemVariants} className="flex items-center justify-between">
              <p className="text-xs text-muted-foreground uppercase tracking-widest">
                {t("calibration.stageCounter", { stage, total: MAX_STAGES })}
                <span className="text-primary ml-2 normal-case tracking-normal">
                  {t(`calibration.probeLevels.${PROBE_LEVEL_KEYS[probeLevel]}`)}
                </span>
              </p>
              <div className="flex gap-1">
                {questions.map((_, i) => (
                  <div
                    key={i}
                    className={[
                      "h-1 rounded-full transition-all",
                      i < currentQ
                        ? answers[i] === questions[i].correctIndex
                          ? "w-4 bg-accent"
                          : "w-4 bg-red-400/60"
                        : i === currentQ
                          ? "w-4 bg-primary"
                          : "w-2 bg-border",
                    ].join(" ")}
                  />
                ))}
              </div>
            </motion.div>

            <motion.div variants={itemVariants}>
              <Card>
                <CardHeader>
                  <CardTitle className="text-xs text-muted-foreground uppercase tracking-widest">
                    {questions[currentQ].topic}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <p className="text-2xl font-display text-foreground mb-1 whitespace-pre-wrap">
                      <InlineText value={questions[currentQ].question} />
                    </p>
                    <p className="text-sm text-muted-foreground">
                      <InlineText value={questions[currentQ].instruction} />
                    </p>
                  </div>

                  {/* Code, formulas and tables the question is about. Absent for
                      plain prose, and a block that failed validation never got
                      here, so the question above always stands on its own. */}
                  {questions[currentQ].blocks && questions[currentQ].blocks.length > 0 && (
                    <div role="group" aria-label={t("calibration.questionMaterial")}>
                      <ContentBlocks blocks={questions[currentQ].blocks} />
                    </div>
                  )}

                  {revealed && (
                    <p
                      className={[
                        "text-xs font-medium",
                        selectedOption === questions[currentQ].correctIndex
                          ? "text-accent"
                          : selectedOption === null
                            ? "text-muted-foreground"
                            : "text-red-400",
                      ].join(" ")}
                    >
                      {selectedOption === questions[currentQ].correctIndex
                        ? t("calibration.answerCorrect")
                        : selectedOption === null
                          ? t("calibration.answerDontKnow")
                          : t("calibration.answerWrong")}
                    </p>
                  )}

                  <div className="space-y-2">
                    {questions[currentQ].options.map((opt, i) => {
                      const isCorrect = i === questions[currentQ].correctIndex;
                      const isSelected = selectedOption === i;
                      // A correct option the student actually picked gets the full
                      // celebratory treatment. A correct option merely being *shown*
                      // after a wrong guess or "I don't know" must look distinctly
                      // different — otherwise every reveal looks like a win, which is
                      // exactly what was making "I don't know" read as correct.
                      const gotItRight = revealed && isCorrect && isSelected;
                      const shownAsAnswer = revealed && isCorrect && !isSelected;
                      const gotItWrong = revealed && isSelected && !isCorrect;
                      return (
                        <button
                          key={i}
                          onClick={() => !revealed && setSelectedOption(i)}
                          disabled={revealed}
                          className={[
                            "w-full text-left p-3 rounded-lg border transition-colors text-sm flex items-center justify-between",
                            gotItRight
                              ? "border-accent bg-accent/10 text-accent"
                              : shownAsAnswer
                                ? "border-accent/30 bg-transparent text-muted-foreground"
                                : gotItWrong
                                  ? "border-red-500/30 bg-red-500/5 text-red-400"
                                  : isSelected && !revealed
                                    ? "border-primary bg-primary/10"
                                    : "border-border hover:border-primary/30",
                          ].join(" ")}
                        >
                          <OptionText value={opt} />
                          {gotItRight && <Check size={14} />}
                          {shownAsAnswer && (
                            <span className="text-[10px] uppercase tracking-wide text-accent/70 shrink-0">
                              {t("calibration.correctAnswerBadge")}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {!revealed ? (
                    <div className="flex gap-2">
                      <Button
                        onClick={confirmAnswer}
                        disabled={selectedOption === null}
                        className="flex-1"
                      >
                        {t("common.confirm")}
                      </Button>
                      <Button
                        onClick={dontKnow}
                        variant="ghost"
                        className="text-muted-foreground shrink-0"
                      >
                        {t("calibration.dontKnow")}
                      </Button>
                    </div>
                  ) : (
                    <Button onClick={nextQuestion} disabled={loading} className="w-full gap-2">
                      {loading ? (
                        <Loader2 size={14} className="animate-spin" />
                      ) : (
                        <>
                          {currentQ + 1 >= questions.length
                            ? t("calibration.seeResults")
                            : t("common.next")}
                          <ChevronRight size={14} />
                        </>
                      )}
                    </Button>
                  )}
                </CardContent>
              </Card>
            </motion.div>
          </motion.div>
        )}

        {/* Result step */}
        {step === "result" && level && (
          <motion.div
            key="result"
            variants={containerVariants}
            initial="hidden"
            animate="show"
            exit={{ opacity: 0, y: -10 }}
            className="space-y-4"
          >
            <motion.div variants={itemVariants}>
              <Card className="border-accent/30 bg-accent/5">
                <CardContent className="pt-5 space-y-2">
                  <p className="text-xs text-accent uppercase tracking-widest font-semibold">
                    {t("calibration.calibrationComplete")}
                  </p>
                  <p className="text-xl font-display text-foreground">
                    {t(`calibration.levels.${LEVEL_KEYS[level]}.label`)}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {t(`calibration.levels.${LEVEL_KEYS[level]}.${options.levelDescription}`)}
                  </p>

                  <div className="pt-2 space-y-1">
                    {stages.map((s, i) => (
                      <div key={i} className="flex items-center gap-2 text-xs">
                        <span className="text-muted-foreground/50 w-12 shrink-0">
                          {t("calibration.stageLabel", { stage: i + 1 })}
                        </span>
                        <span className="text-muted-foreground flex-1">
                          {t(`calibration.probeLevels.${PROBE_LEVEL_KEYS[s.probeLevel]}`)}
                        </span>
                        <span
                          className={
                            s.correct / s.total >= 0.75
                              ? "text-accent"
                              : s.correct / s.total <= 0.25
                                ? "text-red-400/80"
                                : "text-muted-foreground"
                          }
                        >
                          {s.correct}/{s.total}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="pt-1 text-xs text-muted-foreground/60">
                    {t("calibration.correctCount", { correct: totalCorrect, total: totalAsked })}
                  </div>
                </CardContent>
              </Card>
            </motion.div>

            {selfAssessment && selfRatingLabel && (
              <motion.div variants={itemVariants}>
                <Card>
                  <CardContent className="pt-4 pb-4 flex items-start gap-2.5">
                    {selfAssessment === "matched" && (
                      <Check size={15} className="text-accent shrink-0 mt-0.5" />
                    )}
                    {selfAssessment === "underestimated" && (
                      <TrendingUp size={15} className="text-accent shrink-0 mt-0.5" />
                    )}
                    {selfAssessment === "overestimated" && (
                      <TrendingDown size={15} className="text-primary shrink-0 mt-0.5" />
                    )}
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      {t("calibration.selfRatedPrefix")}{" "}
                      <span className="text-foreground font-medium">"{selfRatingLabel}"</span>.{" "}
                      {selfAssessment === "matched" && t("calibration.selfMatchedMsg")}
                      {selfAssessment === "underestimated" &&
                        t("calibration.selfUnderestimatedMsg")}
                      {selfAssessment === "overestimated" && t("calibration.selfOverestimatedMsg")}
                    </p>
                  </CardContent>
                </Card>
              </motion.div>
            )}

            <motion.div variants={itemVariants} className="flex gap-2">
              <Button
                onClick={() => onComplete(level, projection as ProjectionAnswers)}
                className="flex-1 gap-2"
              >
                <Check size={14} />
                {t("calibration.generatePath")}
              </Button>
              <Button
                variant="ghost"
                onClick={() => startQuiz(true)}
                disabled={loading}
                className="text-muted-foreground gap-1.5 shrink-0"
                title={t("calibration.redoTitle")}
              >
                {loading ? <Loader2 size={13} className="animate-spin" /> : <RotateCcw size={13} />}
              </Button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

type ProjectionSectionProps = {
  title: string;
  options: { value: string; labelKey: string }[];
  value: string | undefined;
  onChange: (v: string) => void;
};

function ProjectionSection({ title, options, value, onChange }: ProjectionSectionProps) {
  const { t } = useTranslation();
  return (
    <motion.div variants={itemVariants} className="space-y-2">
      <p className="text-sm font-medium text-foreground">{title}</p>
      <div className="grid grid-cols-2 gap-2">
        {options.map((opt) => (
          <button
            key={opt.value}
            onClick={() => onChange(opt.value)}
            className={[
              "text-left p-2.5 rounded-lg border text-sm transition-colors",
              value === opt.value
                ? "border-primary bg-primary/10 text-foreground"
                : "border-border text-muted-foreground hover:border-primary/30 hover:text-foreground",
            ].join(" ")}
          >
            {t(opt.labelKey)}
          </button>
        ))}
      </div>
    </motion.div>
  );
}

/**
 * One answer option. A multi-line option is code: it keeps its indentation and
 * scrolls sideways instead of wrapping. Anything else is prose with inline math.
 */
function OptionText({ value }: { value: string }) {
  if (value.includes("\n")) {
    return (
      <code className="min-w-0 flex-1 overflow-x-auto whitespace-pre font-mono text-[13px]">
        {value}
      </code>
    );
  }
  return (
    <span className="min-w-0 flex-1 whitespace-pre-wrap">
      <InlineText value={value} />
    </span>
  );
}
