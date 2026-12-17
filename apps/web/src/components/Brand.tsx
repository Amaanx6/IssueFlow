export function Brand() {
  return (
    <span className="brand">
      <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
        <path
          d="M3 5.5L8.5 3L11 11.5L5.5 14Z"
          stroke="var(--muted-foreground)"
          strokeWidth="1.75"
          strokeLinejoin="round"
          fill="none"
        />
        <path d="M9 8.5L14.5 6L17 14.5L11.5 17Z" fill="var(--primary)" />
      </svg>
      IssueFlow
    </span>
  );
}
