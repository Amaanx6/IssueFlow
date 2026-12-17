import { useState } from "react";
import { motion } from "motion/react";
import { Check } from "lucide-react";
import { reveal } from "@/lib/motion";
import { checkout } from "./demo";
import { State } from "./Preview";

const steps = [
  [
    "Capture the problem",
    "Record a clear title, reproduction steps and priority.",
  ],
  ["Give it an owner", "Choose a teammate and confirm the assignment."],
  ["Follow it through", "Review the created issue and its assignment."],
];
export function Walkthrough() {
  const [step, choose] = useState(0);
  const [owner, assign] = useState("");
  const [confirmed, confirm] = useState("");
  const [created, setCreated] = useState(false);
  const issue = checkout[0]!;
  return (
    <section id="how-it-works" aria-label="How it works">
      <div className="steps">
        {steps.map(([title, description], n) => (
          <button
            key={title}
            aria-pressed={n === step}
            disabled={n === 1 ? !created : n === 2 ? !confirmed : false}
            onClick={() => choose(n)}
          >
            <code>0{n + 1}</code>
            <span>
              <strong>{title}</strong>
              {description}
            </span>
          </button>
        ))}
      </div>
      <motion.div
        className="example"
        initial={{ y: 12 }}
        whileInView={{ y: 0 }}
        viewport={{ once: true, amount: 0.2 }}
      >
        <motion.div key={step} {...reveal}>
          <div className="flex justify-between">
            <code>{step ? "CHK-18" : "Checkout / New issue"}</code>
            {step === 2 && (
              <span className="flex gap-2">
                <State status="To do" />
                To do
              </span>
            )}
          </div>
          {!step && <p>Title</p>}
          <h3>{issue.title}</h3>
          {step === 0 ? (
            <>
              <p>Description</p>
              <div className="description">{issue.description}</div>
              <p>To do · High · Unassigned</p>
              <button className="primary" onClick={() => { setCreated(true); confirm(""); assign(""); choose(1); }}>
                Create issue
              </button>
            </>
          ) : step === 1 ? (
            <>
              <p>Assign to teammate</p>
              {["Sara", "Amaan", "Ravi"].map((name) => (
                <button
                  key={name}
                  className="assign"
                  aria-pressed={name === owner}
                  onClick={() => assign(name)}
                >
                  {name}
                  {owner === name && <Check size={16} />}
                </button>
              ))}
              <p>High priority · Due Dec 16</p>
              <button className="primary" disabled={!owner} onClick={() => { confirm(owner); choose(2); }}>
                {owner ? `Assign to ${owner}` : "Assign issue"}
              </button>
            </>
          ) : (
            <>
              <p>Issue created successfully · Assigned to {confirmed}</p>
              <p>Activity timeline</p>
              {[
                "Assigned to " + confirmed + " · High priority",
                "Created CHK-18 in Checkout",
              ].map((text, n) => (
                <div key={text} className="event">
                  {text}
                  <code>
                    {["Just now", "Just now"][n]}
                  </code>
                </div>
              ))}
            </>
          )}
        </motion.div>
      </motion.div>
    </section>
  );
}
