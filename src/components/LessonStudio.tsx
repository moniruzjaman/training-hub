import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, BookOpen, Plus, Save, Volume2, VolumeX } from "lucide-react";

type Lesson = {
  id: string; sessionId: string; title: string; summary: string; language: "bn" | "en";
  outcomes: string[]; body: string; takeaways: string[]; activity: string;
  question: string; choices: string[]; answerIndex: number; explanation: string;
  sourceTitle: string; sourceUrl: string; updatedAt: string;
};
const KEY = "training-hub:lessons:v1";
const uid = () => crypto.randomUUID();
const readLessons = (): Lesson[] => {
  try { const value = JSON.parse(localStorage.getItem(KEY) || "[]"); return Array.isArray(value) ? value : []; }
  catch { return []; }
};
const blank = (sessionId: string): Lesson => ({
  id: uid(), sessionId, title: "", summary: "", language: "bn", outcomes: [""],
  body: "", takeaways: [""], activity: "", question: "", choices: ["", "", "", ""],
  answerIndex: 0, explanation: "", sourceTitle: "", sourceUrl: "", updatedAt: new Date().toISOString()
});

export default function LessonStudio({ sessionId, sessionTitle, uiLanguage, onBack, onAttach }: {
  sessionId: string; sessionTitle: string; uiLanguage: "bn" | "en"; onBack: () => void; onAttach: (id: string) => void;
}) {
  const t = (bn: string, en: string) => uiLanguage === "bn" ? bn : en;
  const [lessons, setLessons] = useState<Lesson[]>(readLessons);
  const [lesson, setLesson] = useState<Lesson>(() => blank(sessionId));
  const [selected, setSelected] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const [answer, setAnswer] = useState<number | null>(null);
  const [showFeedback, setShowFeedback] = useState(false);
  const linked = useMemo(() => lessons.filter(x => x.sessionId === sessionId), [lessons, sessionId]);
  const patch = (value: Partial<Lesson>) => setLesson(current => ({ ...current, ...value, updatedAt: new Date().toISOString() }));
  useEffect(() => () => { if ("speechSynthesis" in window) window.speechSynthesis.cancel(); }, []);
  const save = () => {
    if (!lesson.title.trim() || !lesson.body.trim()) { alert("Add a lesson title and learning content before saving."); return; }
    if (!lesson.takeaways.some(item => item.trim())) { alert("Add at least one key takeaway before saving this lesson."); return; }
    if (lesson.sourceUrl && !/^https?:\/\//i.test(lesson.sourceUrl)) { alert("Use a complete http:// or https:// source URL."); return; }
    const next = [lesson, ...lessons.filter(x => x.id !== lesson.id)];
    setLessons(next); localStorage.setItem(KEY, JSON.stringify(next)); setSelected(lesson.id);
    onAttach(lesson.id);
  };
  const edit = (item: Lesson) => { setLesson(item); setSelected(item.id); setAnswer(null); setShowFeedback(false); };
  const create = () => { setLesson(blank(sessionId)); setSelected(null); setAnswer(null); setShowFeedback(false); };
  const speak = () => {
    if (!("speechSynthesis" in window)) { alert("Read-aloud is not supported by this browser. Try a current Chrome-based browser."); return; }
    if (reading) { window.speechSynthesis.cancel(); setReading(false); return; }
    const text = [lesson.title, lesson.summary, ...lesson.outcomes, lesson.body, ...lesson.takeaways, lesson.activity].filter(Boolean).join(". ");
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lesson.language === "bn" ? "bn-BD" : "en-US";
    const voices = window.speechSynthesis.getVoices();
    const preferred = voices.find(v => v.lang.toLowerCase().startsWith(lesson.language === "bn" ? "bn" : "en"));
    if (preferred) utterance.voice = preferred;
    utterance.onend = () => setReading(false);
    utterance.onerror = () => setReading(false);
    setReading(true); window.speechSynthesis.cancel(); window.speechSynthesis.speak(utterance);
  };
  const view = selected ? lessons.find(x => x.id === selected) : null;
  return <section className="lesson-studio">
    <div className="page-head">
      <div><button className="back" onClick={onBack}><ArrowLeft size={15}/>{t("সেশনে ফিরুন", "Back to session")}</button>
        <h1>{t("পাঠ তৈরি", "Lesson Studio")}</h1><p>Build a reusable lesson for: <b>{sessionTitle || "Untitled session"}</b></p></div>
      <button className="primary" onClick={create}><Plus size={16}/>{t("নতুন পাঠ", "New lesson")}</button>
    </div>
    <div className="lesson-layout">
      <aside className="panel lesson-list-panel">
        <h2><BookOpen size={18}/>{t("সেশনের পাঠসমূহ", "Session lessons")} ({linked.length})</h2>
        {!linked.length && <p className="muted">{t("এখনও কোনো পাঠ নেই। এই সেশনের জন্য একটি পাঠ তৈরি করুন।", "No lessons yet. Create one for this session.")}</p>}
        {linked.map(item => <button key={item.id} className={"lesson-list-item " + (selected === item.id ? "active" : "")} onClick={() => edit(item)}>
          <b>{item.title}</b><small>{item.language === "bn" ? "বাংলা" : "English"} · Draft</small>
        </button>)}
      </aside>
      <div className="panel lesson-editor-panel">
        {view && selected === lesson.id ? <>
          <div className="lesson-view-actions"><span className="status">{t("স্থানীয় খসড়া", "Local draft")}</span><button className="secondary" onClick={speak}>{reading ? <VolumeX size={15}/> : <Volume2 size={15}/>} {reading ? t("অডিও বন্ধ করুন", "Stop audio") : t("শুনুন", "Read aloud")}</button><button className="secondary" onClick={() => window.print()}>{t("পাঠ প্রিন্ট করুন", "Print lesson")}</button></div>
          <article className="lesson-reader">
            <span className="eyebrow">LESSON · {view.language === "bn" ? "বাংলা" : "ENGLISH"}</span>
            <h2>{view.title}</h2><p>{view.summary}</p>
            <h3>{t("শিখনফল", "Learning outcomes")}</h3><ul>{view.outcomes.filter(Boolean).map((x,i)=><li key={i}>{x}</li>)}</ul>
            <h3>{t("বুঝে নিন", "Understand")}</h3><p className="lesson-body">{view.body}</p>
            {view.takeaways.some(Boolean) && <><h3>{t("মূল শিক্ষা", "Key takeaways")}</h3><ul className="takeaway-list">{view.takeaways.filter(Boolean).map((x,i)=><li key={i}>{x}</li>)}</ul></>}
            {view.activity && <><h3>{t("অনুশীলন", "Practise")}</h3><div className="lesson-callout">{view.activity}</div></>}
            {view.question && <div className="knowledge-check"><h3>{t("জ্ঞান যাচাই", "Knowledge check")}</h3><b>{view.question}</b>{view.choices.map((choice,i)=>choice && <label key={i} className="quiz-choice"><input type="radio" name="lesson-answer" checked={answer===i} onChange={()=>{setAnswer(i);setShowFeedback(false);}}/>{choice}</label>)}<button className="secondary" disabled={answer===null} onClick={()=>setShowFeedback(true)}>{t("উত্তর যাচাই", "Check answer")}</button>{showFeedback && <p className={answer===view.answerIndex ? "quiz-correct" : "quiz-incorrect"}>{answer===view.answerIndex ? t("সঠিক। ", "Correct. ") : t("সঠিক হয়নি। ", "Not quite. ")}{view.explanation}</p>}</div>}
            {(view.sourceTitle || view.sourceUrl) && <div className="lesson-source"><h3>{t("তথ্যসূত্র", "Source / reference")}</h3>{view.sourceTitle}{view.sourceUrl && <p><a href={view.sourceUrl} target="_blank" rel="noreferrer">{view.sourceUrl}</a></p>}<small>Source has not been independently verified by Training Hub.</small></div>}
          </article>
          <button className="secondary" onClick={()=>{setSelected(null);setLesson(view);}}>{t("পাঠ সম্পাদনা", "Edit lesson")}</button>
        </> : <>
          <h2>{selected ? t("পাঠ সম্পাদনা", "Edit lesson") : t("নতুন পাঠ তৈরি করুন", "Create a lesson")}</h2>
          <p className="muted">A focused lesson can combine explanation, practice, assessment, and key takeaways. Save drafts locally.</p>
          <label>{t("পাঠের শিরোনাম", "Lesson title")}<input value={lesson.title} onChange={e=>patch({title:e.target.value})} placeholder="e.g. Introduction to digital record keeping"/></label>
          <label>{t("সংক্ষিপ্ত পরিচিতি", "Short introduction")}<textarea value={lesson.summary} onChange={e=>patch({summary:e.target.value})} placeholder="What will learners understand?"/></label>
          <label>{t("বিষয়বস্তুর ভাষা", "Content language")}<select value={lesson.language} onChange={e=>patch({language:e.target.value as "bn"|"en"})}><option value="bn">বাংলা</option><option value="en">English</option></select></label>
          <label>{t("শিখনফল", "Learning outcomes")} <small>{t("প্রতি লাইনে একটি শিখনফল", "One outcome per line")}</small><textarea value={lesson.outcomes.join("\n")} onChange={e=>patch({outcomes:e.target.value.split("\n")})}/></label>
          <label>{t("পাঠের মূল বিষয়বস্তু", "Lesson content")}<textarea className="lesson-content-input" value={lesson.body} onChange={e=>patch({body:e.target.value})} placeholder="Explain the topic in clear, teachable steps..."/></label>
          <label>{t("মূল শিক্ষা", "Key takeaways")} <small>{t("প্রতি লাইনে একটি মূল শিক্ষা", "One takeaway per line")}</small><textarea value={lesson.takeaways.join("\n")} onChange={e=>patch({takeaways:e.target.value.split("\n")})}/></label>
          <label>{t("ব্যবহারিক কার্যক্রম / আলোচনা", "Practical activity / discussion")}<textarea value={lesson.activity} onChange={e=>patch({activity:e.target.value})} placeholder="Ask learners to practise, observe, compare, or decide..."/></label>
          <div className="knowledge-check-editor"><h3>{t("সংক্ষিপ্ত জ্ঞান যাচাই (ঐচ্ছিক)", "Quick knowledge check (optional)")}</h3>
            <label>Question<input value={lesson.question} onChange={e=>patch({question:e.target.value})}/></label>
            {lesson.choices.map((choice,i)=><label key={i}>Option {i+1}<input value={choice} onChange={e=>patch({choices:lesson.choices.map((v,j)=>i===j?e.target.value:v)})}/></label>)}
            <label>Correct answer<select value={lesson.answerIndex} onChange={e=>patch({answerIndex:Number(e.target.value)})}>{lesson.choices.map((_,i)=><option value={i} key={i}>Option {i+1}</option>)}</select></label>
            <label>{t("ব্যাখ্যা", "Explanation")}<input value={lesson.explanation} onChange={e=>patch({explanation:e.target.value})}/></label>
          </div>
          <h3>{t("তথ্যসূত্র (ঐচ্ছিক)", "Source details (optional)")}</h3>
          <label>{t("তথ্যসূত্রের শিরোনাম", "Source title")}<input value={lesson.sourceTitle} onChange={e=>patch({sourceTitle:e.target.value})}/></label>
          <label>{t("তথ্যসূত্রের URL", "Source URL")}<input type="url" value={lesson.sourceUrl} onChange={e=>patch({sourceUrl:e.target.value})} placeholder="https://..."/></label>
          <div className="inline-actions"><button className="primary" onClick={save}><Save size={16}/> Save lesson</button><button className="secondary" onClick={onBack}>{t("শেষ করুন", "Finish")}</button></div>
          <p className="muted">Draft lessons are stored only in this browser. Adding a source does not automatically mark it as verified.</p>
        </>}
      </div>
    </div>
  </section>;
}
