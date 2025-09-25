import React, { useMemo, useState } from "react";

/** No-Google-Maps version
 * - Section 7 includes a static, editable distance/time matrix.
 * - You can pre-fill distances or let candidates work from provided numbers.
 */

const SCHEDULING_DATA = {
  hq: { label: "Company HQ", address: "50 Center St, Poughkeepsie, NY" },
  stops: [
    { id: "A", address: "123 Main St", window: "9:00–11:00", durationMin: 60 },
    { id: "B", address: "47 Pine Ave", window: "10:00–12:00", durationMin: 60 },
    { id: "C", address: "88 Oak Dr", window: "11:00–13:00", durationMin: 90 },
    { id: "D", address: "200 Elm St", window: "13:00–15:00", durationMin: 60 },
    { id: "E", address: "77 Maple Ln", window: "14:00–16:00", durationMin: 60 },
    { id: "F", address: "10 Birch Ct", window: "15:00–17:00", durationMin: 60 },
  ],
};

/** Pre-filled sample matrix (miles, minutes) — edit freely.
 * Row/col order = [HQ, A, B, C, D, E, F]
 * Cell value format: { mi: number, min: number }
 */
const DEFAULT_MATRIX = [
  // From HQ to [HQ, A, B, C, D, E, F]
  [ {mi:0,min:0},{mi:4.0,min:10},{mi:7.0,min:15},{mi:12.0,min:25},{mi:6.0,min:12},{mi:10.0,min:20},{mi:8.0,min:18} ],
  // From A
  [ {mi:4.0,min:10},{mi:0,min:0},{mi:3.0,min:8},{mi:10.0,min:20},{mi:5.0,min:12},{mi:12.0,min:25},{mi:9.0,min:18} ],
  // From B
  [ {mi:7.0,min:15},{mi:3.0,min:8},{mi:0,min:0},{mi:7.0,min:15},{mi:4.0,min:10},{mi:8.0,min:17},{mi:6.0,min:14} ],
  // From C
  [ {mi:12.0,min:25},{mi:10.0,min:20},{mi:7.0,min:15},{mi:0,min:0},{mi:8.0,min:18},{mi:6.0,min:12},{mi:11.0,min:22} ],
  // From D
  [ {mi:6.0,min:12},{mi:5.0,min:12},{mi:4.0,min:10},{mi:8.0,min:18},{mi:0,min:0},{mi:4.0,min:10},{mi:7.0,min:15} ],
  // From E
  [ {mi:10.0,min:20},{mi:12.0,min:25},{mi:8.0,min:17},{mi:6.0,min:12},{mi:4.0,min:10},{mi:0,min:0},{mi:3.0,min:8} ],
  // From F
  [ {mi:8.0,min:18},{mi:9.0,min:18},{mi:6.0,min:14},{mi:11.0,min:22},{mi:7.0,min:15},{mi:3.0,min:8},{mi:0,min:0} ],
];

const PROOFREAD_EMAIL = {
  subject: "Meeting Reminders – urgent!!!",
  body: `Hi Team,

Please be advise that the staff meeting are on Wensday, Febuary 12th at 2:00 pm in the confrence room B. Everyone *must* attend without execption, including remote staff. bring your laptops.

Also the client visit has been re-scheduled from March 5 to March 6th, please mark youre calenders accordingly.

Let me no if their is any conflicts.

Thanks You,
J. Smith`,
  expectedIssues: [
    "be advise → be advised",
    "staff meeting are → staff meeting is",
    "Wensday → Wednesday",
    "Febuary → February",
    "confrence → conference",
    "without execption → without exception",
    "Sentence case: 'bring' → 'Bring'",
    "youre calenders → your calendars",
    "Let me no → Let me know",
    "Thanks You → Thank you",
    "Subject tone: 'urgent!!!' → 'Meeting Reminder — Important'",
  ],
};

const MCQ_ANSWERS = { Q2: "B", Q4: "B", Q6: "C", Q8: "A", Q9: "A", Q10: "C" };

const downloadFile = (filename, content, type="application/json") => {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
};

