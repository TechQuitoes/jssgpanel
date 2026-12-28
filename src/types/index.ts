export type MemberStatus = "active" | "inactive"
export type RegistrationStatus = "pending" | "approved" | "rejected"
export type GenericStatus = "active" | "inactive" | "draft" | "archived"
export type PaymentStatus = "paid" | "partial" | "overdue" | "unpaid"
export type TransactionStatus = "success" | "pending" | "failed" | "refunded"
export type EventStatus = "upcoming" | "ongoing" | "completed" | "cancelled"
export type PublishStatus = "draft" | "published" | "scheduled"
export type AdStatus = "pending" | "approved" | "active" | "expired" | "rejected"
export type NotificationType = "info" | "success" | "warning" | "emergency"
export type NotificationStatus = "sent" | "scheduled" | "draft"

export interface Member {
  id: string
  regNo: string
  name: string
  email: string
  phone: string
  dob: string
  gender: "Male" | "Female" | "Other"
  occupation: string
  groupId: string
  city: string
  state: string
  address: string
  familySize: number
  joinedOn: string
  status: MemberStatus
}

export type MembershipStatus = "PENDING" | "APPROVED" | "REJECTED" | "BLOCKED" | "INACTIVE"

export interface ApiPagination {
  page: number
  page_size: number
  total: number
  total_pages: number
}

export interface ApiEnvelope<T> {
  success: boolean
  message: string
  data: T
  pagination?: ApiPagination
}

export interface UserRole {
  id: string
  name: string
  description: string | null
}

export interface UserAccount {
  id: string
  email: string | null
  phone_number: string | null
  full_name: string
  is_active: boolean
  is_email_verified: boolean
  is_phone_verified: boolean
  last_login_at: string | null
  role: UserRole | null
  group_id?: string | null
  group_name?: string | null
  created_at: string
  updated_at: string
}

export interface AuthTokens {
  access_token: string
  refresh_token: string
  token_type: string
  expires_in: number
}

/**
 * `POST /auth/login` and `GET /auth/me` are the only two endpoints that answer without the
 * `{ success, message, data }` envelope — the token sits at `tokens.access_token` and the
 * user at `user`.
 */
export interface AuthLoginResponse {
  user: UserAccount
  tokens: AuthTokens
}

export interface UserCreateInput {
  email: string
  password: string
  full_name: string
  phone_number?: string | null
  role_name?: string | null
  is_active?: boolean
}

export interface MemberFamilyMember {
  id?: string
  name: string
  relationship_type: string
  date_of_birth?: string | null
  occupation?: string | null
  contact_phone?: string | null
  is_visible?: boolean
}

export interface MemberProfessionalInfo {
  id?: string
  occupation?: string | null
  company_name?: string | null
  designation?: string | null
  industry?: string | null
  business_phone?: string | null
  business_email?: string | null
  business_address?: string | null
  website?: string | null
  is_visible_in_directory?: boolean
}

export interface MemberRecord {
  full_name: string
  member_dob: string | null
  member_photo_link: string | null
  spouse_name: string | null
  spouse_mobile: string | null
  spouse_dob: string | null
  spouse_photo_link: string | null
  spouse_education: string | null
  spouse_occupation: string | null
  spouse_blood_group: string | null
  anniversary_date: string | null
  family_member_count: string | null
  son_name: string | null
  son_dob: string | null
  son_education: string | null
  son_occupation: string | null
  daughter_name: string | null
  daughter_dob: string | null
  daughter_education: string | null
  daughter_occupation: string | null
  unmarried_son1_details: string | null
  unmarried_son1_dob: string | null
  unmarried_son1_education: string | null
  unmarried_son1_occupation: string | null
  unmarried_son2_details: string | null
  unmarried_son2_dob: string | null
  unmarried_son2_education: string | null
  unmarried_son2_occupation: string | null
  unmarried_son3_details: string | null
  unmarried_son3_dob: string | null
  unmarried_son3_education: string | null
  unmarried_son3_occupation: string | null
  unmarried_daughter1_details: string | null
  unmarried_daughter1_dob: string | null
  unmarried_daughter1_education: string | null
  unmarried_daughter1_occupation: string | null
  unmarried_daughter2_details: string | null
  unmarried_daughter2_dob: string | null
  unmarried_daughter2_education: string | null
  unmarried_daughter2_occupation: string | null
  unmarried_daughter3_details: string | null
  unmarried_daughter3_dob: string | null
  unmarried_daughter3_education: string | null
  unmarried_daughter3_occupation: string | null
  member_education: string | null
  member_occupation: string | null
  company_name: string | null
  group_designation: string | null
  social_group_name: string | null
  social_group_association_name: string | null
  interest_fields: string | null
  business_address: string | null
  business_designation: string | null
  address: string | null
  city: string | null
  area: string | null
  phone_number: string
  email: string | null
  id: string
  /** null when the member has no linked login account (e.g. imported members). */
  user_id: string | null
  group_id: string | null
  /** Every group this member belongs to; the first priority is the primary. */
  group_memberships?: MemberGroupMembership[]
  location_id: string | null
  first_name: string | null
  middle_name: string | null
  last_name: string | null
  gender: string | null
  date_of_birth: string | null
  blood_group: string | null
  profile_photo_url: string | null
  contact_email: string | null
  contact_phone: string | null
  address_line: string | null
  occupation_summary: string | null
  membership_number: string | null
  membership_status: MembershipStatus
  joined_at: string | null
  approved_at: string | null
  rejection_reason: string | null
  is_profile_complete: boolean
  /** null for a community member with no linked login account. */
  user: UserAccount | null
  family_members: MemberFamilyMember[]
  professional_info: MemberProfessionalInfo[]
  created_at: string
  updated_at: string
}

