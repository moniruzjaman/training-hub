import { useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  CalendarDays,
  Download,
  Languages,
  Plus,
  Search,
  Upload,
  Users,
  X,
  Play,
  Printer,
  Bookmark,
  ExternalLink,
} from "lucide-react";
import seedResources from "../content/resources.json";
import type {
  Resource,
  TrainingSession,
  AgendaItem,
  UploadedAttachment,
} from "./types";
import {
  exportSessions,
  importSessions,
  loadSessions,
  saveSessions,
} from "./lib/storage";
import { filterResources } from "./lib/search";
import { formatFileSize } from "./lib/format";
import {
  saveAttachment,
  deleteAttachment,
  saveAttachmentViaPython,
  pythonBackendAvailable,
  deleteAttachmentViaPython,
} from "./lib/attachments";
import AttachmentViewer from "./components/AttachmentViewer";
import SafeQr from "./components/SafeQr";
import LessonStudio from "./components/LessonStudio";

const KEY_RES = "training-hub:custom-resources:v1",
  KEY_BOOK = "training-hub:bookmarks:v1";
const uid = () => crypto.randomUUID();
const readLocal = <T,>(key: string, fallback: T): T => {
  try {
    return JSON.parse(localStorage.getItem(key) || "null") ?? fallback;
  } catch {
    return fallback;
  }
};
type SharedLesson = {
  id: string; title: string; summary: string; language: string; outcomes: string[];
  body: string; takeaways: string[]; activity: string; question: string;
  choices: string[]; answerIndex: number; explanation: string; sourceTitle: string; sourceUrl: string;
};
type SharedPayload = {
  schema: 1;
  session: TrainingSession;
  resources: Resource[];
  lessons: SharedLesson[];
};
const readSharedPayload = (): SharedPayload | null => {
  try {
    const raw = new URLSearchParams(window.location.hash.slice(1)).get(
      "session",
    );
    if (!raw) return null;
    const p = JSON.parse(raw);
    if (p.schema !== 1 || !p.session?.title) return null;
    return {
      schema: 1,
      session: { ...p.session, trainer_notes: "" },
      resources: Array.isArray(p.resources) ? p.resources : [],
      lessons: Array.isArray(p.lessons) ? p.lessons : [],
    };
  } catch {
    return null;
  }
};
const initialResources = () => [
  ...(seedResources as Resource[]),
  ...readLocal<Resource[]>(KEY_RES, []),
];
const localDate = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
};
const blankSession = (): TrainingSession => ({
  session_id: uid(),
  title: "",
  subject: "",
  description: "",
  objectives: [""],
  audience: "",
  language: "বাংলা",
  date: localDate(),
  duration: 60,
  venue: "",
  agenda: [
    {
      id: uid(),
      title: "স্বাগত ও প্রেক্ষাপট / Welcome & context",
      minutes: 5,
      kind: "Learning",
    },
    {
      id: uid(),
      title: "উদ্দেশ্য ও প্রত্যাশা / Objectives",
      minutes: 5,
      kind: "Discussion",
    },
    {
      id: uid(),
      title: "মূল বিষয়বস্তু / Core learning",
      minutes: 25,
      kind: "Learning",
    },
    {
      id: uid(),
      title: "অনুশীলন / Practical activity",
      minutes: 15,
      kind: "Activity",
    },
    {
      id: uid(),
      title: "মূল্যায়ন ও সমাপনী / Review & closing",
      minutes: 10,
      kind: "Discussion",
    },
  ],
  resource_ids: [],
  attachments: [],
  trainer_notes: "",
  updated_at: new Date().toISOString(),
});
type Mode = "home" | "trainer" | "learner" | "editor" | "present" | "lesson";
export default function App() {
  const [installEvent, setInstallEvent] = useState<
    | (Event & {
        prompt: () => Promise<void>;
        userChoice: Promise<{ outcome: string }>;
      })
    | null
  >(null);
  useEffect(() => {
    const handler = (event: Event) => {
      event.preventDefault();
      setInstallEvent(
        event as Event & {
          prompt: () => Promise<void>;
          userChoice: Promise<{ outcome: string }>;
        },
      );
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);
  const [sharedPayload, setSharedPayload] = useState<SharedPayload | null>(
    readSharedPayload,
  );
  const [mode, setMode] = useState<Mode>(sharedPayload ? "present" : "home"),
    [sessions, setSessions] = useState<TrainingSession[]>(loadSessions),
    [session, setSession] = useState<TrainingSession>(
      sharedPayload?.session ?? blankSession(),
    );
  const [resources, setResources] = useState<Resource[]>(() => [
      ...initialResources(),
      ...(sharedPayload?.resources ?? []),
    ]),
    [query, setQuery] = useState(""),
    [subject, setSubject] = useState("All"),
    [type, setType] = useState("All");
  // Opening a session share link while the app is already loaded only changes
  // the URL hash; re-read the payload so present mode updates without a reload.
  useEffect(() => {
    const onHashChange = () => {
      const next = readSharedPayload();
      setSharedPayload(next);
      if (next) {
        setSession(next.session);
        setMode("present");
      }
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);
  const [lang, setLang] = useState<"bn" | "en">("bn"),
    [saved, setSaved] = useState<string[]>(() => readLocal(KEY_BOOK, [])),
    [showAdd, setShowAdd] = useState(false),
    [showQr, setShowQr] = useState(false),
    [activeAgenda, setActiveAgenda] = useState(0),
    [isFullscreen, setIsFullscreen] = useState(false);
  const [newResource, setNewResource] = useState({
    title: "",
    url: "",
    subject: "",
    type: "Guide",
    summary: "",
    language: "Bengali and English",
  });
  const fileRef = useRef<HTMLInputElement>(null),
    attachmentRef = useRef<HTMLInputElement>(null),
    presentationRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const onChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);
  useEffect(() => {
    setActiveAgenda(0);
  }, [session.session_id]);
  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await presentationRef.current?.requestFullscreen();
    } catch {
      alert("Full-screen mode is not available in this browser.");
    }
  };
  const t = (bn: string, en: string) => (lang === "bn" ? bn : en);
  const persist = (next: TrainingSession[]) => {
    setSessions(next);
    saveSessions(next);
  };
  const update = (patch: Partial<TrainingSession>) =>
    setSession((s) => ({
      ...s,
      ...patch,
      updated_at: new Date().toISOString(),
    }));
  const results = useMemo(
    () => filterResources(resources, query, subject, type),
    [resources, query, subject, type],
  );
  const save = () => {
    if (!session.title.trim())
      return alert(t("সেশনের শিরোনাম লিখুন।", "Please enter a session title."));
    persist([
      session,
      ...sessions.filter((s) => s.session_id !== session.session_id),
    ]);
    setMode("trainer");
  };
  const addAgenda = () =>
    update({
      agenda: [
        ...session.agenda,
        { id: uid(), title: "", minutes: 10, kind: "Activity" },
      ],
    });
  const patchAgenda = (id: string, p: Partial<AgendaItem>) =>
    update({
      agenda: session.agenda.map((a) => (a.id === id ? { ...a, ...p } : a)),
    });
  const toggleResource = (id: string) =>
    update({
      resource_ids: session.resource_ids.includes(id)
        ? session.resource_ids.filter((x) => x !== id)
        : [...session.resource_ids, id],
    });
  const toggleBookmark = (id: string) => {
    const next = saved.includes(id)
      ? saved.filter((x) => x !== id)
      : [...saved, id];
    setSaved(next);
    localStorage.setItem(KEY_BOOK, JSON.stringify(next));
  };
  const addResource = () => {
    if (!newResource.title.trim() || !newResource.subject.trim())
      return alert("Please enter a title and subject.");
    if (newResource.url && !/^https?:\/\//i.test(newResource.url))
      return alert("Use a full http:// or https:// URL.");
    const r: Resource = {
      id: uid(),
      title: newResource.title,
      summary: newResource.summary,
      subject: newResource.subject,
      topics: [],
      keywords: newResource.title.toLocaleLowerCase().split(/\s+/),
      content_type: newResource.type,
      language: newResource.language,
      audiences: ["General"],
      learning_level: "Unspecified",
      estimated_minutes: 0,
      content_url: newResource.url,
      source_title: "User provided",
      source_url: newResource.url,
      review_status: "User provided",
    };
    const next = [r, ...resources];
    setResources(next);
    localStorage.setItem(
      KEY_RES,
      JSON.stringify(
        next.filter(
          (x) => !(seedResources as Resource[]).some((s) => s.id === x.id),
        ),
      ),
    );
    setNewResource({
      title: "",
      url: "",
      subject: "",
      type: "Guide",
      summary: "",
      language: "Bengali and English",
    });
    setShowAdd(false);
  };
  const importFile = async (file?: File) => {
    if (!file) return;
    try {
      persist(await importSessions(file));
    } catch {
      alert("Could not import this backup file.");
    }
  };
  const addAttachments = async (files: FileList | null) => {
    if (!files?.length) return;
    const accepted: File[] = [];
    for (const file of Array.from(files)) {
      const name = file.name.toLowerCase();
      if (!name.endsWith(".pdf") && !name.endsWith(".pptx")) {
        alert(
          file.name +
            ": only PDF and PowerPoint (.pptx) files are supported. Save legacy .ppt files as .pptx first.",
        );
        continue;
      }
      if (file.size > 25 * 1024 * 1024) {
        alert(file.name + ": maximum file size is 25 MB.");
        continue;
      }
      accepted.push(file);
    }
    if (attachmentRef.current) attachmentRef.current.value = "";
    if (!accepted.length) return;
    const added: UploadedAttachment[] = [];
    const usePython = await pythonBackendAvailable();
    for (const file of accepted) {
      if (usePython) {
        try {
          added.push(await saveAttachmentViaPython(file));
          continue;
        } catch {
          /* Python processing unavailable for this file; keep it locally instead */
        }
      }
      try {
        added.push(await saveAttachment(file));
      } catch {
        alert("Could not save the file. Check available device storage.");
      }
    }
    if (added.length)
      update({ attachments: [...(session.attachments ?? []), ...added] });
  };
  const removeAttachment = async (id: string) => {
    const target = (session.attachments ?? []).find((a) => a.id === id);
    if (target?.processed_by === "python") await deleteAttachmentViaPython(id);
    else {
      try {
        await deleteAttachment(id);
      } catch {}
    }
    update({
      attachments: (session.attachments ?? []).filter((a) => a.id !== id),
    });
  };
  const sessionShareUrl = () => {
    const publicCopy = {
      ...session,
      trainer_notes: "",
      attachments: (session.attachments ?? []).map(
        ({ id, name, type, size, processed_by, slide_count }) => ({
          id,
          name,
          type,
          size,
          processed_by,
          slide_count,
        }),
      ),
    };
    const storedLessons = readLocal<SharedLesson[]>("training-hub:lessons:v1", []);
    const payload = {
      schema: 1,
      session: publicCopy,
      resources: session.resource_ids.map(resourceById).filter(Boolean),
      lessons: storedLessons.filter((lesson) => (session.lesson_ids ?? []).includes(lesson.id)),
    };
    return (
      window.location.origin +
      window.location.pathname +
      "#session=" +
      encodeURIComponent(JSON.stringify(payload))
    );
  };
  const printSession = () => window.print();
  const shareSession = async () => {
    const url = sessionShareUrl();
    try {
      await navigator.clipboard.writeText(url);
      alert("Session link copied. Trainer notes are not included.");
    } catch {
      window.prompt(
        "Copy this session link. Trainer notes are not included:",
        url,
      );
    }
  };
  const resourceById = (id: string) => resources.find((r) => r.id === id);
  return (
    <div className="app-shell">
      <header className="topbar">
        <button
          className="brand"
          onClick={() => {
            window.history.replaceState(
              null,
              "",
              window.location.pathname + window.location.search,
            );
            setMode("home");
          }}
        >
          <span className="brand-mark">TH</span>
          <span>
            <b>Training Hub</b>
            <small>শিখি · শেখাই · এগিয়ে যাই</small>
          </span>
        </button>
        <div className="top-actions">
          {installEvent && (
            <button
              className="install-button"
              onClick={async () => {
                await installEvent.prompt();
                await installEvent.userChoice;
                setInstallEvent(null);
              }}
            >
              Install app
            </button>
          )}
          <button
            className="ghost"
            onClick={() => setLang(lang === "bn" ? "en" : "bn")}
          >
            <Languages size={17} />
            {lang === "bn" ? "English" : "বাংলা"}
          </button>
          <span className="local-pill">
            ● {t("ডিভাইসে সংরক্ষিত", "Saved on device")}
          </span>
        </div>
      </header>
      <main>
        {mode === "home" && (
          <>
            <section className="hero">
              <div className="eyebrow">
                {t(
                  "সবার জন্য শেখা ও প্রশিক্ষণ",
                  "LEARNING & TRAINING FOR EVERYONE",
                )}
              </div>
              <h1>
                {t(
                  "আপনার বিষয়, আপনার প্রশিক্ষণ।",
                  "Your subject. Your training.",
                )}
              </h1>
              <p>
                {t(
                  "যেকোনো বিষয়ে প্রশিক্ষণ তৈরি করুন, আবার নিজের প্রয়োজনের উপকরণও খুঁজে নিন।",
                  "Create a training session on any subject, or independently find the learning content you need.",
                )}
              </p>
              <div className="hero-actions">
                <button
                  className="primary"
                  onClick={() => {
                    setSession(blankSession());
                    setMode("editor");
                  }}
                >
                  <Plus size={18} />
                  {t("নতুন প্রশিক্ষণ তৈরি", "Create a session")}
                </button>
                <button
                  className="secondary"
                  onClick={() => setMode("learner")}
                >
                  <Search size={18} />
                  {t("শেখার উপকরণ খুঁজুন", "Find learning content")}
                </button>
              </div>
            </section>
            <section className="mode-grid">
              <button className="mode-card" onClick={() => setMode("trainer")}>
                <span className="icon-tile">
                  <Users />
                </span>
                <h2>Trainer Mode</h2>
                <p>
                  {t(
                    "সেশন পরিকল্পনা, আলোচ্যসূচি, উপকরণ ও কার্যক্রম সাজান।",
                    "Plan sessions, agendas, resources and activities.",
                  )}
                </p>
                <b>{t("সেশন পরিচালনা করুন →", "Manage sessions →")}</b>
              </button>
              <button className="mode-card" onClick={() => setMode("learner")}>
                <span className="icon-tile blue">
                  <BookOpen />
                </span>
                <h2>Learner Mode</h2>
                <p>
                  {t(
                    "সেশনের বাইরে থেকেও বিষয়ভিত্তিক উপকরণ খুঁজুন।",
                    "Discover learning content independently of a session.",
                  )}
                </p>
                <b>{t("লাইব্রেরি দেখুন →", "Explore library →")}</b>
              </button>
            </section>
            <section className="section-head">
              <span className="eyebrow">GET STARTED</span>
              <h2>
                {t(
                  "বিষয় নির্দিষ্ট নয়—আপনার প্রয়োজনই মূল",
                  "No fixed subject. Start with your need.",
                )}
              </h2>
            </section>
            <div className="subject-chips">
              {[
                "যোগাযোগ",
                "ডিজিটাল দক্ষতা",
                "নেতৃত্ব",
                "জনসেবা",
                "কৃষি ও উদ্যানতত্ত্ব",
                "উদ্যোক্তা উন্নয়ন",
              ].map((x) => (
                <button
                  key={x}
                  onClick={() => {
                    setQuery(x);
                    setMode("learner");
                  }}
                >
                  {x}
                </button>
              ))}
            </div>
          </>
        )}
        {mode === "trainer" && (
          <>
            <div className="page-head">
              <div>
                <button className="back" onClick={() => setMode("home")}>
                  ← Home
                </button>
                <h1>{t("আপনার প্রশিক্ষণ সেশন", "Your training sessions")}</h1>
                <p>
                  {t(
                    "যেকোনো বিষয়ের সেশন তৈরি ও পরিচালনা করুন।",
                    "Create and manage sessions on any subject.",
                  )}
                </p>
              </div>
              <button
                className="primary"
                onClick={() => {
                  setSession(blankSession());
                  setMode("editor");
                }}
              >
                <Plus size={17} /> {t("নতুন সেশন", "New session")}
              </button>
            </div>
            <div className="toolbar">
              <button
                className="secondary"
                onClick={() => exportSessions(sessions)}
              >
                <Download size={16} /> Export backups
              </button>
              <button
                className="secondary"
                onClick={() => fileRef.current?.click()}
              >
                <Upload size={16} /> Import
              </button>
              <input
                ref={fileRef}
                hidden
                type="file"
                accept="application/json"
                onChange={(e) => importFile(e.target.files?.[0])}
              />
            </div>
            {sessions.length === 0 ? (
              <div className="empty">
                <CalendarDays />
                <h3>{t("এখনও কোনো সেশন নেই", "No sessions yet")}</h3>
                <p>
                  {t(
                    "নতুন সেশন তৈরি করে শুরু করুন।",
                    "Create a session to get started.",
                  )}
                </p>
              </div>
            ) : (
              <div className="session-list">
                {sessions.map((s) => (
                  <article className="session-card" key={s.session_id}>
                    <div>
                      <span className="eyebrow">{s.subject || "General"}</span>
                      <h3>{s.title}</h3>
                      <p>
                        {s.date} · {s.duration} min · {s.audience || "General"}
                      </p>
                    </div>
                    <div className="inline-actions">
                      <button
                        className="secondary"
                        onClick={() => {
                          setSession(s);
                          setMode("editor");
                        }}
                      >
                        Edit
                      </button>
                      <button
                        className="primary"
                        onClick={() => {
                          setSession(s);
                          setMode("present");
                        }}
                      >
                        <Play size={15} /> Present
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </>
        )}
        {mode === "editor" && (
          <>
            <div className="page-head">
              <div>
                <button className="back" onClick={() => setMode("trainer")}>
                  ← Sessions
                </button>
                <h1>{t("সেশন পরিকল্পনা", "Plan your session")}</h1>
                <p>
                  {t(
                    "বিষয় ও অংশগ্রহণকারী আপনি নির্ধারণ করবেন।",
                    "You choose the subject and audience.",
                  )}
                </p>
              </div>
              <div className="inline-actions">
                <button className="secondary" onClick={() => setMode("lesson")}>
                  <BookOpen size={16} /> Build lesson ({session.lesson_ids?.length ?? 0})
                </button>
                <button className="primary" onClick={save}>Save session</button>
              </div>
            </div>
            <section className="lesson-launch panel">
              <div>
                <h2>Lesson builder</h2>
                <p className="muted">Create structured learning content with outcomes, key takeaways, practical activities, a knowledge check, source details and browser read-aloud.</p>
              </div>
              <button className="secondary" onClick={() => setMode("lesson")}><BookOpen size={16}/> Open Lesson Studio</button>
            </section>
            <section className="editor-grid">
              <div className="panel">
                <h2>{t("সেশনের বিবরণ", "Session details")}</h2>
                <label>
                  Title
                  <input
                    value={session.title}
                    onChange={(e) => update({ title: e.target.value })}
                    placeholder="e.g. Digital skills for field staff"
                  />
                </label>
                <label>
                  Subject
                  <input
                    value={session.subject}
                    onChange={(e) => update({ subject: e.target.value })}
                    placeholder="Any topic"
                  />
                </label>
                <label>
                  Description
                  <textarea
                    value={session.description}
                    onChange={(e) => update({ description: e.target.value })}
                  />
                </label>
                <div className="two-col">
                  <label>
                    Audience
                    <input
                      value={session.audience}
                      onChange={(e) => update({ audience: e.target.value })}
                      placeholder="General / Staff / Students"
                    />
                  </label>
                  <label>
                    Date
                    <input
                      type="date"
                      value={session.date}
                      onChange={(e) => update({ date: e.target.value })}
                    />
                  </label>
                </div>
                <div className="two-col">
                  <label>
                    Duration (minutes)
                    <input
                      type="number"
                      min="5"
                      value={session.duration}
                      onChange={(e) =>
                        update({ duration: Number(e.target.value) })
                      }
                    />
                  </label>
                  <label>
                    Venue / online link
                    <input
                      value={session.venue}
                      onChange={(e) => update({ venue: e.target.value })}
                    />
                  </label>
                </div>
                <label>
                  Learning objectives
                  <textarea
                    value={session.objectives.join("\n")}
                    onChange={(e) =>
                      update({ objectives: e.target.value.split("\n") })
                    }
                  />
                </label>
                <label>
                  Private trainer notes
                  <textarea
                    value={session.trainer_notes}
                    onChange={(e) => update({ trainer_notes: e.target.value })}
                  />
                </label>
              </div>
              <div className="panel">
                <h2>Agenda</h2>
                {session.agenda.map((a, i) => (
                  <div className="agenda-row" key={a.id}>
                    <span>{i + 1}</span>
                    <input
                      value={a.title}
                      onChange={(e) =>
                        patchAgenda(a.id, { title: e.target.value })
                      }
                      placeholder="Agenda item"
                    />
                    <input
                      className="minutes"
                      type="number"
                      min="1"
                      value={a.minutes}
                      onChange={(e) =>
                        patchAgenda(a.id, { minutes: Number(e.target.value) })
                      }
                    />
                    <button
                      className="icon-button"
                      onClick={() =>
                        update({
                          agenda: session.agenda.filter((x) => x.id !== a.id),
                        })
                      }
                      aria-label="Remove agenda item"
                    >
                      <X size={16} />
                    </button>
                  </div>
                ))}
                <button className="secondary full" onClick={addAgenda}>
                  <Plus size={16} /> Add agenda item
                </button>
                <h2 className="subhead">Attach learning resources</h2>
                {resources.map((r) => (
                  <label className="resource-check" key={r.id}>
                    <input
                      type="checkbox"
                      checked={session.resource_ids.includes(r.id)}
                      onChange={() => toggleResource(r.id)}
                    />
                    <span>
                      <b>{lang === "bn" ? r.title_bn || r.title : r.title}</b>
                      <small>
                        {r.subject} · {r.review_status}
                      </small>
                    </span>
                  </label>
                ))}
                <h2 className="subhead">Uploaded presentation files</h2>
                <p className="muted">
                  Attach previous training decks and reference PDFs. When the
                  Python processing service is running, files are processed
                  server-side into presentation slides; otherwise they stay on
                  this device.
                </p>
                <input
                  ref={attachmentRef}
                  hidden
                  type="file"
                  accept=".pdf,.pptx,application/pdf,application/vnd.openxmlformats-officedocument.presentationml.presentation"
                  multiple
                  onChange={(e) => addAttachments(e.target.files)}
                />
                <button
                  className="secondary full"
                  onClick={() => attachmentRef.current?.click()}
                >
                  <Upload size={16} /> Upload PDF / PowerPoint
                </button>
                {(session.attachments ?? []).map((a) => (
                  <div className="uploaded-file" key={a.id}>
                    <span>
                      <b>{a.name}</b>
                      <small>
                        {formatFileSize(a.size)} ·{" "}
                        {a.processed_by === "python"
                          ? `Processed by Python service · ${a.slide_count ?? "?"} slides`
                          : "Stored on this device"}
                      </small>
                    </span>
                    <button
                      className="icon-button"
                      onClick={() => removeAttachment(a.id)}
                      aria-label="Remove attachment"
                    >
                      <X size={16} />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          </>
        )}
        {mode === "lesson" && (
          <LessonStudio
            uiLanguage={lang}
            sessionId={session.session_id}
            sessionTitle={session.title}
            onBack={() => setMode("editor")}
            onAttach={(id) => update({ lesson_ids: [...new Set([...(session.lesson_ids ?? []), id])] })}
          />
        )}
        {mode === "present" && (
          <>
            <div className="page-head no-print">
              <div>
                <button className="back" onClick={() => setMode("trainer")}>
                  ← Sessions
                </button>
                <span className="eyebrow">TRAINER PRESENTATION VIEW</span>
                <h1>{session.title}</h1>
                <p>
                  {session.subject} · {session.date} · {session.duration}{" "}
                  minutes · {session.audience}
                </p>
              </div>
              <div className="inline-actions">
                <button className="secondary" onClick={() => setShowQr(true)}>
                  ▦ Participant QR
                </button>
                <button className="secondary" onClick={shareSession}>
                  <Download size={16} /> Copy session link
                </button>
                <button className="secondary" onClick={toggleFullscreen}>
                  {isFullscreen ? "Exit full screen" : "Full screen"}
                </button>
                <button className="primary" onClick={printSession}>
                  <Printer size={16} /> Print
                </button>
              </div>
            </div>
            <section ref={presentationRef} className="presenter-stage">
              <div className="presenter-top">
                <span>TRAINER MODE · {session.title}</span>
                <div className="inline-actions no-print">
                  <button className="secondary" onClick={() => setShowQr(true)}>
                    ▦ Participant QR
                  </button>
                  <button className="secondary" onClick={toggleFullscreen}>
                    {isFullscreen ? "Exit full screen" : "⛶ Full screen"}
                  </button>
                </div>
              </div>
              <article className="presentation panel">
                <div className="presentation-progress">
                  <span>SESSION FLOW</span>
                  <b>
                    {session.agenda.length ? activeAgenda + 1 : 0} /{" "}
                    {session.agenda.length}
                  </b>
                </div>
                <div className="agenda-progress-track">
                  <span
                    style={{
                      width:
                        (session.agenda.length
                          ? ((activeAgenda + 1) / session.agenda.length) * 100
                          : 0) + "%",
                    }}
                  />
                </div>
                <h2>{t("শেখার উদ্দেশ্য", "Learning objectives")}</h2>
                <p>{session.description}</p>
                <ul>
                  {session.objectives.filter(Boolean).map((o, i) => (
                    <li key={i}>{o}</li>
                  ))}
                </ul>
                {sharedPayload?.lessons?.length ? (
                  <>
                    <h2>{t("পাঠ ও শেখার উপকরণ", "Lessons and learning materials")}</h2>
                    {sharedPayload.lessons.map((lesson) => (
                      <section className="shared-lesson" key={lesson.id}>
                        <h3>{lesson.title}</h3>
                        <button className="secondary no-print" onClick={() => { if (!("speechSynthesis" in window)) { alert("Read-aloud is not supported by this browser."); return; } const speech = new SpeechSynthesisUtterance([lesson.title, lesson.summary, lesson.body, ...lesson.takeaways, lesson.activity].filter(Boolean).join(". ")); speech.lang = lesson.language === "bn" ? "bn-BD" : "en-US"; window.speechSynthesis.cancel(); window.speechSynthesis.speak(speech); }}>Listen to lesson</button>
                        {lesson.summary && <p>{lesson.summary}</p>}
                        <h4>{t("শেখার বিষয়বস্তু", "Lesson content")}</h4>
                        <p className="lesson-body">{lesson.body}</p>
                        {lesson.takeaways.filter(Boolean).length > 0 && <>
                          <h4>{t("মূল শিক্ষা", "Key takeaways")}</h4>
                          <ul>{lesson.takeaways.filter(Boolean).map((item, i) => <li key={i}>{item}</li>)}</ul>
                        </>}
                        {lesson.activity && <><h4>{t("অনুশীলন", "Practice activity")}</h4><p>{lesson.activity}</p></>}
                        {lesson.question && <><h4>{t("জ্ঞান যাচাই", "Knowledge check")}</h4><p><b>{lesson.question}</b></p><ol>{lesson.choices.filter(Boolean).map((choice, i) => <li key={i}>{choice}</li>)}</ol><small>{t("প্রশিক্ষকের ব্যাখ্যা", "Trainer explanation")}: {lesson.explanation}</small></>}
                        {(lesson.sourceTitle || lesson.sourceUrl) && <p className="muted">{lesson.sourceTitle} {lesson.sourceUrl && <a href={lesson.sourceUrl} target="_blank" rel="noreferrer">{lesson.sourceUrl}</a>}</p>}
                      </section>
                    ))}
                  </>
                ) : null}
                <h2>{t("আলোচ্যসূচি", "Session agenda")}</h2>
                <ol className="presenter-agenda">
                  {session.agenda.map((a, i) => (
                    <li
                      key={a.id}
                      className={i === activeAgenda ? "active-agenda" : ""}
                    >
                      <button onClick={() => setActiveAgenda(i)}>
                        <span className="agenda-number">{i + 1}</span>
                        <b>{a.title || "Untitled item"}</b>
                        <span className="agenda-minutes">{a.minutes} min</span>
                      </button>
                    </li>
                  ))}
                </ol>
                <div className="agenda-step-controls no-print">
                  <button
                    className="secondary"
                    disabled={activeAgenda <= 0}
                    onClick={() => setActiveAgenda((x) => Math.max(0, x - 1))}
                  >
                    ← Previous section
                  </button>
                  <span>
                    {session.agenda[activeAgenda]?.title || "Session overview"}
                  </span>
                  <button
                    className="primary"
                    disabled={activeAgenda >= session.agenda.length - 1}
                    onClick={() =>
                      setActiveAgenda((x) =>
                        Math.min(session.agenda.length - 1, x + 1),
                      )
                    }
                  >
                    Next section →
                  </button>
                </div>
                <h2>{t("শেখার উপকরণ", "Learning resources")}</h2>
                {session.resource_ids.length ? (
                  session.resource_ids.map((id) => {
                    const r = resourceById(id);
                    return r ? (
                      <p key={id}>
                        {r.title} —{" "}
                        {r.content_url ? (
                          <a
                            href={r.content_url}
                            target="_blank"
                            rel="noreferrer"
                          >
                            {r.content_url}
                          </a>
                        ) : (
                          "Link pending"
                        )}{" "}
                        <small>({r.review_status})</small>
                      </p>
                    ) : null;
                  })
                ) : (
                  <p>No resources attached.</p>
                )}
                <h2>
                  {t(
                    "সংযুক্ত PowerPoint ও PDF",
                    "Attached PowerPoint & PDF files",
                  )}
                </h2>
                {(session.attachments ?? []).length ? (
                  (session.attachments ?? []).map((a) => (
                    <AttachmentViewer key={a.id} attachment={a} />
                  ))
                ) : (
                  <p>No uploaded files attached.</p>
                )}
                {!sharedPayload && (
                  <>
                    <h2>{t("প্রশিক্ষকের নোট", "Trainer notes")}</h2>
                    <p>{session.trainer_notes || "—"}</p>
                  </>
                )}
              </article>
              {showQr && (
                <div
                  className="qr-backdrop no-print"
                  role="dialog"
                  aria-modal="true"
                  aria-label="Participant session QR code"
                  onClick={() => setShowQr(false)}
                >
                  <div
                    className="qr-dialog"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      className="qr-close"
                      onClick={() => setShowQr(false)}
                      aria-label="Close QR code"
                    >
                      <X />
                    </button>
                    <h2>Scan to join this session</h2>
                    <p>
                      Participants can scan this code to open the session
                      outline and shared resources.
                    </p>
                    <div className="qr-code">
                      <SafeQr
                        value={sessionShareUrl()}
                        size={240}
                        fallback={
                          <div className="qr-too-long">
                            <p>
                              This session link is too long for a QR code.
                              Use the participant link below instead.
                            </p>
                            <button
                              className="secondary"
                              onClick={shareSession}
                            >
                              Copy participant link
                            </button>
                          </div>
                        }
                      />
                    </div>
                    <b>{session.title}</b>
                    <small>
                      Trainer notes are excluded. Slides processed by the Python
                      service open for participants when the service is running;
                      otherwise share files separately.
                    </small>
                    <div className="inline-actions">
                      <button className="primary" onClick={shareSession}>
                        Copy participant link
                      </button>
                      <button
                        className="secondary"
                        onClick={() => window.print()}
                      >
                        Print QR
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </section>
          </>
        )}
        {mode === "learner" && (
          <>
            <div className="page-head">
              <div>
                <button className="back" onClick={() => setMode("home")}>
                  ← Home
                </button>
                <h1>{t("শেখার উপকরণ খুঁজুন", "Discover learning content")}</h1>
                <p>
                  {t(
                    "সেশনের বাইরে থেকেও প্রয়োজনীয় উপকরণ খুঁজুন।",
                    "Search independently of any session.",
                  )}
                </p>
              </div>
              <button className="primary" onClick={() => setShowAdd((v) => !v)}>
                <Plus size={16} /> {t("উপকরণ যোগ করুন", "Add a resource")}
              </button>
            </div>
            {showAdd && (
              <section className="panel add-resource">
                <h2>
                  {t("নিজের শেখার উপকরণ যুক্ত করুন", "Add a learning resource")}
                </h2>
                <div className="two-col">
                  <label>
                    Title
                    <input
                      value={newResource.title}
                      onChange={(e) =>
                        setNewResource({
                          ...newResource,
                          title: e.target.value,
                        })
                      }
                    />
                  </label>
                  <label>
                    Subject
                    <input
                      value={newResource.subject}
                      onChange={(e) =>
                        setNewResource({
                          ...newResource,
                          subject: e.target.value,
                        })
                      }
                    />
                  </label>
                </div>
                <label>
                  Summary
                  <textarea
                    value={newResource.summary}
                    onChange={(e) =>
                      setNewResource({
                        ...newResource,
                        summary: e.target.value,
                      })
                    }
                  />
                </label>
                <div className="two-col">
                  <label>
                    Resource URL
                    <input
                      type="url"
                      placeholder="https://..."
                      value={newResource.url}
                      onChange={(e) =>
                        setNewResource({ ...newResource, url: e.target.value })
                      }
                    />
                  </label>
                  <label>
                    Content type
                    <select
                      value={newResource.type}
                      onChange={(e) =>
                        setNewResource({ ...newResource, type: e.target.value })
                      }
                    >
                      {[
                        "Guide",
                        "PDF",
                        "Video",
                        "Audio",
                        "Presentation",
                        "Website",
                        "Template",
                        "Other",
                      ].map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                    </select>
                  </label>
                </div>
                <div className="inline-actions">
                  <button className="primary" onClick={addResource}>
                    Save resource on this device
                  </button>
                  <button
                    className="secondary"
                    onClick={() => setShowAdd(false)}
                  >
                    Cancel
                  </button>
                </div>
                <p className="muted">
                  User-provided resources are stored only in this browser and
                  are not independently verified.
                </p>
              </section>
            )}
            <div className="searchbar">
              <Search />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t(
                  "বিষয়, কীওয়ার্ড বা শেখার লক্ষ্য লিখুন...",
                  "Search a topic, keyword or learning objective...",
                )}
              />
            </div>
            <div className="filters">
              <select
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
              >
                <option value="All">All subjects</option>
                {[...new Set(resources.map((r) => r.subject))].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
              <select value={type} onChange={(e) => setType(e.target.value)}>
                <option value="All">All content types</option>
                {[...new Set(resources.map((r) => r.content_type))].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
              <button
                className="secondary"
                onClick={() => {
                  setQuery("");
                  setSubject("All");
                  setType("All");
                }}
              >
                Clear filters
              </button>
            </div>
            <p className="result-count">
              {results.length} resources found · {saved.length} saved
            </p>
            <div className="resource-grid">
              {results.map((r) => (
                <article className="resource-card" key={r.id}>
                  <div className="resource-top">
                    <span>{r.content_type}</span>
                    <span className="status">{r.review_status}</span>
                  </div>
                  <h3>{lang === "bn" ? r.title_bn || r.title : r.title}</h3>
                  <p>{lang === "bn" ? r.summary_bn || r.summary : r.summary}</p>
                  <div className="resource-meta">
                    {r.subject} · {r.estimated_minutes || "—"} min
                  </div>
                  <div className="resource-actions">
                    <button
                      className="secondary"
                      onClick={() => toggleBookmark(r.id)}
                    >
                      <Bookmark size={14} />
                      {saved.includes(r.id) ? "Saved" : "Save"}
                    </button>
                    {r.content_url ? (
                      <a
                        className="text-link"
                        href={r.content_url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Open resource <ExternalLink size={13} />
                      </a>
                    ) : (
                      <span className="muted">Content link pending</span>
                    )}
                  </div>
                </article>
              ))}
            </div>
            {!results.length && (
              <div className="empty">
                <Search />
                <h3>No matching resources</h3>
                <p>
                  No indexed resource for this topic yet. Add a resource above.
                </p>
              </div>
            )}
          </>
        )}
      </main>
      <footer>
        <span>Training Hub · v0.2</span>
        <span>
          {t(
            "যেকোনো বিষয় · নিজের গতিতে শেখা",
            "Any subject · Learn at your pace",
          )}
        </span>
      </footer>
    </div>
  );
}
