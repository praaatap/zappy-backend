export interface ZapPayload {
  userId: string;
  zapId: string;
  data: Record<string, any>;
}

export interface WorkflowExecutionResult {
  executionId: string;
  status: 'success' | 'failed' | 'running';
  startedAt: string;
  finishedAt?: string;
}
