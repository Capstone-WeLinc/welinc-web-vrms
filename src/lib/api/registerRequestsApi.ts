import api from './axios';

/** Spec 0029 (child 0005), AC-32: a truck VMMS doesn't have yet, asked for from the new ticket form. */
export interface RegisterRequest {
  id: string;
  plateNumber: string;
  model: string;
  garageName: string | null;
  note: string | null;
  requestedByName: string;
  /** Ready once a truck with the plate arrives through the sync. */
  status: 'WAITING' | 'READY';
  vehicleId: string | null;
  /** The send to VMMS; FAILED until VMMS ships its receiver. */
  deliveryStatus: 'PENDING' | 'SENT' | 'FAILED' | 'DISMISSED' | null;
  createdAt: string;
  readyAt: string | null;
}

export interface CreateRegisterRequest {
  plateNumber: string;
  model: string;
  garageId?: string;
  note?: string;
}

export async function listRegisterRequests(): Promise<RegisterRequest[]> {
  const response = await api.get<{ items: RegisterRequest[] }>('/vrms/register-requests', { quiet: true });
  return response.data.items;
}

/** 409 REGISTER_REQUEST_PENDING while one waits for the plate; 409 VEHICLE_EXISTS when VMMS already has it. */
export async function createRegisterRequest(body: CreateRegisterRequest): Promise<RegisterRequest> {
  const response = await api.post<RegisterRequest>('/vrms/register-requests', body);
  return response.data;
}
