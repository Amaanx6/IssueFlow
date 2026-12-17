export const statuses = ["To do", "In progress", "Done"] as const;
export type Status = (typeof statuses)[number];
export interface Issue {
  id: string;
  title: string;
  description: string;
  priority: "Urgent" | "High" | "Medium" | "Low";
  person: string;
  due: string;
  status: Status;
}
export const checkout: Issue[] = [
  {
    id: "CHK-18",
    title: "Payment button stays disabled after retry",
    description:
      "After a declined payment, choose a different card and retry. The payment button remains disabled until the page reloads.",
    priority: "High",
    person: "Sara",
    due: "Dec 16",
    status: "In progress",
  },
  {
    id: "CHK-17",
    title: "Prevent duplicate orders on double tap",
    description: "Two taps during checkout can submit the same order twice.",
    priority: "Urgent",
    person: "Amaan",
    due: "Dec 17",
    status: "To do",
  },
  {
    id: "CHK-16",
    title: "Show tax before payment",
    description: "Include the tax breakdown in the order summary.",
    priority: "Medium",
    person: "Ravi",
    due: "Dec 19",
    status: "To do",
  },
  {
    id: "CHK-15",
    title: "Preserve the cart after sign-in",
    description: "Merge guest items into the saved cart on sign-in.",
    priority: "Medium",
    person: "Amaan",
    due: "Dec 20",
    status: "In progress",
  },
  {
    id: "CHK-14",
    title: "Add a retry link to the receipt",
    description: "Let customers retry failed payments from their receipt.",
    priority: "Low",
    person: "Sara",
    due: "Dec 14",
    status: "Done",
  },
  {
    id: "CHK-13",
    title: "Validate postal code format for UK cards",
    description: "Accept valid UK postcodes with or without spaces.",
    priority: "Medium",
    person: "Ravi",
    due: "Dec 22",
    status: "To do",
  },
  {
    id: "CHK-12",
    title: "Return clear timeout message on slow 3DS",
    description: "Explain what to do when card verification times out.",
    priority: "High",
    person: "Amaan",
    due: "Dec 23",
    status: "In progress",
  },
  {
    id: "CHK-11",
    title: "Sync currency symbol on invoice PDF",
    description: "Use the checkout currency in the exported invoice.",
    priority: "Low",
    person: "Ravi",
    due: "Dec 12",
    status: "Done",
  },
];
export const history = [
  ["Sara", "moved CHK-18 from To do to In progress", "14m ago"],
  ["Amaan", "raised priority on CHK-17 to Urgent", "1h ago"],
  ["Sara", "marked CHK-14 as Done", "3h ago"],
  ["Ravi", "assigned CHK-13 to Ravi", "Yesterday"],
] as const;
