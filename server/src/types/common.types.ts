export interface ApiErrorItem {
  path: string;
  message: string;
}

export interface ApiErrorBody {
  success: false;
  message: string;
  errors?: ApiErrorItem[];
}