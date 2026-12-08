export interface PhotoData {
  base64: string;
  filename: string;
  mimeType: string;
}

export interface SubmitDelegationParams {
  college: string;
  clName: string;
  clPhone: string;
  aclName: string;
  aclPhone: string;
  clPhotoFile?: File | null;
  aclPhotoFile?: File | null;
  idempotencyKey?: string;
  institutionSecret?: string;
}

export interface SubmitDelegationResult {
  status: 'success' | 'duplicate' | 'exhausted' | 'busy' | 'error';
  refId: string;
  message: string;
  timestamp?: string;
  college?: string;
  clName?: string;
  clPhone?: string;
  aclName?: string;
  aclPhone?: string;
}

export const MAX_IMAGE_FILE_SIZE: number;
export const ALLOWED_IMAGE_TYPES: string[];
export const ALLOWED_IMAGE_EXTENSIONS: string[];

export function validateImageFile(file: File): boolean;
export function fileToBase64(file: File): Promise<PhotoData | null>;
export function generateMetGalaRefId(): string;
export function generateIdempotencyKey(): string;
export function submitDelegation(params: SubmitDelegationParams): Promise<SubmitDelegationResult>;