export interface MemberGroupMembership {
  id: string
  group_id: string
  group_name: string | null
  group_code: string | null
  priority: number
  is_primary: boolean
  joined_at: string | null
}

/** A member's additive group memberships, primary first. */
export type MemberGroupMemberships = MemberGroupMembership[]

export interface MemberCreateInput {
  full_name: string
  phone_number: string
  /** Optional: a community member record does not require a login account. */
  user_id?: string | null
  member_dob?: string | null
  member_photo_link?: string | null
  spouse_name?: string | null
  spouse_mobile?: string | null
  spouse_dob?: string | null
  spouse_photo_link?: string | null
  spouse_education?: string | null
  spouse_occupation?: string | null
  spouse_blood_group?: string | null
  anniversary_date?: string | null
  family_member_count?: string | null
  son_name?: string | null
  son_dob?: string | null
  son_education?: string | null
  son_occupation?: string | null
  daughter_name?: string | null
  daughter_dob?: string | null
  daughter_education?: string | null
  daughter_occupation?: string | null
  unmarried_son1_details?: string | null
  unmarried_son1_dob?: string | null
  unmarried_son1_education?: string | null
  unmarried_son1_occupation?: string | null
  unmarried_son2_details?: string | null
  unmarried_son2_dob?: string | null
  unmarried_son2_education?: string | null
  unmarried_son2_occupation?: string | null
  unmarried_son3_details?: string | null
  unmarried_son3_dob?: string | null
  unmarried_son3_education?: string | null
  unmarried_son3_occupation?: string | null
  unmarried_daughter1_details?: string | null
  unmarried_daughter1_dob?: string | null
  unmarried_daughter1_education?: string | null
  unmarried_daughter1_occupation?: string | null
  unmarried_daughter2_details?: string | null
  unmarried_daughter2_dob?: string | null
  unmarried_daughter2_education?: string | null
  unmarried_daughter2_occupation?: string | null
  unmarried_daughter3_details?: string | null
  unmarried_daughter3_dob?: string | null
  unmarried_daughter3_education?: string | null
  unmarried_daughter3_occupation?: string | null
  member_education?: string | null
  member_occupation?: string | null
  company_name?: string | null
  group_designation?: string | null
  social_group_name?: string | null
  social_group_association_name?: string | null
  interest_fields?: string | null
  business_address?: string | null
  business_designation?: string | null
  address?: string | null
  city?: string | null
  area?: string | null
  email?: string | null
  group_id?: string | null
  /** Ordered group selection: the first group is primary. */
  group_ids?: string[] | null
  location_id?: string | null
  first_name?: string | null
  middle_name?: string | null
  last_name?: string | null
  gender?: string | null
  date_of_birth?: string | null
  blood_group?: string | null
  profile_photo_url?: string | null
  contact_email?: string | null
  contact_phone?: string | null
  address_line?: string | null
  occupation_summary?: string | null
  membership_number?: string | null
  password?: string | null
}

/**
 * `PATCH /members/{id}` accepts every create field except `user_id`: profile
 * columns (`full_name`, `phone_number`, `member_*`, `spouse_*`, ...) plus the
 * members columns, each optional and each left alone when absent.
 */
export type MemberPatchInput = Partial<Omit<MemberCreateInput, "user_id">>

/**
 * `GET /members/{id}`, `PATCH /members/{id}` and `POST /members/{id}/approve` answer
 * with the full list-item shape (`MemberListItemOut`): members columns plus every
 * profile column, so a detail response can be merged straight over a list row.
 */
export type MemberDetail = Pick<MemberRecord, "id"> & Partial<MemberRecord>

export interface Registration {
  id: string
  regNo: string
  name: string
  email: string
  phone: string
  gender: "Male" | "Female" | "Other"
  dob: string
  groupId: string
  city: string
  proposal: string
  appliedOn: string
  status: RegistrationStatus
  reviewedBy?: string
  reviewedOn?: string
  notes?: string
}

/**
 * A mock post holder, used by the mock database only. The panel reads the
 * real post holders from `GET /api/v1/trustees/board` (`TrusteeRecord`).
 */
export interface MockPostHolder {
  id: string
  name: string
  designation:
    | "President"
    | "Vice President"
    | "Secretary"
    | "Joint Secretary"
    | "Treasurer"
    | "Post Holder"
  groupId: string
  city: string
  phone: string
  email: string
  tenureFrom: string
  tenureTo: string
  status: "active" | "inactive"
}

/**
 * A board seat of the `trustees` table, exactly as `GET /api/v1/trustees/board`
 * returns it (`TrusteeOut`).
 *
 * A seat is the post holder the panel manages: who holds which office, in
 * which social group and for which term.
 */
export interface TrusteeRecord {
  id: string
  user_id: string | null
  member_id: string | null
  group_id: string | null
  first_name: string
  last_name: string
  designation: string
  contact_email: string | null
  contact_phone: string | null
  profile_photo_url: string | null
  term_start: string | null
  term_end: string | null
  is_active: boolean
  is_current: boolean
  sort_order: number
  created_at: string
  updated_at: string
}

