import mongoose, { Schema, Document } from 'mongoose';

export interface IZap extends Document {
  id: string;
  name: string;
  userId: string;
  trigger: {
    type: string;
    config: Record<string, any>;
  };
  actions: Array<{
    id: string;
    type: string;
    config: Record<string, any>;
    dependsOn?: string[];
  }>;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const ZapSchema: Schema = new Schema({
  name: { type: String, required: true },
  userId: { type: String, required: true, index: true },
  trigger: {
    type: { type: String, required: true },
    config: { type: Schema.Types.Mixed, default: {} }
  },
  actions: [{
    id: { type: String, required: true },
    type: { type: String, required: true },
    config: { type: Schema.Types.Mixed, default: {} },
    dependsOn: [{ type: String }]
  }],
  isActive: { type: Boolean, default: true }
}, {
  timestamps: true
});

export const Zap = mongoose.model<IZap>('Zap', ZapSchema);