const Table = ({ columns, rows, editable=false, onEdit }) => (
  <div className="overflow-x-auto border rounded-2xl">
    <table className="min-w-full text-sm">
      <thead className="bg-gray-50">
        <tr>{columns.map((c) => <th key={c} className="px-3 py-2 text-left font-semibold">{c}</th>)}</tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i} className={i % 2 ? "bg-white" : "bg-gray-50/30"}>
            {r.map((cell, j) => (
              <td key={j} className="px-3 py-2 align-top">
                {editable && onEdit && typeof cell === "object" && "mi" in cell ? (
                  <div className="flex items-center gap-2">
                    <input
                      className="w-20 border rounded px-2 py-1"
                      value={cell.mi}
                      type="number"
                      step="0.1"
                      onChange={(e)=>onEdit(i,j,{...cell, mi: parseFloat(e.target.value)})}
                    />
                    <span className="opacity-60 text-xs">mi</span>
                    <input
                      className="w-20 border rounded px-2 py-1"
                      value={cell.min}
                      type="number"
                      step="1"
                      onChange={(e)=>onEdit(i,j,{...cell, min: parseInt(e.target.value || 0)})}
                    />
                    <span className="opacity-60 text-xs">min</span>
                  </div>
                ) : (
                  <span>{typeof cell === "object" && "mi" in cell ? `${cell.mi} mi / ${cell.min} min` : cell}</span>
                )}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

export default function App() {
  const [step, setStep] = useState(1);
  const [answers, setAnswers] = useState({});
  const [matrix, setMatrix] = useState(DEFAULT_MATRIX);
  const setAns = (k, v) => setAnswers((s) => ({ ...s, [k]: v }));

  const labels = ["HQ", ...SCHEDULING_DATA.stops.map((s) => s.id)];

  const editMatrixCell = (i, j, value) => {
    setMatrix((prev) => {
      const next = prev.map((row) => row.slice());
      next[i][j] = value;
      return next;
    });
  };

  const SectionCard = ({ title, children, footer }) => (
    <div className="bg-white rounded-2xl shadow p-6 space-y-4">
      <h2 className="text-xl font-semibold">{title}</h2>
      <div className="space-y-4">{children}</div>
      {footer && <div className="pt-2 border-t">{footer}</div>}
    </div>
  );

  const exportJSON = () => {
    const payload = {
      timestamp: new Date().toISOString(),
      answers,
      matrix,
    };
    downloadFile("office-manager-assessment-no-maps.json", JSON.stringify(payload, null, 2));
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-50 to-gray-100 text-gray-900">
      <div className="max-w-4xl mx-auto p-6 space-y-6">
        <header className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">Office Manager Assessment (No Maps)</h1>
          <div className="text-sm opacity-80">Step {step} / 7</div>
        </header>

        <div className="flex gap-2 flex-wrap">
          {[1,2,3,4,5,6,7].map((s) => (
            <button key={s} onClick={() => setStep(s)}
              className={`px-3 py-1 rounded-full text-sm border ${step===s ? "bg-gray-900 text-white" : "bg-white hover:bg-gray-50"}`}>
              {s}
            </button>
          ))}
        </div>

        {step === 1 && (
          <SectionCard title="Section 1 — Organizational & Prioritization (10 min)">
            <div className="space-y-3">
              <p className="text-sm">Scenario: You arrive Monday morning. Prioritize and explain.</p>
              <ol className="list-decimal ml-5 text-sm">
                <li>Copier has stopped working</li>
                <li>Vendor invoice is overdue</li>
                <li>Staff meeting starts in 20 minutes</li>
                <li>Client requests an urgent meeting this afternoon</li>
                <li>Payroll deadline is end of day</li>
              </ol>
              <label className="block text-sm font-medium">Q1: Rank these and explain</label>
              <textarea className="w-full border rounded-xl p-3" rows={5}
                placeholder="Your prioritization and reasoning"
                value={answers.Q1 || ""} onChange={(e)=>setAns("Q1", e.target.value)} />
              <label className="block text-sm font-medium mt-2">Q2: Which tool best tracks recurring deadlines?</label>
              <div className="grid grid-cols-2 gap-2 text-sm">
                {["A","B","C","D"].map((opt, idx) => (
                  <label key={opt} className="flex items-center gap-2">
                    <input type="radio" name="Q2" checked={answers.Q2===opt} onChange={()=>setAns("Q2", opt)} />
                    {opt}: {["Sticky notes","Project management software","Wall calendar","Email inbox"][idx]}
                  </label>
                ))}
              </div>
            </div>
          </SectionCard>
        )}

        {step === 2 && (
          <SectionCard title="Section 2 — Leadership & People Skills (10 min)">
            <p className="text-sm">Two employees argue over shared resources. How would you handle it?</p>
            <textarea className="w-full border rounded-xl p-3" rows={5}
              placeholder="Your approach to mediation and follow-up"
              value={answers.Q3 || ""} onChange={(e)=>setAns("Q3", e.target.value)} />
            <label className="block text-sm font-medium mt-2">Q4: Most effective feedback approach?</label>
            <div className="grid grid-cols-2 gap-2 text-sm">
              {["A","B","C","D"].map((opt, idx) => (
                <label key={opt} className="flex items-center gap-2">
                  <input type="radio" name="Q4" checked={answers.Q4===opt} onChange={()=>setAns("Q4", opt)} />
                  {opt}: {["Highlight mistake and move on","Sandwich (positive–constructive–positive)","Avoid feedback unless asked","Compare to top performers"][idx]}
                </label>
              ))}
            </div>
          </SectionCard>
        )}

        {step === 3 && (
          <SectionCard title="Section 3 — Problem-Solving & Decision-Making (10 min)">
            <p className="text-sm">Internet is down. Presentation due in 30 minutes. What are your first steps?</p>
            <textarea className="w-full border rounded-xl p-3" rows={5}
              placeholder="Immediate actions and contingency plan"
              value={answers.Q5 || ""} onChange={(e)=>setAns("Q5", e.target.value)} />
            <label className="block text-sm font-medium mt-2">Q6: Best long-term solution?</label>
            <div className="grid grid-cols-2 gap-2 text-sm">
              {["A","B","C","D"].map((opt, idx) => (
                <label key={opt} className="flex items-center gap-2">
                  <input type="radio" name="Q6" checked={answers.Q6===opt} onChange={()=>setAns("Q6", opt)} />
                  {opt}: {["Train staff on troubleshooting","Hire more employees","Establish vendor support contracts","Ignore unless it repeats"][idx]}
                </label>
              ))}
            </div>
          </SectionCard>
        )}

        {step === 4 && (
          <SectionCard title="Section 4 — Technical & Administrative Proficiency (10 min)">
            <label className="block text-sm font-medium">Q7: Invoice error spotting</label>
            <textarea className="w-full border rounded-xl p-3" rows={4}
              placeholder="List the errors you found in the provided invoice (attach in your platform)"
              value={answers.Q7 || ""} onChange={(e)=>setAns("Q7", e.target.value)} />
            <label className="block text-sm font-medium mt-2">Q8: Which Excel function best calculates a running total?</label>
            <div className="grid grid-cols-2 gap-2 text-sm">
              {["A","B","C","D"].map((opt, idx) => (
                <label key={opt} className="flex items-center gap-2">
                  <input type="radio" name="Q8" checked={answers.Q8===opt} onChange={()=>setAns("Q8", opt)} />
                  {opt}: {["SUM","COUNTIF","CONCATENATE","AVERAGE"][idx]}
                </label>
              ))}
            </div>
          </SectionCard>
        )}

        {step === 5 && (
          <SectionCard title="Section 5 — Attention to Detail & Communication (10–12 min)">
            <div className="space-y-2">
              <p className="text-sm font-medium">Q9: Quick Grammar — Which is correct?</p>
              <div className="grid grid-cols-2 gap-2 text-sm">
                {["A","B"].map((opt, idx) => (
                  <label key={opt} className="flex items-center gap-2">
                    <input type="radio" name="Q9" checked={answers.Q9===opt} onChange={()=>setAns("Q9", opt)} />
                    {opt}: {["The staff is meeting at 2 p.m.","The staff are meeting at 2 p.m."][idx]}
                  </label>
                ))}
              </div>
              <div className="mt-4">
                <p className="text-sm font-medium">Q9b: Proofreading exercise</p>
                <div className="bg-gray-50 border rounded-xl p-3 text-sm whitespace-pre-wrap">
                  <div className="font-semibold">Subject: {PROOFREAD_EMAIL.subject}</div>
                  {PROOFREAD_EMAIL.body}
                </div>
                <label className="block text-sm font-medium mt-2">Rewrite the email correctly:</label>
                <textarea className="w-full border rounded-xl p-3" rows={6}
                  placeholder="Write your corrected, professional email"
                  value={answers.Q9b || ""} onChange={(e)=>setAns("Q9b", e.target.value)} />
              </div>
              <div className="mt-4">
                <p className="text-sm font-medium">Q9c: Vendor email — Request updated invoice & 1-week delivery shift</p>
                <textarea className="w-full border rounded-xl p-3" rows={5}
                  placeholder="Draft a concise, professional email to the vendor"
                  value={answers.Q9c || ""} onChange={(e)=>setAns("Q9c", e.target.value)} />
              </div>
            </div>
          </SectionCard>
        )}

        {step === 6 && (
          <SectionCard title="Section 6 — Professionalism & Adaptability (5 min)">
            <p className="text-sm">The venue cancels the staff appreciation event the morning of. How do you maintain morale and adjust plans?</p>
            <textarea className="w-full border rounded-xl p-3" rows={5}
              placeholder="Contingencies, communication, vendor alternatives, budget"
              value={answers.Q10a || ""} onChange={(e)=>setAns("Q10a", e.target.value)} />
            <label className="block text-sm font-medium mt-2">Q10: Professionalism includes all EXCEPT:</label>
            <div className="grid grid-cols-2 gap-2 text-sm">
              {["A","B","C","D"].map((opt, idx) => (
                <label key={opt} className="flex items-center gap-2">
                  <input type="radio" name="Q10" checked={answers.Q10===opt} onChange={()=>setAns("Q10", opt)} />
                  {opt}: {["Maintaining confidentiality","Arriving on time","Ignoring company policies","Respectful communication"][idx]}
                </label>
              ))}
            </div>
          </SectionCard>
        )}

        {step === 7 && (
          <SectionCard title="Section 7 — Scheduling & Logistics (No Maps)">
            <div className="space-y-3">
              <p className="text-sm">Use the distance/time matrix below (editable) to assign inspections A–F to 3 inspectors. Respect time windows and minimize miles.</p>
              <div className="space-y-2">
                <p className="text-sm font-medium">Today's Stops</p>
                <div className="overflow-x-auto border rounded-2xl">
                  <table className="min-w-full text-sm">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-3 py-2 text-left font-semibold">ID</th>
                        <th className="px-3 py-2 text-left font-semibold">Address</th>
                        <th className="px-3 py-2 text-left font-semibold">Time Window</th>
                        <th className="px-3 py-2 text-left font-semibold">Duration</th>
                      </tr>
                    </thead>
                    <tbody>
                      {SCHEDULING_DATA.stops.map((s, i) => (
                        <tr key={s.id} className={i%2 ? "bg-white":"bg-gray-50/30"}>
                          <td className="px-3 py-2">{s.id}</td>
                          <td className="px-3 py-2">{s.address}</td>
                          <td className="px-3 py-2">{s.window}</td>
                          <td className="px-3 py-2">{s.durationMin} min</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              <div className="space-y-2">
                <p className="text-sm font-medium">Distance/Time Matrix (editable)</p>
                <Table
                  columns={["From/To", ...labels]}
                  rows={matrix.map((row, i) => [[labels[i]], ...row])}
                  editable
                  onEdit={(i,j,val)=>editMatrixCell(i, j-1, val)} // j-1 because first col is label
                />
                <p className="text-xs text-gray-600">Tip: You can adjust any cell (miles/minutes). Candidates can compute efficient routes using this data.</p>
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-medium">Proposed Schedule</label>
                <textarea className="w-full border rounded-xl p-3" rows={7}
                  placeholder={"Example format: \nInspector 1: HQ → A (arrive 9:00) → D (13:15) → F (15:10)\nInspector 2: HQ → B (10:00) → E (14:10)\nInspector 3: HQ → C (11:00)"}
                  value={answers.Q11 || ""} onChange={(e)=>setAns("Q11", e.target.value)} />
                <label className="block text-sm font-medium">Brief justification (efficiency & time windows)</label>
                <textarea className="w-full border rounded-xl p-3" rows={4}
                  placeholder="Explain how you minimized driving and met time windows"
                  value={answers.Q12 || ""} onChange={(e)=>setAns("Q12", e.target.value)} />
              </div>
            </div>
          </SectionCard>
        )}

        <SectionCard title="Review & Submit" footer={
          <div className="flex gap-2 justify-end">
            <button onClick={exportJSON} className="px-3 py-2 rounded-xl border bg-white hover:bg-gray-50">Export JSON</button>
          </div>
        }>
          <div className="text-sm opacity-80">Download responses and matrix as JSON for scoring.</div>
        </SectionCard>

        <footer className="text-xs text-gray-500 text-center py-6">© {new Date().getFullYear()} Office Manager Assessment</footer>
      </div>
    </div>
  );
}
