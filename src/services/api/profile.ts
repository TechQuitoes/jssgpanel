import { apiRequest } from "@/lib/apiClient"
import type {
  ChangePasswordInput,
  ProfilePhotoResponse,
  ProfileResponse,
  ProfileUpdateInput,
  UserProfile,
} from "@/types"

/** Resolves the best display photo URL from a loaded profile. */
export function getProfilePhotoUrl(profile: UserProfile | null | undefined): string | null {
  if (!profile) return null
  return profile.member_photo_thumb_link || profile.thumb_url || profile.member_photo_link || null
}

/** `GET /profile` — loads the signed-in user's full profile from the backend. */
export async function getMyProfile(options?: { skipCache?: boolean }): Promise<UserProfile | null> {
  const payload = await apiRequest<ProfileResponse>("/profile", {
    auth: true,
    skipCache: options?.skipCache,
  })
  return payload?.profile ?? payload?.data ?? null
}

/** `PUT /profile` — updates the signed-in user's profile fields. */
export async function updateMyProfile(input: ProfileUpdateInput): Promise<UserProfile | null> {
  const payload = await apiRequest<ProfileResponse | null>("/profile", {
    method: "PUT",
    auth: true,
    body: input,
  })
  if (payload && typeof payload === "object") {
    return payload.profile ?? payload.data ?? null
  }
  return null
}

/** `POST /profile/photo` — uploads or replaces the signed-in user's profile photo. */
export async function uploadMyProfilePhoto(file: File): Promise<ProfilePhotoResponse> {
  const form = new FormData()
  form.append("photo", file)
  return apiRequest<ProfilePhotoResponse>("/profile/photo", {
    method: "POST",
    auth: true,
    body: form,
  })
}

/** `POST /auth/change-password` — changes the signed-in user's password. */
export async function changeMyPassword(input: ChangePasswordInput): Promise<void> {
  await apiRequest("/auth/change-password", {
    method: "POST",
    auth: true,
    body: input,
  })
}
