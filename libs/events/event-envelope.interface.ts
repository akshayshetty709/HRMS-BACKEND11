export interface EventActor {
  userId?: string;
  employeeId?: string;
  role?: string;
  email?: string;
  name?: string;
}

export interface EventSource {
  service: string;
  environment?: string;
  version?: string;
}

export interface EventAggregate {
  type: string;
  id: string;
}

export interface EventEnvelope<T = any> {
  eventId: string;
  eventType: string;
  eventVersion: number;
  occurredAt: string;
  tenantId: string;
  correlationId?: string;
  actor?: EventActor;
  source: EventSource;
  aggregate: EventAggregate;
  payload: T;
}
