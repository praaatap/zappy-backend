import mongoose, { Schema, Document } from 'mongoose';

export interface IExecution extends Document {
  zapId: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  triggerData: Record<string, any>;
  logs: Array<{
    actionId: string;
    status: 'success' | 'failed';
    output?: Record<string, any>;
    error?: string;
    timestamp: Date;
  }>;
  createdAt: Date;
  updatedAt: Date;
}

const ExecutionSchema: Schema = new Schema({
  zapId: { type: Schema.Types.ObjectId, ref: 'Zap', required: true, index: true },
  status: { type: String, enum: ['pending', 'running', 'completed', 'failed'], default: 'pending' },
  triggerData: { type: Schema.Types.Mixed, default: {} },
  logs: [{
    actionId: { type: String, required: true },
    status: { type: String, enum: ['success', 'failed'], required: true },
    output: { type: Schema.Types.Mixed },
    error: { type: String },
    timestamp: { type: Date, default: Date.now }
  }]
}, {
  timestamps: true
});

export const Execution = mongoose.model<IExecution>('Execution', ExecutionSchema);