/**
 * A post holder of the directory, exactly as `GET /api/v1/trustees` returns it
 * (`MemberTrusteeOut`): a member whose linked account is an admin or whose group
 * designation is a recognised post-holder office.
 */
export interface MemberTrusteeRecord {
  id: string
  member_id: string
  group_id: string | null
  group_name: string | null
  first_name: string
  last_name: string
  full_name: string
  role?: string | null
  designation: string
  contact_email: string | null
  contact_phone: string | null
  profile_photo_url: string | null
  city: string | null
  membership_status: string
  membership_number: string | null
  joined_at: string | null
  created_at: string
  updated_at: string
}

/** Payload for `POST /api/v1/trustees`. */
export interface TrusteeCreateInput {
  group_id: string
  first_name: string
  last_name: string
  designation: string
  /** The member this seat belongs to; the API mirrors the designation onto them. */
  member_id?: string | null
  user_id?: string | null
  contact_email?: string | null
  contact_phone?: string | null
  profile_photo_url?: string | null
  term_start?: string | null
  term_end?: string | null
  is_active?: boolean
  is_current?: boolean
  sort_order?: number
}

/** Payload for `PATCH /api/v1/trustees/{id}`: every field is optional. */
export type TrusteeUpdateInput = Partial<TrusteeCreateInput>

export interface SocialGroup {
  id: string
  code: string
  name: string
  city: string
  state: string
  chairperson: string
  contact: string
  email: string
  memberCount: number
  category: string
  foundedYear: number
  status: "active" | "inactive"
}

export interface GroupAdmin {
  id: string
  full_name: string
  email: string | null
  phone_number: string | null
  is_active: boolean
}

/** A `social_groups` row exactly as `GET /api/v1/groups` returns it. */
export interface GroupRecord {
  id: string
  name: string
  name_hi: string | null
  description: string | null
  contact_name: string | null
  contact_email: string | null
  contact_phone: string | null
  address: string | null
  city: string | null
  state: string | null
  logo_url: string | null
  status: string
  is_active: boolean
  location_id: string | null
  admins: GroupAdmin[]
  /** Number of linked members; supplied by the Group List endpoint. */
  member_count?: number | null
  created_at: string
  updated_at: string
}

/** Payload for `POST /api/v1/groups` and `PATCH /api/v1/groups/{id}`. */
export interface GroupInput {
  name: string
  name_hi?: string | null
  description?: string | null
  contact_name?: string | null
  contact_email?: string | null
  contact_phone?: string | null
  address?: string | null
  city?: string | null
  state?: string | null
  logo_url?: string | null
  status?: string
  is_active?: boolean
  location_id?: string | null
  /**
   * `POST /groups` only: the account created (or promoted) as this group's
   * GROUP_ADMIN, together with its member record. Must be sent as a pair.
   */
  admin_name?: string | null
  admin_phone_number?: string | null
}

/** An item of `GET /api/v1/groups/{id}/members`. */
export interface GroupMember {
  id: string
  full_name: string
  first_name: string | null
  last_name: string | null
  membership_number: string | null
  membership_status: string
  group_id?: string | null
  group_ids?: string[]
  contact_email: string | null
  contact_phone: string | null
  profile_photo_url: string | null
  /** Member role (e.g. SUPER_ADMIN, GROUP_ADMIN, MEMBER) */
  role?: string | null
  role_name?: string | null
  /** Linked login account; null for imported members with no user. */
  user_id?: string | null
}

export interface City {
  id: string
  name: string
  state: string
  region: string
  groupCount: number
  memberCount: number
  status: "active" | "inactive"
}

export interface CommunityInfo {
  id: string
  title: string
  category: string
  content: string
  featured: boolean
  updatedBy: string
  updatedOn: string
  status: "published" | "draft"
}

export interface CommunityEvent {
  id: string
  title: string
  category: string
  date: string
  time: string
  location: string
  city: string
  organizerId: string
  attendeeCount: number
  capacity: number
  status: EventStatus
  description: string
}

/**
 * An event as the API returns it (`GET /events` row, `EventOut`).
 *
 * The date and the time are wall-clock values the way a person writes them
 * down: `event_date` is `dd/mm/yyyy` and `event_time` is a 24-hour `HH:MM`.
 * `time_frame` says where the event sits relative to now and is recomputed by
 * the API on every read, so it is never stale.
 */
export interface EventRecord {
  id: string
  title: string
  title_hi: string | null
  description: string | null
  event_date: string | null
  event_time: string | null
  starts_at: string
  ends_at: string | null
  venue_name: string | null
  venue_address: string | null
  cover_image_url: string | null
  /** `ANNUAL`, `FUNDRAISER`, … or `OTHER` (which carries `event_type_other`). */
  event_type: string
  event_type_other: string | null
  host_id: string | null
  host_name: string | null
  host_contact_number: string | null
  /** `PAST`, `UPCOMING` (within 7 days) or `FUTURE`. */
  time_frame: string | null
  /** `DRAFT`, `PUBLISHED`, `CANCELLED` or `COMPLETED`. */
  status: string
  is_public: boolean
  max_attendees: number | null
  registration_required: boolean
  group_id: string | null
  /** Every social group selected for the event (the primary group is first). */
  group_ids?: string[]
  location_id: string | null
  /** How many gallery images the event holds. */
  image_count: number
  created_at: string
  updated_at: string
}

/** One image in an event's gallery. */
export interface EventImageRecord {
  id: string
  event_id: string
  url: string
  position: number
  created_at: string
}

