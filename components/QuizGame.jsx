"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { Pencil, Plus, X } from "lucide-react";
import QuestionCard from "./QuestionCard";
import GlassButton from "./GlassButton";
import { isCorrect } from "@/lib/checkAnswer";
import { groupQuestionsByLevel, pickForLevel } from "@/lib/questionBank";

const QUESTIONS_PER_ROUND = 5;

function resultCopy(pct) {
  if (pct === 100) return { title: "Soulmate Certified", message: "Okayyy, you actually know me perfectly. ✨" };
  if (pct >= 80) return { title: "Pretty Impressive", message: "Not bad at all, Dudee. 🥹" };
  if (pct >= 60) return { title: "We need to talk 😂", message: "Close, but we're having a conversation later." };
  return { title: "Who are you again? 😭", message: "Sweetu, we need to fix this immediately." };
}

export default function QuizGame({ initialLevels = [], bank = [] }) {
  const [mode, setMode] = useState("play"); // play | manage
  const [levels, setLevels] = useState(initialLevels);
  const [questions, setQuestions] = useState(bank);

  // Play state
  const [stage, setStage] = useState("levels"); // levels | playing | result
  const [levelNumber, setLevelNumber] = useState(null);
  const [roundQuestions, setRoundQuestions] = useState([]);
  const [index, setIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [feedback, setFeedback] = useState(null);
  const [locked, setLocked] = useState(false);

  // Manage Levels state
  const [newLevelName, setNewLevelName] = useState("");
  const [addingLevel, setAddingLevel] = useState(false);
  const [renamingLevelNum, setRenamingLevelNum] = useState(null);
  const [renameValue, setRenameValue] = useState("");

  // Manage Questions state
  const [filterLevel, setFilterLevel] = useState("all");
  const [questionModalOpen, setQuestionModalOpen] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState(null);

  // Question form state
  const [qText, setQText] = useState("");
  const [qLevel, setQLevel] = useState(1);
  const [qOptions, setQOptions] = useState(["", "", "", ""]);
  const [qAnswerIndex, setQAnswerIndex] = useState(0);
  const [qCategory, setQCategory] = useState("");
  const [qCorrectResp, setQCorrectResp] = useState("");
  const [qWrongResp, setQWrongResp] = useState("");
  const [qSaving, setQSaving] = useState(false);
  const [qError, setQError] = useState("");

  const questionBank = useMemo(() => groupQuestionsByLevel(questions), [questions]);

  function poolFor(num) {
    return questionBank[`level${num}`] || [];
  }

  function startLevel(num) {
    const pool = poolFor(num);
    if (pool.length === 0) return;

    setRoundQuestions(pickForLevel(pool, Math.min(QUESTIONS_PER_ROUND, pool.length)));
    setLevelNumber(num);
    setIndex(0);
    setScore(0);
    setFeedback(null);
    setLocked(false);
    setStage("playing");
  }

  function handleAnswer(value) {
    const current = roundQuestions[index];
    const correct = isCorrect(current, value);
    setLocked(true);
    if (correct) setScore((s) => s + 1);

    setFeedback({
      status: correct ? "correct" : "wrong",
      message: correct ? current.correctResponse : current.wrongResponse
    });

    setTimeout(() => {
      setFeedback(null);
      setLocked(false);
      if (index + 1 < roundQuestions.length) {
        setIndex((i) => i + 1);
      } else {
        setStage("result");
      }
    }, 1100);
  }

  async function handleAddLevel(e) {
    e.preventDefault();
    if (!newLevelName.trim()) return;
    setAddingLevel(true);
    try {
      const res = await fetch("/api/quiz", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "level", name: newLevelName.trim() })
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || "Failed to add level");
      setLevels((prev) => [...prev, data.level]);
      setNewLevelName("");
    } catch (err) {
      alert(err.message || "Failed to add level");
    } finally {
      setAddingLevel(false);
    }
  }

  async function handleRenameLevel(lvlNum) {
    if (!renameValue.trim()) return;
    try {
      const res = await fetch("/api/quiz", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "level", levelNumber: lvlNum, name: renameValue.trim() })
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || "Failed to rename level");
      setLevels((prev) => prev.map((l) => (l.levelNumber === lvlNum ? data.level : l)));
      setRenamingLevelNum(null);
      setRenameValue("");
    } catch (err) {
      alert(err.message || "Failed to rename level");
    }
  }

  function openAddQuestionModal() {
    setEditingQuestion(null);
    setQText("");
    setQLevel(levels[0]?.levelNumber || 1);
    setQOptions(["", "", "", ""]);
    setQAnswerIndex(0);
    setQCategory("");
    setQCorrectResp("You got it! ✨");
    setQWrongResp("Not quite! 👀");
    setQError("");
    setQuestionModalOpen(true);
  }

  function openEditQuestionModal(q) {
    const opts = Array.isArray(q.options) && q.options.length >= 2 ? [...q.options] : ["", ""];
    const idx = opts.findIndex((o) => o === q.answer);
    setEditingQuestion(q);
    setQText(q.question || "");
    setQLevel(q.level || 1);
    setQOptions(opts);
    setQAnswerIndex(idx >= 0 ? idx : 0);
    setQCategory(q.category || "");
    setQCorrectResp(q.correctResponse || "");
    setQWrongResp(q.wrongResponse || "");
    setQError("");
    setQuestionModalOpen(true);
  }

  async function handleSaveQuestion(e) {
    e.preventDefault();
    const cleanOpts = qOptions.map((o) => o.trim()).filter(Boolean);
    if (cleanOpts.length < 2) {
      setQError("Please provide at least 2 non-empty options.");
      return;
    }
    const chosenAnswer = qOptions[qAnswerIndex]?.trim();
    if (!chosenAnswer) {
      setQError("The selected correct answer cannot be empty.");
      return;
    }

    setQSaving(true);
    setQError("");

    try {
      const payload = {
        kind: "question",
        question: qText.trim(),
        type: "choice",
        options: cleanOpts,
        answer: chosenAnswer,
        level: Number(qLevel),
        category: qCategory.trim(),
        correctResponse: qCorrectResp.trim(),
        wrongResponse: qWrongResp.trim()
      };

      const res = await fetch("/api/quiz", {
        method: editingQuestion ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editingQuestion ? { ...payload, id: editingQuestion.id } : payload)
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || "Failed to save question");

      if (editingQuestion) {
        setQuestions((prev) => prev.map((item) => (item.id === editingQuestion.id ? data.question : item)));
      } else {
        setQuestions((prev) => [...prev, data.question]);
      }
      setQuestionModalOpen(false);
    } catch (err) {
      setQError(err.message || "Failed to save question");
    } finally {
      setQSaving(false);
    }
  }

  const pct = useMemo(
    () => (roundQuestions.length ? Math.round((score / roundQuestions.length) * 100) : 0),
    [score, roundQuestions.length]
  );
  const result = resultCopy(pct);
  const currentLevel = levels.find((l) => l.levelNumber === levelNumber);
  const nextLevel = levels.find((l) => l.levelNumber === (levelNumber || 0) + 1);
  const nextLevelReady = nextLevel && poolFor(nextLevel.levelNumber).length > 0;

  const filteredQuestions = useMemo(() => {
    if (filterLevel === "all") return questions;
    return questions.filter((q) => Number(q.level) === Number(filterLevel));
  }, [questions, filterLevel]);

  return (
    <div className="w-full max-w-2xl flex flex-col items-center relative z-10">
      {/* Play / Manage Switcher */}
      <div className="flex gap-2 mb-8">
        <button
          type="button"
          onClick={() => {
            setMode("play");
            setStage("levels");
          }}
          className={`px-5 py-2 rounded-full text-sm font-semibold transition-colors ${
            mode === "play" ? "bg-rose text-white" : "glass text-wine"
          }`}
        >
          Play Quiz
        </button>
        <button
          type="button"
          onClick={() => setMode("manage")}
          className={`px-5 py-2 rounded-full text-sm font-semibold transition-colors ${
            mode === "manage" ? "bg-rose text-white" : "glass text-wine"
          }`}
        >
          Manage Quiz
        </button>
      </div>

      {mode === "play" ? (
        stage === "levels" ? (
          <div className="w-full max-w-md flex flex-col items-center gap-4">
            <p className="font-display italic text-2xl text-wine mb-1">Think you know us?</p>
            <p className="text-xs text-inkrose/50 text-center max-w-xs -mt-2 mb-2">
              Each level picks up to 5 random questions from its pool — a fresh mix every time you play.
            </p>
            {levels.map((l) => {
              const count = poolFor(l.levelNumber).length;
              const ready = count > 0;
              return (
                <button
                  key={l.levelNumber}
                  onClick={() => startLevel(l.levelNumber)}
                  disabled={!ready}
                  className="glass w-full rounded-2xl px-6 py-4 flex items-center justify-between hover:bg-white/70 transition-colors disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:bg-transparent"
                >
                  <span className="text-left">
                    <span className="block font-display text-lg text-wine">
                      Level {l.levelNumber} — {l.name}
                    </span>
                    <span className="block text-xs text-inkrose/60">
                      {ready ? `${count} question${count === 1 ? "" : "s"} in pool` : "Add questions to unlock"}
                    </span>
                  </span>
                  <span className="text-rose">{ready ? "→" : "🔒"}</span>
                </button>
              );
            })}
            <Link href="/home" className="text-xs text-inkrose/50 uppercase tracking-widest mt-4 hover:text-inkrose">
              ← Back home
            </Link>
          </div>
        ) : stage === "result" ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            className="glass-strong rounded-[28px] shadow-glass px-8 py-12 w-full max-w-sm text-center"
          >
            <p className="text-3xl mb-2">✨ {score}/{roundQuestions.length} ✨</p>
            <p className="font-display italic text-xl text-wine mb-2">{result.title}</p>
            <p className="text-inkrose/70 mb-8">{result.message}</p>
            <div className="flex flex-col gap-3">
              {nextLevelReady && (
                <GlassButton onClick={() => startLevel(nextLevel.levelNumber)}>
                  Level {nextLevel.levelNumber} →
                </GlassButton>
              )}
              <GlassButton variant="ghost" onClick={() => setStage("levels")}>
                Back to levels
              </GlassButton>
            </div>
          </motion.div>
        ) : (
          <div className="w-full max-w-md flex flex-col items-center">
            <p className="text-xs uppercase tracking-widest text-rose font-semibold mb-4">
              Level {currentLevel?.levelNumber} · {index + 1}/{roundQuestions.length}
            </p>
            <AnimatePresence mode="wait">
              <QuestionCard
                question={roundQuestions[index]}
                onSubmit={handleAnswer}
                feedback={feedback}
                locked={locked}
              />
            </AnimatePresence>
          </div>
        )
      ) : (
        /* Manage Quiz UI */
        <div className="w-full flex flex-col gap-8">
          {/* Levels Panel */}
          <div className="glass-strong rounded-3xl shadow-glass p-6 border border-white/80">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <h2 className="font-display italic text-2xl text-wine">Levels</h2>
              <form onSubmit={handleAddLevel} className="flex gap-2">
                <input
                  type="text"
                  value={newLevelName}
                  onChange={(e) => setNewLevelName(e.target.value)}
                  placeholder="New level name..."
                  className="rounded-full bg-white/75 border border-white px-4 py-1.5 text-sm text-inkrose placeholder:text-inkrose/40 outline-none"
                />
                <GlassButton type="submit" disabled={addingLevel || !newLevelName.trim()} className="text-xs py-1.5 px-4">
                  <span className="inline-flex items-center gap-1">
                    <Plus size={14} /> Add Level
                  </span>
                </GlassButton>
              </form>
            </div>

            <div className="flex flex-col gap-2.5">
              {levels.map((lvl) => {
                const count = poolFor(lvl.levelNumber).length;
                const isRenaming = renamingLevelNum === lvl.levelNumber;
                return (
                  <div
                    key={lvl.levelNumber}
                    className="glass rounded-2xl px-4 py-3 flex items-center justify-between gap-3"
                  >
                    {isRenaming ? (
                      <div className="flex items-center gap-2 flex-1">
                        <span className="text-xs font-semibold text-rose">L{lvl.levelNumber}</span>
                        <input
                          type="text"
                          value={renameValue}
                          onChange={(e) => setRenameValue(e.target.value)}
                          className="flex-1 rounded-xl bg-white/85 border border-white px-3 py-1 text-sm text-inkrose outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleRenameLevel(lvl.levelNumber)}
                          className="px-3 py-1 rounded-full bg-rose text-white text-xs font-semibold"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setRenamingLevelNum(null)}
                          className="px-2 py-1 text-xs text-inkrose/60"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <>
                        <div>
                          <span className="font-display text-base text-wine">
                            Level {lvl.levelNumber} — {lvl.name}
                          </span>
                          <span className="ml-2 text-xs text-inkrose/60">({count} questions)</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setRenamingLevelNum(lvl.levelNumber);
                            setRenameValue(lvl.name);
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white/75 hover:bg-white text-wine text-xs font-semibold"
                        >
                          <Pencil size={12} /> Rename
                        </button>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Questions Panel */}
          <div className="glass-strong rounded-3xl shadow-glass p-6 border border-white/80">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <div className="flex items-center gap-3">
                <h2 className="font-display italic text-2xl text-wine">Questions</h2>
                <select
                  value={filterLevel}
                  onChange={(e) => setFilterLevel(e.target.value)}
                  className="rounded-full bg-white/75 border border-white px-3.5 py-1.5 text-xs font-semibold text-wine outline-none"
                >
                  <option value="all">All Levels ({questions.length})</option>
                  {levels.map((l) => (
                    <option key={l.levelNumber} value={l.levelNumber}>
                      Level {l.levelNumber}: {l.name} ({poolFor(l.levelNumber).length})
                    </option>
                  ))}
                </select>
              </div>

              <GlassButton onClick={openAddQuestionModal} className="inline-flex items-center gap-1.5 text-xs py-2 px-4">
                <Plus size={14} /> Add Question
              </GlassButton>
            </div>

            <div className="flex flex-col gap-3 max-h-[60vh] overflow-y-auto pr-1">
              {filteredQuestions.map((q) => (
                <div
                  key={q.id}
                  className="glass rounded-2xl px-4 py-3.5 flex items-start justify-between gap-3"
                >
                  <div className="text-left">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-rose">
                        Level {q.level}
                      </span>
                      {q.category && (
                        <span className="text-[11px] text-inkrose/55">· {q.category}</span>
                      )}
                    </div>
                    <p className="font-display text-base text-wine">{q.question}</p>
                    <p className="text-xs text-inkrose/65 mt-1">
                      Answer: <strong className="text-wine">{q.answer}</strong>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openEditQuestionModal(q)}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white/75 hover:bg-white text-wine text-xs font-semibold shrink-0"
                  >
                    <Pencil size={12} /> Edit
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Question Modal */}
      <AnimatePresence>
        {questionModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs px-4"
            onClick={() => setQuestionModalOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              onClick={(e) => e.stopPropagation()}
              className="glass-strong rounded-3xl shadow-glass border border-white/80 p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-display italic text-2xl text-wine">
                  {editingQuestion ? "Edit Question" : "Add Question"}
                </h3>
                <button
                  type="button"
                  onClick={() => setQuestionModalOpen(false)}
                  className="text-inkrose/60 hover:text-inkrose p-1"
                  aria-label="Close"
                >
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleSaveQuestion} className="flex flex-col gap-4">
                <div>
                  <label className="text-xs uppercase tracking-widest text-rose font-semibold block mb-1">
                    Question
                  </label>
                  <input
                    type="text"
                    value={qText}
                    onChange={(e) => setQText(e.target.value)}
                    required
                    placeholder="Who fell asleep first on our trip?"
                    className="w-full rounded-2xl bg-white/70 border border-white px-4 py-2.5 text-sm text-inkrose outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs uppercase tracking-widest text-rose font-semibold block mb-1">
                      Level
                    </label>
                    <select
                      value={qLevel}
                      onChange={(e) => setQLevel(Number(e.target.value))}
                      className="w-full rounded-2xl bg-white/70 border border-white px-3 py-2.5 text-sm text-inkrose outline-none"
                    >
                      {levels.map((l) => (
                        <option key={l.levelNumber} value={l.levelNumber}>
                          Level {l.levelNumber}: {l.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs uppercase tracking-widest text-rose font-semibold block mb-1">
                      Category (optional)
                    </label>
                    <input
                      type="text"
                      value={qCategory}
                      onChange={(e) => setQCategory(e.target.value)}
                      placeholder="Memories"
                      className="w-full rounded-2xl bg-white/70 border border-white px-3 py-2.5 text-sm text-inkrose outline-none"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs uppercase tracking-widest text-rose font-semibold">
                      Options (select the correct answer)
                    </label>
                    <button
                      type="button"
                      onClick={() => setQOptions((prev) => [...prev, ""])}
                      className="text-xs text-rose font-semibold"
                    >
                      + Add option
                    </button>
                  </div>
                  <div className="flex flex-col gap-2">
                    {qOptions.map((opt, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          type="radio"
                          name="correctAnswer"
                          checked={qAnswerIndex === idx}
                          onChange={() => setQAnswerIndex(idx)}
                          className="accent-rose"
                          aria-label={`Mark option ${idx + 1} as correct`}
                        />
                        <input
                          type="text"
                          value={opt}
                          onChange={(e) => {
                            const val = e.target.value;
                            setQOptions((prev) => prev.map((item, i) => (i === idx ? val : item)));
                          }}
                          placeholder={`Option ${idx + 1}`}
                          required={idx < 2}
                          className="flex-1 rounded-xl bg-white/70 border border-white px-3 py-2 text-sm text-inkrose outline-none"
                        />
                        {qOptions.length > 2 && (
                          <button
                            type="button"
                            onClick={() => {
                              setQOptions((prev) => prev.filter((_, i) => i !== idx));
                              if (qAnswerIndex >= idx && qAnswerIndex > 0) {
                                setQAnswerIndex((i) => Math.max(0, i - 1));
                              }
                            }}
                            className="text-xs text-inkrose/50 hover:text-rose px-1"
                            aria-label="Remove option"
                          >
                            ×
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs uppercase tracking-widest text-rose font-semibold block mb-1">
                      Correct Response
                    </label>
                    <input
                      type="text"
                      value={qCorrectResp}
                      onChange={(e) => setQCorrectResp(e.target.value)}
                      placeholder="You got it! ✨"
                      className="w-full rounded-2xl bg-white/70 border border-white px-3 py-2 text-sm text-inkrose outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs uppercase tracking-widest text-rose font-semibold block mb-1">
                      Wrong Response
                    </label>
                    <input
                      type="text"
                      value={qWrongResp}
                      onChange={(e) => setQWrongResp(e.target.value)}
                      placeholder="Not quite! 👀"
                      className="w-full rounded-2xl bg-white/70 border border-white px-3 py-2 text-sm text-inkrose outline-none"
                    />
                  </div>
                </div>

                {qError && (
                  <p className="text-xs text-wine bg-blush/50 border border-rose/20 rounded-xl px-3 py-2">
                    {qError}
                  </p>
                )}

                <div className="flex justify-end gap-3 mt-1">
                  <GlassButton type="button" variant="ghost" onClick={() => setQuestionModalOpen(false)}>
                    Cancel
                  </GlassButton>
                  <GlassButton type="submit" disabled={qSaving}>
                    {qSaving ? "Saving..." : "Save Question"}
                  </GlassButton>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
