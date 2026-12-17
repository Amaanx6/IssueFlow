import { Schema, type Connection, type Types } from "mongoose";
import {
  calendarDate,
  issueStatus,
  priority,
  projectState,
  labelColor,
} from "@issueflow/shared";

const options = {
  timestamps: true,
  autoIndex: false,
  autoCreate: false,
  bufferCommands: false,
  versionKey: false,
  strict: "throw",
} as const;
const id = { type: Schema.Types.ObjectId, required: true } as const;
const optionalId = { type: Schema.Types.ObjectId, default: null };
const text = { type: String, required: true, trim: true } as const;
const integer = {
  type: Number,
  required: true,
  min: 1,
  validate: Number.isSafeInteger,
} as const;
const version = { ...integer, default: 1 };
const nullableTime = { type: Date, default: null };
const uniqueIds = (values: Types.ObjectId[]) =>
  values.every(Boolean) && new Set(values.map(String)).size === values.length;

const project = new Schema(
  {
    name: { ...text, minlength: 2, maxlength: 80 },
    key: {
      ...text,
      uppercase: true,
      immutable: true,
      match: /^[A-Z][A-Z0-9]{1,7}$/,
    },
    description: { type: String, default: "", maxlength: 1000 },
    ownerId: id,
    memberIds: { type: [Schema.Types.ObjectId], validate: uniqueIds },
    version,
    state: {
      type: String,
      required: true,
      enum: projectState.options,
      default: "active",
    },
    nextIssueNumber: { ...integer, min: 0, default: 0 },
    writeGuard: { ...integer, min: 0, default: 0 },
  },
  options,
);
project.pre("validate", function () {
  if (this.memberIds?.some((value) => value?.equals(this.ownerId)))
    this.invalidate("memberIds", "Owner must be separate.");
});
project.index({ ownerId: 1, key: 1 }, { unique: true });
project.index({ memberIds: 1 });

const issue = new Schema(
  {
    projectId: id,
    issueNumber: integer,
    title: { ...text, minlength: 3, maxlength: 160 },
    description: { type: String, default: "", maxlength: 5000 },
    status: {
      type: String,
      required: true,
      enum: issueStatus.options,
      default: "todo",
    },
    priority: {
      type: String,
      required: true,
      enum: priority.options,
      default: "medium",
    },
    assigneeId: optionalId,
    labelIds: { type: [Schema.Types.ObjectId], validate: uniqueIds },
    reporterId: id,
    reporterExternal: {id:String,name:String},
    dueDate: {
      type: String,
      default: null,
      validate: (value: string) => calendarDate.safeParse(value).success,
    },
    version,
    deletedAt: nullableTime,
  },
  options,
);
issue.index({ projectId: 1, issueNumber: 1 }, { unique: true });
issue.index({ projectId: 1, status: 1, updatedAt: -1 });
issue.index({ assigneeId: 1, status: 1, dueDate: 1 });

const eventOptions = {
  ...options,
  timestamps: { createdAt: true, updatedAt: false },
} as const;
const actions = ["created", "updated", "deleted", "restored"];
const activity = new Schema(
  {
    projectId: id,
    issueId: optionalId,
    actorId: id,
    externalActor: {id:String,name:String},
    actorSource: { ...text, enum: ["user", "github", "system"] },
    eventKey: text,
    action: text,
    issueVersion: { ...integer, required: false },
    changes: [
      new Schema(
        { field: text, old: String, new: String },
        { _id: false, strict: "throw" },
      ),
    ],
  },
  eventOptions,
);
activity.pre("validate", function () {
  if (actions.includes(this.action)) {
    if (!this.issueId || this.issueVersion == null)
      this.invalidate("issueVersion", "Issue and version required.");
  } else if (this.issueVersion != null)
    this.invalidate("issueVersion", "Only issue mutations carry versions.");
});
activity.index({ eventKey: 1 }, { unique: true });
activity.index(
  { issueId: 1, issueVersion: 1 },
  {
    unique: true,
    partialFilterExpression: { issueVersion: { $type: "number" } },
  },
);
activity.index({ projectId: 1, createdAt: -1 });

const comment = new Schema(
  {
    issueId: id,
    projectId: id,
    authorId: id,
    body: { type: String, trim: true, maxlength: 2000 },
    version,
    editedAt: nullableTime,
    deletedAt: nullableTime,
  },
  options,
);
comment.pre("validate", function () {
  if (this.deletedAt ? this.body != null : !this.body)
    this.invalidate("body", "Only active comments contain text.");
});
comment.index({ issueId: 1, createdAt: -1 });
const label = new Schema(
  {
    projectId: id,
    normalizedName: { ...text, lowercase: true },
    color: { ...text, enum: labelColor.options },
    retiredAt: nullableTime,
  },
  options,
);
label.index({ projectId: 1, normalizedName: 1 }, { unique: true });
const notification = new Schema(
  {
    recipientId: id,
    projectId: id,
    issueId: optionalId,
    sourceEventId: id,
    type: text,
    readAt: nullableTime,
  },
  eventOptions,
);
notification.index(
  { recipientId: 1, sourceEventId: 1, type: 1 },
  { unique: true },
);
notification.index({ recipientId: 1, readAt: 1, createdAt: -1 });

export function domainModels(connection: Connection, prefix = "") {
  return {
    projects: connection.model(
      prefix + "Project",
      project,
      prefix + "projects",
    ),
    issues: connection.model(prefix + "Issue", issue, prefix + "issues"),
    activities: connection.model(
      prefix + "Activity",
      activity,
      prefix + "activities",
    ),
    comments: connection.model(
      prefix + "Comment",
      comment,
      prefix + "comments",
    ),
    labels: connection.model(prefix + "Label", label, prefix + "labels"),
    notifications: connection.model(
      prefix + "Notification",
      notification,
      prefix + "notifications",
    ),
  };
}