/** An event together with its gallery (`GET /events/{id}`). */
export interface EventDetail extends EventRecord {
  images: EventImageRecord[]
}

/** One option of the event-type select (`GET /events/event-types`). */
export interface EventTypeOption {
  value: string
  label: string
}

/** Payload for `POST /events`. */
export interface EventCreateInput {
  title: string
  /** `dd/mm/yyyy`. */
  event_date: string
  /** 24-hour `HH:MM`. */
  event_time: string
  venue_name?: string | null
  description?: string | null
  event_type: string
  /** Required when `event_type` is `OTHER`. */
  event_type_other?: string | null
  host_name?: string | null
  host_contact_number?: string | null
  group_id?: string | null
  /** Social groups that may see the event. At least one is required. */
  group_ids?: string[] | null
  /**
   * The instant the date and time refer to. The current API derives it from
   * the date and the time and ignores this; an older one only knows the
   * instant, so it is sent along.
   */
  starts_at?: string | null
  /**
   * The instant the event ends, the same way `starts_at` is sent. The API
   * keeps it as it is given; an event without an end leaves it out.
   */
  ends_at?: string | null
}

/** Payload for `PATCH /events/{id}` — every field optional, only what is sent changes. */
export type EventPatchInput = Partial<EventCreateInput>

/**
 * A Jain Tirth as the API returns it (`GET /api/v1/jain-tirths` row).
 *
 * The date is kept in the panel's form only; the current API does not store
 * it, so it is optional on the record.
 */
export interface JainTirthRecord {
  id: string
  title: string
  title_hi?: string | null
  description: string | null
  /** Kept in the form; the current API does not return or store it. */
  tirth_date?: string | null
  location: string | null
  state?: string | null
  city?: string | null
  website_url?: string | null
  cover_image_url: string | null
  /** `DRAFT`, `PUBLISHED`, `CANCELLED` or `COMPLETED`. */
  status: string
  is_public: boolean
  group_id: string | null
  contact_person?: string | null
  contact_number?: string | null
  contact_person_name_1?: string | null
  contact_person_phone_1?: string | null
  contact_person_name_2?: string | null
  contact_person_phone_2?: string | null
  contacts?: JainTirthContact[] | null
  /** How many gallery images the Jain Tirth holds. */
  image_count?: number
  created_at: string
  updated_at: string
}

/** One image in a Jain Tirth's gallery. */
export interface JainTirthImageRecord {
  id: string
  jain_tirth_id?: string
  url: string
  position: number
  created_at: string
}

/** A Jain Tirth together with its gallery (`GET /jain-tirths/{id}`). */
export interface JainTirthDetail extends JainTirthRecord {
  images: JainTirthImageRecord[]
}

/** Payload for `POST /api/v1/jain-tirths`. */
export interface JainTirthContact {
  name?: string | null
  phone?: string | null
}

export interface JainTirthCreateInput {
  title: string
  description?: string | null
  location?: string | null
  state?: string | null
  city?: string | null
  website_url?: string | null
  cover_image_url?: string | null
  status?: string
  is_public?: boolean
  /** Kept in the form; the current API ignores it. */
  tirth_date?: string | null
  group_id?: string | null
  contact_person?: string | null
  contact_number?: string | null
  contact_person_name_1?: string | null
  contact_person_phone_1?: string | null
  contact_person_name_2?: string | null
  contact_person_phone_2?: string | null
  contacts?: JainTirthContact[] | null
}

/** Payload for `PATCH /jain-tirths/{id}` — every field optional, only what is sent changes. */
export type JainTirthPatchInput = Partial<JainTirthCreateInput>

export interface Announcement {
  id: string
  title: string
  category: string
  summary: string
  author: string
  publishedOn: string
  publishStatus: PublishStatus
  pinned: boolean
}

export interface Notification {
  id: string
  title: string
  message: string
  type: NotificationType
  audience: string
  groups: string[]
  sentBy: string
  sentOn: string
  status: NotificationStatus
  delivered: number
  opened: number
}

export type AppNotificationCategory = "contribution" | "group_payment" | "ad_payment" | "payment" | "general"

export interface ApiNotificationRecord {
  id: string
  recipient_id?: string | null
  title: string
  body?: string | null
  data?: string | null
  notification_type: string
  entity_type?: string | null
  entity_id?: string | null
  is_read: boolean
  read_at?: string | null
  sent_at?: string | null
  created_at: string
  updated_at: string
  category?: string | null
  amount?: number | null
  donor_name?: string | null
  group_name?: string | null
  receipt_no?: string | null
  transaction_id?: string | null
  order_id?: string | null
  link?: string | null
}

export interface ApiUnreadNotificationsData {
  unread_count: number
  items: ApiNotificationRecord[]
}

export interface AppNotificationItem {
  id: string
  category: AppNotificationCategory
  title: string
  message: string
  amount?: number | null
  donorName?: string | null
  groupName?: string | null
  receiptNo?: string | null
  transactionId?: string | null
  orderId?: string | null
  notificationType?: string
  timestamp: string
  read: boolean
  link?: string | null
}

export type AdPaymentMode = "TEST_BYPASS" | "RAZORPAY"

export type AdPlanTargetRole = "ALL" | "GUEST" | "MEMBER" | "GROUP_ADMIN" | "SUPER_ADMIN"

