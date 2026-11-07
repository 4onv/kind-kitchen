"use client";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ChefHat,
  Clock3,
  Heart,
  Home,
  Leaf,
  Pause,
  Play,
  RotateCcw,
  Settings2,
  Sparkles,
  Users,
  Volume2,
  X,
} from "lucide-react";
import { demoRecipe, terms, type Recipe, type Term } from "../lib/recipe";
import { recipeSchema } from "../lib/recipe-schema";
import FoodArt from "../components/food-art";
type View = "kitchen" | "words" | "facilitator" | "cook" | "done";
const foodIcons = ["🫘", "🫓", "🥣", "🥕", "🥬", "🍋"];

export default function Kitchen() {
  const [view, setView] = useState<View>("kitchen"),
    [recipe, setRecipe] = useState<Recipe>(demoRecipe),
    [step, setStep] = useState(0),
    [started, setStarted] = useState(false),
    [checked, setChecked] = useState<string[]>([]),
    [completed, setCompleted] = useState(0);
  const [modal, setModal] = useState<Term | "settings" | "help" | null>(null),
    [large, setLarge] = useState(false),
    [slow, setSlow] = useState(true),
    [autoRead, setAutoRead] = useState(false),
    [speaking, setSpeaking] = useState(false),
    [notice, setNotice] = useState("");
  const [remaining, setRemaining] = useState(20),
    [deadline, setDeadline] = useState<number | null>(null),
    [query, setQuery] = useState(""),
    [source, setSource] = useState(""),
    [draft, setDraft] = useState<Recipe | null>(null),
    [example, setExample] = useState(false),
    [reviewed, setReviewed] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [hydrated, setHydrated] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null),
    heading = useRef<HTMLHeadingElement>(null);
  const current = recipe.steps[step];
  useEffect(() => {
    try {
      const s = JSON.parse(localStorage.getItem("kind-kitchen-v1") || "null");
      if (s) {
        const r = recipeSchema.safeParse(s.recipe);
        if (r.success) {
          setRecipe(r.data);
          setStep(
            Math.max(
              0,
              Math.min(
                Number.isInteger(s.step) ? s.step : 0,
                r.data.steps.length - 1,
              ),
            ),
          );
          setStarted(s.started === true);
        }
        setChecked(
          Array.isArray(s.checked)
            ? s.checked.filter((v: unknown) => typeof v === "string")
            : [],
        );
        setCompleted(
          Number.isInteger(s.completed) && s.completed >= 0 ? s.completed : 0,
        );
        setLarge(s.large === true);
      }
    } catch {}
    setHydrated(true);
    return () => window.speechSynthesis?.cancel();
  }, []);
  useEffect(() => {
    if (hydrated)
      try {
        localStorage.setItem(
          "kind-kitchen-v1",
          JSON.stringify({ recipe, step, started, checked, completed, large }),
        );
      } catch {}
  }, [recipe, step, started, checked, completed, large, hydrated]);
  useEffect(() => {
    if (modal) dialog.current?.showModal();
    else dialog.current?.close();
  }, [modal]);
  useEffect(() => {
    if (deadline === null) return;
    const tick = () => {
      const n = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setRemaining(n);
      if (n === 0) {
        setDeadline(null);
        setNotice("Timer finished. Continue when you are ready.");
      }
    };
    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [deadline]);
  useEffect(() => {
    setDeadline(null);
    setRemaining(current.timerSeconds || 0);
    window.speechSynthesis?.cancel();
    setSpeaking(false);
    if (view === "cook") {
      heading.current?.focus();
      if (autoRead) speak(`${current.title}. ${current.instruction}`);
    }
  }, [step, view, recipe.id]);
  function speak(text: string) {
    if (!("speechSynthesis" in window)) {
      setNotice(
        "Read-aloud is unavailable in this browser. All instructions are shown on screen.",
      );
      return;
    }
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "en-CA";
    u.rate = slow ? 0.82 : 1;
    u.onend = () => setSpeaking(false);
    u.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(u);
  }
  function go(v: View) {
    setNotice("");
    setView(v);
  }
  function start() {
    setStarted(true);
    go("cook");
  }
  function reset() {
    setStep(0);
    setStarted(false);
    setChecked([]);
    go("kitchen");
  }
  function toggle(name: string) {
    setChecked((a) =>
      a.includes(name) ? a.filter((x) => x !== name) : [...a, name],
    );
  }
  async function generate() {
    setBusy(true);
    setError("");
    setDraft(null);
    setReviewed(false);
    setExample(false);
    try {
      const res = await fetch("/api/adapt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ source }),
      });
      const b = (await res.json()) as { error?: string; recipe?: unknown };
      if (!res.ok)
        throw Error(b.error || "Could not adapt the recipe. Please try again.");
      setDraft(recipeSchema.parse(b.recipe));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  }
  function approve() {
    if (!draft || !reviewed) return;
    setRecipe(draft);
    setStep(0);
    setChecked([]);
    setStarted(false);
    setDraft(null);
    go("kitchen");
    setNotice("Your reviewed recipe is ready. Saved on this device.");
  }
  function words(text: string) {
    return text
      .split(/\b(tablespoons?|colander|drain|rinse|mash|fold|spread)\b/gi)
      .map((p, i) => {
        const t = terms.find(
          (t) => t.id === p.toLowerCase().replace(/tablespoons$/, "tablespoon"),
        );
        return t ? (
          <button
            key={i}
            className="word-inline"
            onClick={() => setModal(t)}
            aria-label={`Explain ${p}`}
          >
            {p}
          </button>
        ) : (
          p
        );
      });
  }
  return (
    <div className={`app-shell ${large ? "large-type" : ""}`}>
      <a href="#main" className="skip">
        Skip to content
      </a>
      <aside className="sidebar">
        <button
          className="brand"
          onClick={() => go("kitchen")}
          aria-label="Kind Kitchen home"
        >
          <span className="brand-icon">
            <ChefHat size={26} />
          </span>
          <span>
            kind<span className="brand-light">kitchen</span>
            <small>A little help. Your own way.</small>
          </span>
        </button>
        <div className="nav-label">YOUR SPACE</div>
        <nav aria-label="Main navigation">
          {(
            [
              { id: "kitchen", label: "My kitchen", Icon: Home },
              { id: "words", label: "Cooking words", Icon: BookOpen },
              { id: "facilitator", label: "For facilitators", Icon: Users },
            ] as const
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              className={`nav-item ${view === id || (id === "kitchen" && (view === "cook" || view === "done")) ? "selected" : ""}`}
              onClick={() => go(id)}
            >
              <Icon size={21} />
              {label}
            </button>
          ))}
        </nav>
        <div className="sidebar-note">
          <span className="sprout">✳</span>
          <p>
            A little practice.
            <br />A little more confidence.
          </p>
          <small>Every step is yours.</small>
        </div>
        <div className="sidebar-bottom">
          <button className="nav-item" onClick={() => setModal("settings")}>
            <Settings2 size={21} />
            Make it yours
          </button>
          <p>MADE FOR COMMUNIHACKS 2026</p>
        </div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <span>
            <i className="status-dot" />
            Your kitchen, your pace
          </span>
          <div className="top-actions">
            <button
              className="mobile-settings"
              onClick={() => setModal("settings")}
              aria-label="Reading and voice settings"
            >
              <Settings2 size={18} />
            </button>
            <button className="help-button" onClick={() => setModal("help")}>
              <Heart size={17} />
              Need a little help?
            </button>
          </div>
        </header>
        <main id="main" className="main-content">
          {notice && (
            <div className="notice" role="status">
              {notice}
              <button
                aria-label="Dismiss message"
                onClick={() => setNotice("")}
              >
                <X size={18} />
              </button>
            </div>
          )}
          {view === "kitchen" && (
            <>
              <div className="page-heading">
                <div>
                  <p className="eyebrow">LET’S MAKE SOMETHING GOOD</p>
                  <h1>
                    A little confidence.
                    <br />
                    <span>A delicious beginning.</span>
                  </h1>
                  <p className="intro">
                    Simple recipes. One clear step at a time. You’ve got this.
                  </p>
                </div>
                <div className="progress-stamp">
                  <span>
                    <Leaf size={25} />
                  </span>
                  <strong>
                    {completed
                      ? `${completed} recipe${completed === 1 ? "" : "s"} made`
                      : "A fresh start"}
                  </strong>
                  <small>
                    {completed
                      ? "Look what you can do"
                      : "Your cooking journey starts here"}
                  </small>
                </div>
              </div>
              <section className="recipe-card" aria-labelledby="recipe-title">
                <div className="recipe-copy">
                  <span className="pill">
                    <i />
                    TODAY’S LITTLE WIN
                  </span>
                  <h2 id="recipe-title">{recipe.title}</h2>
                  <p>{recipe.description}</p>
                  <div className="recipe-meta">
                    <span>
                      <Clock3 size={17} />
                      {recipe.minutes} minutes
                    </span>
                    <span>
                      <Users size={17} />
                      {recipe.servings} servings
                    </span>
                    {recipe.id === demoRecipe.id && (
                      <span>
                        <Leaf size={17} />
                        No stove needed
                      </span>
                    )}
                  </div>
                  <button className="primary start-button" onClick={start}>
                    {started
                      ? `Continue at step ${step + 1}`
                      : "Let’s make this"}
                    <ArrowRight size={21} />
                  </button>
                  <span className="microcopy">
                    {recipe.steps.length} small steps · Read-aloud available
                  </span>
                </div>
                <div className="recipe-visual">
                  {recipe.id === demoRecipe.id ? (
                    <FoodArt />
                  ) : (
                    <div className="custom-art">
                      <ChefHat size={110} />
                      <span>
                        Your recipe,
                        <br />
                        your next little win.
                      </span>
                    </div>
                  )}
                  <span className="art-note">
                    made by you <Heart size={15} />
                  </span>
                </div>
              </section>
              <section className="prep-section">
                <div className="section-heading">
                  <div>
                    <p className="eyebrow">A LITTLE PREP GOES A LONG WAY</p>
                    <h2>First, gather your ingredients</h2>
                  </div>
                  <span className="counter">
                    {
                      recipe.ingredients.filter((i) => checked.includes(i.name))
                        .length
                    }{" "}
                    of {recipe.ingredients.length} ready
                  </span>
                </div>
                <p className="subtext">
                  Tap each ingredient when you have it. No rush.
                </p>
                <div className="ingredient-grid">
                  {recipe.ingredients.map((item, i) => (
                    <button
                      key={i}
                      aria-pressed={checked.includes(item.name)}
                      className={`ingredient ${checked.includes(item.name) ? "gathered" : ""}`}
                      onClick={() => toggle(item.name)}
                    >
                      <span className="ingredient-emoji" aria-hidden="true">
                        {recipe.id === demoRecipe.id ? foodIcons[i] : "🥗"}
                      </span>
                      <span className="ingredient-text">
                        <strong>{item.name}</strong>
                        <small>{item.amount}</small>
                      </span>
                      <span className="checkbox" aria-hidden="true">
                        {checked.includes(item.name) && <Check size={14} />}
                      </span>
                    </button>
                  ))}
                </div>
              </section>
              <div className="bottom-grid">
                <section className="tools-card">
                  <ChefHat size={23} />
                  <div>
                    <h3>A few helpful tools</h3>
                    <p>{recipe.tools.join(" · ")}</p>
                  </div>
                </section>
                <section className="tip-card">
                  <Heart size={23} />
                  <div>
                    <h3>Your comfort comes first</h3>
                    <p>
                      Check ingredient labels for allergies before you start.
                      Ask someone you trust if you are unsure.
                    </p>
                  </div>
                </section>
              </div>
            </>
          )}
          {view === "cook" && (
            <>
              <div className="cook-top">
                <button className="text-button" onClick={() => go("kitchen")}>
                  <ArrowLeft size={18} />
                  Back to my kitchen
                </button>
                <span>{recipe.title}</span>
              </div>
              <div
                className="step-progress"
                aria-label={`Step ${step + 1} of ${recipe.steps.length}`}
              >
                {recipe.steps.map((_, i) => (
                  <span key={i} className={i <= step ? "filled" : ""} />
                ))}
              </div>
              <div className="cooking-layout">
                <section className="step-card">
                  <p className="eyebrow">
                    STEP {step + 1} OF {recipe.steps.length} · TAKE YOUR TIME
                  </p>
                  <h1 tabIndex={-1} ref={heading}>
                    {current.title}
                  </h1>
                  <p className="instruction">{words(current.instruction)}</p>
                  <button
                    className="listen-button"
                    onClick={() => {
                      if (speaking) {
                        window.speechSynthesis.cancel();
                        setSpeaking(false);
                      } else
                        speak(
                          `${current.title}. ${current.instruction}. ${current.tip}`,
                        );
                    }}
                  >
                    <Volume2 size={22} />
                    {speaking ? "Stop reading" : "Read this step to me"}
                  </button>
                  {current.timerSeconds && (
                    <div className="timer">
                      <div>
                        <Clock3 size={24} />
                        <strong aria-label={`${remaining} seconds remaining`}>
                          {Math.floor(remaining / 60)}:
                          {String(remaining % 60).padStart(2, "0")}
                        </strong>
                      </div>
                      <button
                        className="secondary"
                        onClick={() => {
                          if (deadline) setDeadline(null);
                          else {
                            const n = remaining || current.timerSeconds || 20;
                            setRemaining(n);
                            setDeadline(Date.now() + n * 1000);
                          }
                        }}
                      >
                        {deadline ? <Pause size={17} /> : <Play size={17} />}{" "}
                        {deadline
                          ? "Pause"
                          : remaining === 0
                            ? "Start again"
                            : "Start timer"}
                      </button>
                      <button
                        className="icon-button"
                        aria-label="Reset timer"
                        onClick={() => {
                          setDeadline(null);
                          setRemaining(current.timerSeconds || 0);
                        }}
                      >
                        <RotateCcw size={19} />
                      </button>
                    </div>
                  )}
                  <div className="step-tip">
                    <Heart size={20} />
                    <p>{current.tip}</p>
                  </div>
                  <div className="step-buttons">
                    <button
                      className="secondary"
                      disabled={step === 0}
                      onClick={() => setStep((s) => s - 1)}
                    >
                      <ArrowLeft size={19} />
                      Back
                    </button>
                    <button
                      className="primary"
                      onClick={() => {
                        setNotice("");
                        if (step === recipe.steps.length - 1) {
                          setCompleted((c) => c + 1);
                          setStep(0);
                          setStarted(false);
                          setChecked([]);
                          go("done");
                        } else setStep((s) => s + 1);
                      }}
                    >
                      {step === recipe.steps.length - 1
                        ? "I made it!"
                        : "Done, next step"}
                      <Check size={20} />
                    </button>
                  </div>
                </section>
                <aside className="step-aside">
                  <div className="step-illustration">
                    <span aria-hidden="true">{current.icon}</span>
                    <small>One small step. You’re doing great.</small>
                  </div>
                  <div className="word-help">
                    <h3>
                      <BookOpen size={20} />A word you’re unsure of?
                    </h3>
                    <p>Tap an underlined word to learn what it means.</p>
                    <div className="word-chips">
                      {(current.terms.length
                        ? current.terms
                        : ["colander", "tablespoon"]
                      ).map((id) => {
                        const t = terms.find((t) => t.id === id);
                        return (
                          t && (
                            <button key={id} onClick={() => setModal(t)}>
                              {t.name}
                              <span>↗</span>
                            </button>
                          )
                        );
                      })}
                    </div>
                  </div>
                </aside>
              </div>
            </>
          )}
          {view === "done" && (
            <section className="completion">
              <span className="completion-icon">
                <Check size={42} />
              </span>
              <p className="eyebrow">LOOK WHAT YOU MADE</p>
              <h1>
                A meal. A new skill.
                <br />
                <span>A little more confidence.</span>
              </h1>
              <p>
                You made {recipe.title.toLowerCase()}.<br />
                Take a moment to enjoy it. This one is yours.
              </p>
              <div className="completion-art">
                {recipe.id === demoRecipe.id ? (
                  <FoodArt />
                ) : (
                  <ChefHat size={120} />
                )}
              </div>
              <button className="primary" onClick={reset}>
                Back to my kitchen
                <ArrowRight size={20} />
              </button>
            </section>
          )}
          {view === "words" && (
            <>
              <p className="eyebrow">GOOD FOOD STARTS WITH UNDERSTANDING</p>
              <h1>Small words, made simple.</h1>
              <p className="intro">
                A little cooking know-how, whenever you need it.
              </p>
              <label className="search-label">
                Find a cooking word
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Try “mash” or “tablespoon”"
                />
              </label>
              <div className="dictionary-grid">
                {terms
                  .filter((t) =>
                    (t.name + " " + t.meaning)
                      .toLowerCase()
                      .includes(query.toLowerCase()),
                  )
                  .map((t) => (
                    <button
                      className="dictionary-card"
                      key={t.id}
                      onClick={() => setModal(t)}
                    >
                      <span aria-hidden="true">{t.emoji}</span>
                      <h2>{t.name}</h2>
                      <p>{t.meaning}</p>
                      <small>
                        See a helpful tip <ArrowRight size={16} />
                      </small>
                    </button>
                  ))}
              </div>
              {!terms.some((t) =>
                (t.name + " " + t.meaning)
                  .toLowerCase()
                  .includes(query.toLowerCase()),
              ) && (
                <p>
                  No matching words yet. Try a shorter word, or ask someone you
                  trust.
                </p>
              )}
            </>
          )}
          {view === "facilitator" && (
            <>
              <p className="eyebrow">A LITTLE SUPPORT BEHIND THE SCENES</p>
              <h1>Make a recipe easier to follow.</h1>
              <p className="intro">
                Draft clear steps with Gemini. Check every detail before
                sharing.
              </p>
              <div className="facilitator-grid">
                <section className="panel">
                  <h2>
                    <Sparkles size={23} />
                    Your original recipe
                  </h2>
                  <label htmlFor="recipe-source">
                    Include ingredients, quantities, and instructions.
                  </label>
                  <textarea
                    id="recipe-source"
                    maxLength={12000}
                    rows={10}
                    value={source}
                    onChange={(e) => setSource(e.target.value)}
                    placeholder="Paste a recipe you have permission to use…"
                  />
                  <p className="subtext">
                    Recipe text is sent to Google Gemini when you choose Adapt.
                    Leave out personal information.
                  </p>
                  <button
                    className="primary"
                    disabled={busy || source.trim().length < 30}
                    onClick={generate}
                  >
                    <Sparkles size={19} />
                    {busy ? "Making a draft…" : "Adapt with Gemini"}
                  </button>
                  {error && (
                    <p role="alert" className="error">
                      {error}
                    </p>
                  )}
                  <div className="demo-box">
                    <strong>Try the review flow</strong>
                    <p>
                      No API key needed. Open a prepared example to explore
                      reviewing and adding a recipe.
                    </p>
                    <button
                      className="secondary"
                      disabled={busy}
                      onClick={() => {
                        setDraft({ ...demoRecipe });
                        setExample(true);
                        setReviewed(false);
                        setError("");
                      }}
                    >
                      Open example draft
                      <ArrowRight size={17} />
                    </button>
                  </div>
                </section>
                <section className="panel draft-panel">
                  <h2>Review before cooking</h2>
                  {!draft ? (
                    <div className="empty-state">
                      <BookOpen size={46} />
                      <h3>A thoughtful check makes all the difference.</h3>
                      <p>
                        Your draft will appear here. Check quantities,
                        allergens, safety reminders, and the order of the steps.
                      </p>
                    </div>
                  ) : (
                    <>
                      <span className="draft-badge">
                        {example
                          ? "PREPARED EXAMPLE · NOT AI GENERATED"
                          : "GEMINI DRAFT · NEEDS YOUR REVIEW"}
                      </span>
                      <h3>{draft.title}</h3>
                      <p>{draft.description}</p>
                      <p>
                        {draft.minutes} minutes · {draft.servings} servings
                      </p>
                      <ul>
                        {draft.ingredients.map((i, n) => (
                          <li key={n}>
                            {i.amount} {i.name}
                          </li>
                        ))}
                      </ul>
                      <p>
                        <strong>Tools:</strong> {draft.tools.join(", ")}
                      </p>
                      <ol className="draft-steps">
                        {draft.steps.map((s, i) => (
                          <li key={i}>
                            <strong>{s.title}</strong>
                            <p>{s.instruction}</p>
                            <small>
                              {s.tip}
                              {s.timerSeconds
                                ? ` · Timer: ${s.timerSeconds} seconds`
                                : ""}
                            </small>
                          </li>
                        ))}
                      </ol>
                      <label className="review-checkbox">
                        <input
                          type="checkbox"
                          checked={reviewed}
                          onChange={(e) => setReviewed(e.target.checked)}
                        />
                        <span>
                          I checked every step, quantity, ingredient, and safety
                          reminder against the original recipe.
                        </span>
                      </label>
                      <button
                        className="primary"
                        disabled={!reviewed}
                        onClick={approve}
                      >
                        Approve for my kitchen
                        <Check size={18} />
                      </button>
                      <p className="subtext">
                        Replaces the recipe on this device. This prototype does
                        not share recipes between accounts.
                      </p>
                    </>
                  )}
                </section>
              </div>
            </>
          )}
          <footer>
            <span>Made with care, for a little more independence.</span>
            <span>Kind Kitchen · First prototype</span>
          </footer>
        </main>
      </div>
      <dialog
        ref={dialog}
        className="modal"
        onCancel={() => setModal(null)}
        onClose={() => setModal(null)}
        onClick={(e) => {
          if (e.target === e.currentTarget) setModal(null);
        }}
        aria-labelledby="modal-title"
      >
        <button
          className="modal-close icon-button"
          onClick={() => setModal(null)}
          aria-label="Close dialog"
        >
          <X />
        </button>
        {modal === "settings" ? (
          <>
            <p className="eyebrow">YOUR KITCHEN, YOUR WAY</p>
            <h2 id="modal-title">Make yourself comfortable.</h2>
            {[
              {
                label: "Larger text",
                help: "A little more room to read.",
                value: large,
                set: setLarge,
              },
              {
                label: "Slower narration",
                help: "Take instructions at your pace.",
                value: slow,
                set: setSlow,
              },
              {
                label: "Read new steps aloud",
                help: "Start narration when you move to a new step.",
                value: autoRead,
                set: setAutoRead,
              },
            ].map((s) => (
              <label className="setting" key={s.label}>
                <span>
                  <strong>{s.label}</strong>
                  <small>{s.help}</small>
                </span>
                <input
                  type="checkbox"
                  checked={s.value}
                  onChange={(e) => s.set(e.target.checked)}
                />
              </label>
            ))}
            <button
              className="secondary"
              onClick={() =>
                speak("Welcome to your kitchen. One clear step at a time.")
              }
            >
              <Volume2 size={18} />
              Try the voice
            </button>
          </>
        ) : modal === "help" ? (
          <>
            <span className="modal-emoji">💚</span>
            <h2 id="modal-title">A little help is always okay.</h2>
            <p>
              Read each step, or use “Read this step to me.” Tap underlined
              cooking words to learn what they mean.
            </p>
            <p>
              You can go back, take a break, or ask a person you trust to join
              you. If something feels unsafe, stop and ask for help.
            </p>
            <button className="primary" onClick={() => setModal(null)}>
              Got it
              <Check size={18} />
            </button>
          </>
        ) : (
          modal && (
            <>
              <span className="modal-emoji" aria-hidden="true">
                {modal.emoji}
              </span>
              <p className="eyebrow">COOKING WORDS</p>
              <h2 id="modal-title">{modal.name}</h2>
              <p className="definition">{modal.meaning}</p>
              <div className="step-tip">
                <Leaf size={20} />
                <p>{modal.tip}</p>
              </div>
              <button
                className="listen-button"
                onClick={() =>
                  speak(`${modal.name}. ${modal.meaning}. ${modal.tip}`)
                }
              >
                <Volume2 size={21} />
                Read this to me
              </button>
            </>
          )
        )}
      </dialog>
    </div>
  );
}
