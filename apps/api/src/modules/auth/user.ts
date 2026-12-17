import {
  Schema,
  type Connection,
  type InferSchemaType,
  type Types,
} from "mongoose";
import { account } from "@issueflow/shared";

const schema = new Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 60,
    },
    emailNormalized: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      unique: true,
      maxlength: 254,
    },
    passwordHash: { type: String, required: true, select: false },
    projectNameGuard: { type: Number, default: 0, select: false },
    sessionVersion: { type: Number, required: true, default: 0, min: 0 },
  },
  {
    timestamps: true,
    bufferCommands: false,
    autoCreate: false,
    autoIndex: false,
  },
);

export function userModel(connection: Connection, prefix = "") {
  return connection.model(prefix + "User", schema, prefix + "users");
}
export type UserRecord = InferSchemaType<typeof schema> & {
  _id: Types.ObjectId;
};
export function publicUser(user: UserRecord) {
  return account.parse({
    id: user._id.toString(),
    name: user.name,
    email: user.emailNormalized,
  });
}