export interface AdvertisementConfig {
  payment_mode: AdPaymentMode
  razorpay_enabled: boolean
  require_approval: boolean
  razorpay_key_id?: string | null
}

export interface AdvertisementConfigUpdate {
  payment_mode?: AdPaymentMode
  razorpay_enabled?: boolean
  require_approval?: boolean
}

export interface SubscriptionDurationOption {
  id?: string
  target_role?: AdPlanTargetRole
  duration_type?: "DAYS" | "MONTHS"
  duration_value?: number
  months: number
  label: string
  description: string
  price: number | string
  currency: string
  sort_order?: number
  is_active?: boolean
  is_default: boolean
}

export interface AdPlanInput {
  target_role: AdPlanTargetRole
  label: string
  description?: string | null
  duration_type: "DAYS" | "MONTHS"
  duration_value: number
  price: number
  currency?: string
  sort_order?: number
  is_active?: boolean
  is_default?: boolean
}

export interface Advertisement {
  id: string
  title: string
  person_name?: string | null
  mobile_number?: string | null
  description?: string | null
  media_url?: string | null
  media_type?: string
  cover_image_url?: string | null
  large_image_url?: string | null
  amount?: number | null
  subscription_months?: number | null
  subscription_plan_id?: string | null
  plan_label?: string | null
  duration_type?: string | null
  duration_value?: number | null
  currency?: string | null
  purchased_at?: string | null
  subscription_start_date?: string | null
  subscription_expiry_date?: string | null
  placement?: string
  start_date?: string | null
  end_date?: string | null
  target_url?: string | null
  status: string // "APPROVED" | "PENDING" | "REJECTED" | "EXPIRED" | "active" etc.
  is_active?: boolean
  payment_status?: string | null
  payment_mode?: string | null
  payment_id?: string | null
  transaction_id?: string | null
  payment_method?: string | null
  group_id?: string | null
  group_name?: string | null
  advertiser_id?: string | null
  approved_by?: string | null
  approvedBy?: string
  approved_at?: string | null
  rejection_reason?: string | null
  advertiser_type?: "GROUP" | "GUEST" | string
  guest_plan_id?: string | null
  guest_plan_label?: string | null
  submitted_at?: string | null
  admin_notes?: string | null
  paid_at?: string | null
  razorpay_order_id?: string | null
  razorpay_payment_id?: string | null
  created_at?: string
  updated_at?: string

  // Backward compatibility fields:
  advertiser?: string
  type?: "Banner" | "Sidebar" | "Popup" | "Sponsored Post"
  mediaLabel?: string
  startDate?: string
  endDate?: string
  spend?: number
  submittedBy?: string
  submittedOn?: string
  postBy?: string
  impressions?: number
  clicks?: number
  personName?: string
  mobileNumber?: string
  coverImageUrl?: string
  largeImageUrl?: string
}

export interface AdvertisementCreateInput {
  title: string
  person_name?: string
  mobile_number?: string
  group_id?: string | null
  start_date?: string
  end_date?: string
  subscription_months?: number
  amount?: number | null
  description?: string
  placement?: string
  target_url?: string
  cover_image_url?: string
  large_image_url?: string
}

export interface AdvertisementUpdateInput {
  title?: string
  person_name?: string
  mobile_number?: string
  group_id?: string | null
  start_date?: string
  end_date?: string
  subscription_months?: number
  amount?: number | null
  description?: string
  placement?: string
  target_url?: string
  status?: string
  is_active?: boolean
  cover_image_url?: string
  large_image_url?: string
}

export interface AdvertisementRenewInput {
  plan_id?: string
  subscription_months: number
  amount?: number
  start_date?: string
  end_date?: string
  payment_method?: string
  payment_status?: string
  transaction_id?: string
}

export interface AdvertisementRenewResult {
  advertisement: Advertisement
  payment_mode?: string
  payment_required?: boolean
  payment_status?: string
  payment?: AdvertisementPaymentOrderResult | null
}

export interface AdvertisementPaymentOrderResult {
  order_id: string
  razorpay_order_id: string
  razorpay_key_id: string
  amount: number
  currency: string
  advertisement_id: string
  title: string
}

export interface AdvertisementPaymentVerifyInput {
  razorpay_order_id: string
  razorpay_payment_id: string
  razorpay_signature: string
}

export interface AdvertisementManualPaymentInput {
  payment_method: "CASH" | "UPI" | "CHEQUE" | "BANK_TRANSFER" | "WAIVED"
  transaction_id?: string
  notes?: string
  amount?: number
  auto_approve?: boolean
}

export interface AdvertisementPaymentLinkResult {
  payment_link_id: string
  short_url: string
  amount: number
  currency: string
}


export interface SubscriptionPriceUpdate {
  months: number
  price: number
}

export interface GuestAdPlan {
  id: string
  label: string
  description?: string | null
  duration_type: "DAYS" | "MONTHS"
  duration_value: number
  months: number
  price: number | string
  currency: string
  sort_order: number
  is_active: boolean
  is_default: boolean
  created_at?: string
  updated_at?: string
}

export interface GuestAdPlanInput {
  label: string
  description?: string | null
  duration_type: "DAYS" | "MONTHS"
  duration_value: number
  price: number
  currency?: string
  sort_order?: number
  is_active?: boolean
  is_default?: boolean
}

export interface GuestAdSummary {
  total_guest_ads: number
  pending_approval: number
  approved_live: number
  rejected: number
  expired: number
  unpaid_drafts: number
  total_revenue: number
}

