export interface Credentials {
  email: string;
  password: string;
}

export interface RegisterResponse {
  id: number;
  email: string;
}

export interface LoginResponse {
  token: string;
}

export interface ApiErrorBody {
  error: string;
  detail?: string;
}

export interface Profile {
  id: number;
  email: string;
  display_name: string | null;
  interests: string[] | null;
  bio: string | null;
}

export type PublicProfile = Omit<Profile, 'email'>;

export interface Recommendation {
  title: string;
  reason: string;
}

export interface CachedRecommendation extends Recommendation {
  generated_at: string;
}

export type MyRecommendationsResponse =
  | { cached: true; recommendations: CachedRecommendation[] }
  | { cached: false; recommendations: Recommendation[] };

export interface RefreshRecommendationsResponse {
  recommendations: Recommendation[];
}

export interface ProfileUpdateRequest {
  display_name: string;
  interests: string[];
  bio: string;
}

export interface ProfileUpdateResponse {
  ok: true;
}

export interface TokenPayload {
  sub: number;
  email: string;
  iat: number;
  exp: number;
}
