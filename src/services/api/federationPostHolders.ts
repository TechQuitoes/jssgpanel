import { apiRequest, unwrapItem, unwrapList } from "@/lib/apiClient"
import type {
  ApiEnvelope,
  FederationMemberAddFormInput,
  FederationMemberUpdateInput,
  FederationPostHolderCreateFormInput,
  FederationPostHolderListParams,
  FederationPostHolderListResult,
  FederationPostHolderMemberRecord,
  FederationPostHolderRecord,
  FederationPostHolderUpdateInput,
} from "@/types"

const BASE = "/federation-post-holders"

function buildListQuery(params: FederationPostHolderListParams): URLSearchParams {
  const page = Math.max(1, params.page ?? 1)
  const pageSize = Math.min(100, Math.max(1, params.pageSize ?? 20))
  const query = new URLSearchParams({
    page: String(page),
    page_size: String(pageSize),
  })
  if (params.search?.trim()) {
    query.set("search", params.search.trim())
  }
  return query
}

/**
 * List Federation Post Holders (`GET /federation-post-holders`).
 */
export async function getFederationPostHolders(
  params: FederationPostHolderListParams = {}
): Promise<FederationPostHolderListResult> {
  const payload = await apiRequest<ApiEnvelope<FederationPostHolderRecord[]>>(
    `${BASE}?${buildListQuery(params).toString()}`,
    { auth: true }
  )
  const items = unwrapList<FederationPostHolderRecord>(payload)
  const pagination = payload?.pagination

  return {
    items,
    total: pagination?.total ?? items.length,
    page: pagination?.page ?? params.page ?? 1,
    pageSize: pagination?.page_size ?? params.pageSize ?? 20,
    totalPages: pagination?.total_pages ?? 1,
  }
}

/**
 * Create a Federation Post Holder with members and optional photos
 * (`POST /federation-post-holders/form`).
 */
export async function createFederationPostHolderForm(
  input: FederationPostHolderCreateFormInput
): Promise<FederationPostHolderRecord> {
  const formData = new FormData()
  formData.append("name", input.name.trim())
  formData.append("sort_order", String(input.sort_order ?? 0))
  formData.append("is_active", String(input.is_active ?? true))

  let photoIndex = 0
  const membersPayload = input.members.map((member, index) => {
    const entry: {
      member_name: string
      designation: string | null
      sort_order: number
      photo_index?: number
    } = {
      member_name: member.member_name.trim(),
      designation: member.designation?.trim() || null,
      sort_order: member.sort_order ?? index,
    }
    if (member.photo) {
      entry.photo_index = photoIndex
      formData.append("photos", member.photo)
      photoIndex += 1
    }
    return entry
  })

  formData.append("members_json", JSON.stringify(membersPayload))

  const payload = await apiRequest<ApiEnvelope<FederationPostHolderRecord>>(`${BASE}/form`, {
    method: "POST",
    auth: true,
    body: formData,
  })
  return unwrapItem<FederationPostHolderRecord>(payload)
}

/**
 * Update a Federation Post Holder's details and members list
 * (`PATCH /federation-post-holders/{post_holder_id}`).
 */
export async function updateFederationPostHolder(
  postHolderId: string,
  input: FederationPostHolderUpdateInput
): Promise<FederationPostHolderRecord> {
  const payload = await apiRequest<ApiEnvelope<FederationPostHolderRecord>>(
    `${BASE}/${postHolderId}`,
    {
      method: "PATCH",
      auth: true,
      body: input,
    }
  )
  return unwrapItem<FederationPostHolderRecord>(payload)
}

/**
 * Delete an entire Federation Post Holder (`DELETE /federation-post-holders/{post_holder_id}`).
 */
export async function deleteFederationPostHolder(postHolderId: string): Promise<void> {
  await apiRequest(`${BASE}/${postHolderId}`, {
    method: "DELETE",
    auth: true,
  })
}

/**
 * Upload or replace a single existing member's profile photo
 * (`POST /federation-post-holders/{post_holder_id}/members/{member_id}/photo`).
 */
export async function uploadFederationMemberPhoto(
  postHolderId: string,
  memberId: string,
  file: File
): Promise<FederationPostHolderMemberRecord> {
  const formData = new FormData()
  formData.append("file", file)

  const payload = await apiRequest<ApiEnvelope<FederationPostHolderMemberRecord>>(
    `${BASE}/${postHolderId}/members/${memberId}/photo`,
    {
      method: "POST",
      auth: true,
      body: formData,
    }
  )
  return unwrapItem<FederationPostHolderMemberRecord>(payload)
}

/**
 * Delete a single existing member's profile photo
 * (`DELETE /federation-post-holders/{post_holder_id}/members/{member_id}/photo`).
 */
export async function deleteFederationMemberPhoto(
  postHolderId: string,
  memberId: string
): Promise<void> {
  await apiRequest(`${BASE}/${postHolderId}/members/${memberId}/photo`, {
    method: "DELETE",
    auth: true,
  })
}

/**
 * Add a single member (with optional photo) to an existing Federation Post Holder
 * (`POST /federation-post-holders/{post_holder_id}/members/form`).
 */
export async function addFederationMemberForm(
  postHolderId: string,
  input: FederationMemberAddFormInput
): Promise<FederationPostHolderMemberRecord> {
  const formData = new FormData()
  formData.append("member_name", input.member_name.trim())
  if (input.designation?.trim()) {
    formData.append("designation", input.designation.trim())
  }
  if (input.sort_order !== undefined) {
    formData.append("sort_order", String(input.sort_order))
  }
  if (input.photo) {
    formData.append("photo", input.photo)
  }

  const payload = await apiRequest<ApiEnvelope<FederationPostHolderMemberRecord>>(
    `${BASE}/${postHolderId}/members/form`,
    {
      method: "POST",
      auth: true,
      body: formData,
    }
  )
  return unwrapItem<FederationPostHolderMemberRecord>(payload)
}

/**
 * Update a single existing member (`PATCH /federation-post-holders/{post_holder_id}/members/{member_id}`).
 */
export async function updateFederationMember(
  postHolderId: string,
  memberId: string,
  input: FederationMemberUpdateInput
): Promise<FederationPostHolderMemberRecord> {
  const payload = await apiRequest<ApiEnvelope<FederationPostHolderMemberRecord>>(
    `${BASE}/${postHolderId}/members/${memberId}`,
    {
      method: "PATCH",
      auth: true,
      body: input,
    }
  )
  return unwrapItem<FederationPostHolderMemberRecord>(payload)
}

/**
 * Delete a single existing member (`DELETE /federation-post-holders/{post_holder_id}/members/{member_id}`).
 */
export async function deleteFederationMember(
  postHolderId: string,
  memberId: string
): Promise<void> {
  await apiRequest(`${BASE}/${postHolderId}/members/${memberId}`, {
    method: "DELETE",
    auth: true,
  })
}