export interface AdvertisementListParams {
  page?: number
  page_size?: number
  group_id?: string
  status?: string
  placement?: string
  advertiser_type?: string
  payment_status?: string
  active_only?: boolean
  include_all?: boolean
  search?: string
}

export interface AdvertisementSummary {
  total: number
  active: number
  pending_approval: number
  rejected: number
  expired: number
  drafts: number
  total_revenue: number
}

export interface AdvertisementListResponse {
  items: Advertisement[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

export interface GuestAdPaymentListResponse extends AdvertisementListResponse {
  summary: GuestAdSummary
}

export type PermissionKey =
  | "members.view"
  | "members.manage"
  | "registrations.approve"
  | "postHolders.manage"
  | "groups.manage"
  | "locations.manage"
  | "community.manage"
  | "events.manage"
  | "news.manage"
  | "notifications.send"
  | "ads.approve"
  | "roles.manage"
  | "reports.view"
  | "fees.manage"
  | "payments.view"
  | "payments.refund"

export interface Role {
  id: string
  name: string
  description: string
  type: "System" | "Custom"
  users: number
  permissions: Record<PermissionKey, boolean>
}

export interface AdminUser {
  id: string
  name: string
  email: string
  roleId: string
  status: "active" | "inactive"
  lastLogin: string
  memberSince: string
}

export interface FeeConfig {
  groupId: string
  fiscalYear: string
  amount: number
  dueDate: string
  lateFee: number
  cycle: string
  status: "open" | "closed"
  collected: number
  collectionRate: number
  totalMembers: number
  paidMembers: number
}

export interface PaymentTransaction {
  id: string
  txnNo: string
  receiptNo: string
  payerName: string
  groupId: string
  fiscalYear: string
  amount: number
  method: "UPI" | "Bank Transfer" | "Cheque" | "Cash" | "Card"
  status: TransactionStatus
  paidOn: string
  remark: string
}

/** Status values returned by the payment API (uppercase, unlike the legacy mock statuses). */
export type ApiPaymentStatus = "PENDING" | "SUCCESS" | "FAILED" | "REFUNDED" | "CANCELLED"

/** A nested transaction row from `PaymentOut.transactions`. */
export interface PaymentTransactionRecord {
  id: string
  payment_id: string
  transaction_type: string
  status: string
  provider_transaction_id: string | null
  amount: string | number | null
  created_at: string
}

/** A payment row exactly as `GET /api/v1/payments` returns it. */
export interface PaymentRecord {
  id: string
  member_id: string | null
  group_id?: string | null
  group_name?: string | null
  total_members?: number | null
  total_amount?: string | number | null
  fee_id: string | null
  order_id: string
  amount: string | number
  currency: string
  status: string
  workflow?: string | null
  provider: string
  provider_reference: string | null
  paid_at: string | null
  expires_at: string | null
  transactions: PaymentTransactionRecord[]
  created_at: string
  updated_at: string
}

export interface PaymentListParams {
  memberId?: string
  groupOnly?: boolean
  page?: number
  pageSize?: number
}

export interface GroupObligationRecord {
  id: string
  group_id: string
  group_name: string
  billing_period: string
  member_count: number
  member_count_snapshot?: number | null
  rate_per_member: number
  expected_amount: number
  collected_amount: number
  pending_amount: number
  collection_percentage: number
  status: "UNPAID" | "PARTIAL" | "PAID" | "NOT_APPLICABLE" | "OVERPAID_REVIEW" | string
  due_date?: string | null
  active_payment_link_id: string | null
  active_payment_link_url: string | null
  created_at: string
  updated_at: string
}

export interface PaymentSettings {
  rate_per_member: number
  billing_period: string
  due_date: string
  late_fee: number
  allow_partial_payments: boolean
  min_partial_amount: number
  payment_gateway: string
  razorpay_key_id: string
  allowed_payment_methods: string[]
  apply_to_existing_obligations?: boolean
}

export interface GroupPaymentTransaction {
  id: string
  payment_id: string
  transaction_type: string
  status: string
  amount: number | null
  payment_method: string | null
  razorpay_order_id: string | null
  razorpay_payment_id: string | null
  razorpay_payment_link_id: string | null
  provider_transaction_id: string | null
  receipt_no?: string | null
  receipt_url?: string | null
  paid_at: string | null
  created_at: string
}

export interface GroupPaymentDetail {
  obligation: GroupObligationRecord
  transactions: GroupPaymentTransaction[]
}

export interface PaymentSummaryData {
  total_expected: number
  total_collected: number
  total_outstanding: number
  total_transactions: number
}

export interface GroupPaymentOrderCreateResponse {
  order_id: string
  razorpay_order_id: string
  razorpay_key_id: string
  amount: number
  currency: string
  group_id: string
  group_name: string
  obligation_id: string
  status: string
}

export interface GroupPaymentLinkResponse {
  payment_link_id: string
  short_url: string
  amount: number
  currency: string
  group_id: string
  group_name: string
  obligation_id: string
  status: string
}

export interface PaymentListResult {
  payments: PaymentRecord[]
  pagination: ApiPagination | null
}

export interface DashboardStats {
  totalMembers: number
  totalGroups?: number
  totalAdvertisements?: number
  activeGroups: number
  pendingRegistrations: number
  totalLocations: number
  collectedThisYear: number
  outstandingFees: number
  upcomingEvents: number
  activeAds: number
  newMembersThisMonth: number
  totalPostHolders?: number
  totalCities?: number
  totalGuests?: number
}

export interface DashboardActivity {
  id: string
  title: string
  detail: string
  time: string
  timestamp?: number
  type: "member" | "event" | "ad" | "group"
}

export interface DashboardEventItem {
  id: string
  date: string
  title: string
  venue: string
  status: string
}

export interface GuestRecord {
  id: string
  full_name: string
  phone_number: string
  email?: string | null
  is_active: boolean
  status: "PENDING" | "APPROVED" | string
  role?: string
  tag?: string
  created_at: string
  updated_at?: string
  last_login_at?: string | null
  group_name?: string | null
  member_name?: string | null
  related_group?: string | null
  related_member?: string | null
}

export interface GuestListResult {
  guests: GuestRecord[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

export interface GuestApprovePayload {
  status?: "APPROVED" | "REJECTED" | string
  rejection_reason?: string | null
}


export interface MemberGrowthPoint {
  month: string
  members: number
}

export interface CollectionPoint {
  month: string
  collected: number
  target: number
}

export interface GroupCollection {
  groupId: string
  name: string
  collected: number
  outstanding: number
}

export interface RegistrationTrendPoint {
  month: string
  applied: number
  approved: number
  rejected: number
}

export interface ContributionRecord {
  id: string
  order_id: string
  transaction_id: string | null
  receipt_no?: string | null
  receipt_url?: string | null
  amount: number
  currency: string
  status: string
  group_id: string | null
  group_name: string | null
  member_id: string | null
  member_name?: string | null
  donor_name?: string | null
  donor_phone?: string | null
  payment_method?: string | null
  purpose: string | null
  notes: string | null
  paid_at: string | null
  created_at: string
}

export interface ContributionListParams {
  groupId?: string
  search?: string
  page?: number
  pageSize?: number
  fetchAll?: boolean
}

export interface ContributionListResult {
  items: ContributionRecord[]
  pagination: ApiPagination | null
}

export interface AnnualFeeHistoryItem {
  id: string
  order_id: string
  transaction_id: string | null
  receipt_no: string | null
  receipt_url: string | null
  group_id: string | null
  group_name: string | null
  financial_year: string
  member_count: number | null
  rate_per_member: number | null
  amount: string | number
  currency: string
  status: string
  paid_by_user_id: string | null
  paid_by_name: string | null
  payment_method: string | null
  paid_at: string | null
  created_at: string
}

export interface AnnualFeeListResult {
  items: AnnualFeeHistoryItem[]
  pagination: ApiPagination | null
}

export interface AdvertisementHistoryItem {
  id: string
  advertisement_id: string | null
  title: string | null
  advertiser_type: string | null
  advertiser_name: string | null
  advertiser_phone: string | null
  group_id: string | null
  group_name: string | null
  order_id: string
  transaction_id: string | null
  receipt_no: string | null
  receipt_url: string | null
  amount: string | number
  currency: string
  status: string
  payment_method: string | null
  paid_at: string | null
  created_at: string
}

export interface AdvertisementPaymentListResult {
  items: AdvertisementHistoryItem[]
  pagination: ApiPagination | null
}

export interface ContributionManualInput {
  amount: number
  donor_name: string
  donor_phone?: string
  group_id?: string
  member_id?: string
  payment_method: "CASH" | "CHEQUE" | "UPI" | "BANK_TRANSFER"
  transaction_id?: string
  purpose?: string
  notes?: string
  paid_at?: string
}

export interface FederationPostHolderMemberRecord {
  id: string
  federation_post_holder_id: string
  member_name: string
  designation: string | null
  profile_photo_url: string | null
  profile_photo_thumb_url: string | null
  sort_order: number
}

export interface FederationPostHolderRecord {
  id: string
  name: string
  sort_order: number
  is_active: boolean
  member_count: number
  members: FederationPostHolderMemberRecord[]
}

export interface FederationPostHolderListParams {
  page?: number
  pageSize?: number
  search?: string
}

export interface FederationPostHolderListResult {
  items: FederationPostHolderRecord[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

export interface FederationPostHolderFormMemberInput {
  member_name: string
  designation?: string | null
  sort_order?: number
  photo?: File | null
}

export interface FederationPostHolderCreateFormInput {
  name: string
  sort_order?: number
  is_active?: boolean
  members: FederationPostHolderFormMemberInput[]
}

export interface FederationPostHolderUpdateMemberInput {
  id?: string
  member_name: string
  designation: string | null
  profile_photo_url: string | null
  sort_order: number
}

export interface FederationPostHolderUpdateInput {
  name: string
  sort_order: number
  is_active: boolean
  members: FederationPostHolderUpdateMemberInput[]
}

export interface FederationMemberAddFormInput {
  member_name: string
  designation?: string | null
  sort_order?: number
  photo?: File | null
}

export interface FederationMemberUpdateInput {
  member_name?: string
  designation?: string | null
  profile_photo_url?: string | null
  sort_order?: number
}

// ── Celebrations Auto-Wish & Dynamic Templates ─────────────────────────

export interface CelebrationSettings {
  auto_wish_enabled: boolean
  auto_wish_time: string
  send_via_whatsapp: boolean
  send_via_push_notification: boolean
  birthday_template_hi: string
  birthday_template_en: string
  anniversary_template_hi: string
  anniversary_template_en: string
}

export type CelebrationSettingsUpdate = Partial<CelebrationSettings>

export interface CelebrationPerson {
  id: string | null
  full_name: string | null
  photo_url: string | null
  date_of_birth: string | null
  phone_number: string | null
}

export interface CelebrationLocation {
  id: string
  name: string
  city?: string | null
  area?: string | null
}

export interface BirthdayItem {
  occasion: "member_birthday" | "spouse_birthday"
  date: string
  member: CelebrationPerson
  spouse: CelebrationPerson | null
  group_id: string | null
  group_name: string | null
  location: CelebrationLocation | null
  wish_message_hi: string
  wish_message_en: string
}

export interface AnniversaryItem {
  occasion: "anniversary"
  date: string
  years: number | null
  member: CelebrationPerson
  spouse: CelebrationPerson | null
  group_id: string | null
  group_name: string | null
  location: CelebrationLocation | null
  wish_message_hi: string
  wish_message_en: string
}

export interface CelebrationAutoWishRunRequest {
  date?: string | null
  dry_run?: boolean
}

export interface CelebrationAutoWishRunResult {
  wish_date: string
  auto_wish_enabled: boolean
  auto_wish_time: string
  send_via_whatsapp: boolean
  send_via_push_notification: boolean
  dry_run: boolean
  skipped: boolean
  skip_reason?: string | null
  total_celebrations: number
  processed: number
  skipped_duplicate: number
  push_sent_count: number
  in_app_saved_count: number
  whatsapp_sent_count: number
  failed_count: number
  items: Array<Record<string, unknown>>
}

export interface CelebrationWishLog {
  id: string
  member_id: string
  occasion: string
  wish_date: string
  recipient_user_id: string | null
  recipient_phone: string | null
  push_sent: boolean
  in_app_saved: boolean
  whatsapp_sent: boolean
  status: string
  error_details: string | null
  details: Record<string, unknown> | null
  created_at: string
}

export interface CelebrationWishLogListResult {
  items: CelebrationWishLog[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

export interface ProfileGroupItem {
  group_id?: string | null
  group_code?: string | null
  group_name?: string | null
  is_primary?: boolean
}

export interface UserProfile {
  full_name: string | null
  member_dob: string | null
  blood_group: string | null
  member_photo_link: string | null
  member_photo_thumb_link: string | null
  thumb_url: string | null
  spouse_name: string | null
  spouse_mobile: string | null
  spouse_dob: string | null
  spouse_photo_link: string | null
  spouse_education: string | null
  spouse_occupation: string | null
  spouse_blood_group: string | null
  anniversary_date: string | null
  family_member_count: number | string | null
  son_name: string | null
  son_dob: string | null
  son_education: string | null
  son_occupation: string | null
  daughter_name: string | null
  daughter_dob: string | null
  daughter_education: string | null
  daughter_occupation: string | null
  unmarried_son1_details: string | null
  unmarried_son1_dob: string | null
  unmarried_son1_education: string | null
  unmarried_son1_occupation: string | null
  unmarried_son2_details: string | null
  unmarried_son2_dob: string | null
  unmarried_son2_education: string | null
  unmarried_son2_occupation: string | null
  unmarried_son3_details: string | null
  unmarried_son3_dob: string | null
  unmarried_son3_education: string | null
  unmarried_son3_occupation: string | null
  unmarried_daughter1_details: string | null
  unmarried_daughter1_dob: string | null
  unmarried_daughter1_education: string | null
  unmarried_daughter1_occupation: string | null
  unmarried_daughter2_details: string | null
  unmarried_daughter2_dob: string | null
  unmarried_daughter2_education: string | null
  unmarried_daughter2_occupation: string | null
  unmarried_daughter3_details: string | null
  unmarried_daughter3_dob: string | null
  unmarried_daughter3_education: string | null
  unmarried_daughter3_occupation: string | null
  member_education: string | null
  member_occupation: string | null
  company_name: string | null
  group_designation: string | null
  social_group_name: string | null
  social_group_association_name: string | null
  interest_fields: string | null
  business_address: string | null
  business_designation: string | null
  address: string | null
  city: string | null
  area: string | null
  phone_number: string | null
  email: string | null
  group_id: string | null
  group_name: string | null
  groups: ProfileGroupItem[]
  group_memberships: MemberGroupMembership[]
}

export interface ProfileResponse {
  success?: boolean
  profile?: UserProfile | null
  data?: UserProfile | null
}

export interface ProfileUpdateInput {
  full_name?: string | null
  member_dob?: string | null
  blood_group?: string | null
  member_photo_link?: string | null
  member_photo_thumb_link?: string | null
  thumb_url?: string | null
  spouse_name?: string | null
  spouse_mobile?: string | null
  spouse_dob?: string | null
  spouse_photo_link?: string | null
  spouse_education?: string | null
  spouse_occupation?: string | null
  spouse_blood_group?: string | null
  anniversary_date?: string | null
  family_member_count?: number | string | null
  member_education?: string | null
  member_occupation?: string | null
  company_name?: string | null
  group_designation?: string | null
  social_group_name?: string | null
  social_group_association_name?: string | null
  interest_fields?: string | null
  business_address?: string | null
  business_designation?: string | null
  address?: string | null
  city?: string | null
  area?: string | null
  phone_number?: string | null
  email?: string | null
}

export interface ProfilePhotoResponse {
  success?: boolean
  photo_link: string
  thumb_url?: string | null
}

export interface ChangePasswordInput {
  current_password?: string | null
  new_password: string
  confirm_password?: string | null
}
