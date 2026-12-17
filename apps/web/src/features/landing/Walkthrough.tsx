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
  ["Give it an owner", "Choose a teammate and set a due date."],
  ["Follow it through", "See who moved the issue and when."],
];
export function Walkthrough() {
  const [step, choose] = useState(0);
  const [owner, assign] = useState("Sara");
  const issue = checkout[0]!;
  return (
    <section id="how-it-works" aria-label="How it works">
      <div className="steps">
        {steps.map(([title, description], n) => (
          <button
            key={title}
            aria-pressed={n === step}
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
                <State status="Done" />
                Done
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
              <button className="primary" onClick={() => choose(1)}>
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
              <button className="primary" onClick={() => choose(2)}>
                Mark as done
              </button>
            </>
          ) : (
            <>
              <p>Activity timeline</p>
              {[
                owner + " marked this issue as Done",
                owner + " moved it to In progress",
                "Assigned to " + owner + " · High priority",
                "Created CHK-18 in Checkout",
              ].map((text, n) => (
                <div key={text} className="event">
                  {text}
                  <code>
                    {["Just now", "2h ago", "4h ago", "Yesterday"][n]}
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
