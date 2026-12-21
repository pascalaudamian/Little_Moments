export type DayStatus = 'empty' | 'draft' | 'scheduled' | 'published';

export type AccessMode = 'public' | 'password' | 'invite';

export type UserRole = 'admin' | 'parent' | 'editor' | 'family_member';

export type ResourceRole = 'owner' | 'editor' | 'viewer';

export type ResourceType = 'calendar' | 'memory_wall' | 'experience';

export type MemoryWallLayout = 'grid' | 'masonry' | 'timeline' | 'scrapbook';

export type ExperienceType =
  | 'calendar'
  | 'memory_wall'
  | 'baby_first_year'
  | 'birthday'
  | 'anniversary'
  | 'pregnancy'
  | 'wedding'
  | 'school_day'
  | 'celebration'
  | 'time_capsule'
  | 'custom';

export type TimeCapsuleStatus = 'draft' | 'sealed' | 'scheduled' | 'available' | 'opened';

export type PlanTier = 'free' | 'premium' | 'family';

export type InvitationStatus = 'pending' | 'accepted' | 'expired' | 'revoked';

export type MemberAccessStatus = 'pending' | 'active' | 'revoked' | 'expired';

export type ThemeCategory =
  | 'Baby'
  | 'Birthday'
  | 'Wedding & Love'
  | 'Family'
  | 'Travel'
  | 'Seasonal'
  | 'Other Celebrations';

export type ThemeId =
  | 'little-dreamer'
  | 'first-birthday'
  | 'forever-together'
  | 'golden-love'
  | 'family-memories'
  | 'summer-adventures'
  | 'blooming-moments'
  | 'timeless-memories'
  | 'minimal-elegance'
  | 'celebration-time'
  | 'growing-up'
  | 'golden-seasons'
  | 'pregnancy-journey'
  | 'our-engagement'
  | 'our-love-story'
  | 'little-princess'
  | 'little-explorer'
  | 'graduation-day'
  | 'pet-memories'
  | 'travel-diary'
  | 'minimal-modern'
  | 'baby-wonderland'
  | 'elegant-christmas'
  | 'scandinavian-cozy'
  | 'classic-christmas'
  | 'winter-magic'
  | 'midnight-christmas'
  | 'candy-christmas';

export type BackgroundType = 'theme' | 'preset' | 'image' | 'solid' | 'gradient' | 'pattern';

export type BackgroundPatternId =
  | 'none'
  | 'snowflakes'
  | 'stars'
  | 'linen'
  | 'plaid'
  | 'candystripe'
  | 'dots'
  | 'grid'
  | 'clouds'
  | 'frost'
  | 'petals'
  | 'leaves'
  | 'confetti'
  | 'waves'
  | 'stamps'
  | 'hearts'
  | 'paws'
  | 'vintage-frame';

export type FontChoice =
  | 'cormorant'
  | 'playfair'
  | 'fraunces'
  | 'outfit'
  | 'dm-sans'
  | 'plus-jakarta'
  | 'lora';

export type PhotoFrameStyle =
  | 'polaroid'
  | 'minimal-mat'
  | 'gilded'
  | 'frosted'
  | 'gallery-border'
  | 'rounded-mat';

export type ButtonStyleChoice = 'rounded' | 'pill' | 'sharp' | 'outline';

export type DecorativeAccentStyle =
  | 'classic'
  | 'botanical'
  | 'celestial'
  | 'heirloom'
  | 'snowflake'
  | 'minimal'
  | 'playful'
  | 'floral'
  | 'hearts'
  | 'confetti'
  | 'coastal'
  | 'autumn'
  | 'vintage'
  | 'academic'
  | 'pets'
  | 'travel';

export interface GradientSettings {
  angle: number;
  colors: string[];
}

export interface BackgroundPositionSettings {
  size: 'cover' | 'contain' | 'auto';
  alignment: 'center center' | 'top center' | 'bottom center' | 'left center' | 'right center';
  repeat: 'no-repeat' | 'repeat' | 'repeat-x' | 'repeat-y';
  blur: number; // 0..24 px
  brightness: number; // 50..150 %
  contrast: number; // 60..140 %
}

export interface BackgroundOverlaySettings {
  color: string;
  opacity: number; // 0..85 %
}

export interface BackgroundEffectsSettings {
  enabled: boolean;
  snow: boolean;
  stars: boolean;
  bokeh: boolean;
  particles: boolean;
  intensity: 'subtle' | 'medium' | 'festive';
  pattern: BackgroundPatternId;
  patternOpacity: number; // 0..40 %
}

export interface TypographySettings {
  titleFont: FontChoice;
  bodyFont: FontChoice;
  numberFont: FontChoice;
  titleSize: 'sm' | 'md' | 'lg' | 'xl';
  titleColor: string;
  subtitleColor: string;
  accentColor: string;
}

export interface TileSettings {
  cardBg: string;
  lockedBg: string;
  borderColor: string;
  borderWidth: 0 | 1 | 2;
  radius: 'none' | 'sm' | 'md' | 'lg' | 'xl';
  shadow: 'none' | 'soft' | 'elevated' | 'glow';
  numberColor: string;
  lockedNumberColor: string;
  photoFrameStyle: PhotoFrameStyle;
  buttonStyle: ButtonStyleChoice;
}

export interface CustomDesignSettings {
  decorativeAccents: DecorativeAccentStyle;
  headerStyle: 'frosted' | 'solid' | 'minimal';
  isDark?: boolean;
}

export interface CalendarThemeConfig {
  id?: string;
  calendar_id: string;
  owner_id?: string | null;
  theme_id: ThemeId;
  background_type: BackgroundType;
  background_preset_id: string | null;
  use_same_background_on_mobile: boolean;
  background_color: string;
  gradient_settings: GradientSettings;
  background_position: BackgroundPositionSettings;
  background_overlay: BackgroundOverlaySettings;
  background_effects: BackgroundEffectsSettings;
  typography_settings: TypographySettings;
  tile_settings: TileSettings;
  custom_design_settings: CustomDesignSettings;
  // Signed temporary delivery URLs (never raw storage paths!)
  background_image_url?: string | null;
  background_fallback_url?: string | null;
  background_mobile_variant_url?: string | null;
  mobile_background_image_url?: string | null;
  mobile_background_fallback_url?: string | null;
  has_desktop_image?: boolean;
  has_mobile_image?: boolean;
  updated_at?: string;
}

export interface UserProfile {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
  created_at?: string;
}

export interface CalendarSettings {
  id: string;
  owner_id?: string | null;
  owner_user_id?: string | null;
  baby_name: string;
  calendar_title: string;
  description?: string;
  calendar_year: number;
  start_date: string; // YYYY-MM-DD
  end_date: string; // YYYY-MM-DD
  timezone: string; // Default: Europe/Bucharest
  total_days: number;
  hero_title: string;
  hero_subtitle: string;
  countdown_visible: boolean;
  music_enabled: boolean;
  snow_enabled: boolean;
  sound_effects_enabled?: boolean;
  confetti_enabled?: boolean;
  is_draft?: boolean;
  contribution_settings?: ContributionSettings;
  background_audio_url?: string | null;
  public_calendar_enabled: boolean;
  access_mode: AccessMode;
  has_family_password?: boolean;
  is_active: boolean;
  is_archived?: boolean;
  created_at?: string;
  updated_at: string;
}

export interface CalendarSummary {
  id: string;
  owner_id?: string | null;
  owner_user_id?: string | null;
  owner_name?: string;
  calendar_title: string;
  description?: string;
  baby_name: string;
  calendar_year: number;
  theme_id: ThemeId;
  access_mode?: AccessMode;
  cover_url?: string | null;
  can_customize_theme: boolean;
  can_edit_content: boolean;
  is_owner: boolean;
  resource_role: ResourceRole;
  sharing_status?: 'private' | 'shared' | 'public';
  shared_members_count?: number;
  days_count?: number;
  photos_count?: number;
  is_archived?: boolean;
  created_at?: string;
  updated_at: string;
}

export type ImageVariantTier =
  | 'thumb_320'
  | 'small_640'
  | 'mobile_1080'
  | 'tablet_1440'
  | 'desktop_1920';

export interface SignedImageVariantUrls {
  width: number;
  height?: number;
  avif_url?: string | null;
  webp_url?: string | null;
  fallback_url: string;
}

export type SignedImageVariantsMap = Partial<Record<ImageVariantTier, SignedImageVariantUrls>>;

export interface StoredImageVariantMetadata {
  width: number;
  height?: number;
  avif_path?: string | null;
  webp_path?: string | null;
  fallback_path: string;
}

export type StoredImageVariantsMap = Partial<Record<ImageVariantTier, StoredImageVariantMetadata>>;

export interface CalendarDayAdmin {
  id: string;
  calendar_id: string;
  day_number: number;
  scheduled_date: string; // YYYY-MM-DD
  storage_path: string | null;
  thumbnail_path: string | null;
  original_path?: string | null;
  original_mime?: string | null;
  image_width?: number | null;
  image_height?: number | null;
  is_animated?: boolean;
  image_variants?: StoredImageVariantsMap | null;
  file_hash: string | null;
  photo_url: string | null;
  thumbnail_url: string | null;
  original_url?: string | null;
  variants?: SignedImageVariantsMap | null;
  photo_title: string;
  message: string;
  caption: string;
  status: DayStatus;
  published_at: string | null;
  sort_order?: number;
  content_blocks?: CalendarContentBlock[];
  media_items?: MediaAttachmentItem[];
  activity_prompt?: string;
  quiz_question?: string;
  quiz_options?: string[];
  quiz_answer?: string;
  surprise_note?: string;
  external_link?: string;
  audio_url?: string | null;
  video_url?: string | null;
  created_at: string;
  updated_at: string;
}

export interface PublicCalendarDay {
  day_number: number;
  scheduled_date: string;
  is_unlocked: boolean;
  is_today: boolean;
  is_available: boolean; // unlocked AND published with content
  photo_url: string | null;
  thumbnail_url: string | null;
  original_url?: string | null;
  image_width?: number | null;
  image_height?: number | null;
  variants?: SignedImageVariantsMap | null;
  photo_title: string | null;
  message: string | null;
  caption: string | null;
  published_at: string | null;
  content_blocks?: CalendarContentBlock[] | null;
  media_items?: MediaAttachmentItem[] | null;
  activity_prompt?: string | null;
  quiz_question?: string | null;
  quiz_options?: string[] | null;
  quiz_answer?: string | null;
  surprise_note?: string | null;
  external_link?: string | null;
  audio_url?: string | null;
  video_url?: string | null;
}

export interface PublicCalendarResponse {
  requires_access: boolean;
  access_mode: AccessMode;
  public_calendar_enabled: boolean;
  server_today: string;
  timezone: string;
  access_reason?: string;
  calendar: {
    id?: string;
    baby_name: string;
    calendar_title: string;
    calendar_year: number;
    start_date: string;
    end_date: string;
    timezone: string;
    total_days: number;
    hero_title: string;
    hero_subtitle: string;
    countdown_visible: boolean;
    music_enabled: boolean;
    snow_enabled: boolean;
    sound_effects_enabled?: boolean;
    confetti_enabled?: boolean;
    is_draft?: boolean;
    background_audio_url?: string | null;
  };
  theme?: CalendarThemeConfig;
  days: PublicCalendarDay[];
}

export interface DashboardStats {
  totalDays: number;
  uploadedPhotos: number;
  publishedDays: number;
  scheduledDays: number;
  draftDays: number;
  emptyDays: number;
  completionPercent: number;
  invitedMembersCount: number;
  acceptedInvitationsCount: number;
  activeMembersCount: number;
  storageBackend: 'supabase' | 's3' | 'volume' | 'local';
}

export interface FamilyInvitationRecord {
  id: string;
  resource_type?: ResourceType;
  calendar_id?: string | null;
  memory_wall_id?: string | null;
  resource_title?: string;
  invited_role?: 'viewer' | 'editor';
  invited_name: string;
  invited_email: string;
  token_prefix: string;
  status: InvitationStatus;
  expires_at: string | null;
  accepted_at: string | null;
  revoked_at: string | null;
  max_uses: number | null;
  use_count: number;
  last_used_at: string | null;
  created_at: string;
}

export interface InvitationPreviewResponse {
  valid: boolean;
  reason: 'valid' | 'invalid' | 'expired' | 'revoked' | 'exhausted';
  resource_type?: ResourceType;
  resource_id?: string;
  resource_title?: string;
  invited_role?: 'viewer' | 'editor';
  invited_name: string;
  calendar_title: string;
  memory_wall_title?: string;
  baby_name: string;
  calendar_year: number;
  expires_at: string | null;
  max_uses?: number | null;
  is_unlimited?: boolean;
}

export interface CalendarMemberRecord {
  id: string;
  calendar_id: string;
  user_id: string | null;
  invitation_id: string | null;
  member_name: string;
  member_email: string;
  account_name?: string | null;
  role: UserRole;
  resource_role?: ResourceRole;
  can_edit_content?: boolean;
  can_customize_theme?: boolean;
  access_status: MemberAccessStatus;
  last_access_at: string | null;
  revoked_at: string | null;
  created_at: string;
  invitation_prefix?: string | null;
  invitation_status?: InvitationStatus | null;
}

export interface ActivityLogRecord {
  id: string;
  user_id: string | null;
  calendar_id: string | null;
  memory_wall_id?: string | null;
  action: string;
  details: Record<string, unknown>;
  created_at: string;
}

export interface GuestCalendarViewer {
  memberId: string;
  calendarId: string;
  memberName: string;
  invitedRole: 'viewer';
}

export interface AuthStatusResponse {
  authenticated: boolean;
  hasAuthCookie?: boolean;
  hasFamilyAccess: boolean;
  guestViewer?: GuestCalendarViewer | null;
  needsSetup: boolean;
  supabaseConfigured: boolean;
  user: UserProfile | null;
  authError?: string;
}

// -----------------------------------------------------------------------------
// Global Appearance & Brand Studio Types (strictly isolated from calendar_settings)
// -----------------------------------------------------------------------------
export type GlobalThemeId =
  | 'ruby-christmas'
  | 'nordic-festive'
  | 'candy-christmas'
  | 'soft-champagne'
  | 'blush-serenity'
  | 'sage-linen'
  | 'coastal-calm'
  | 'lavender-mist'
  | 'morning-light'
  | 'olive-heritage'
  | 'dusty-rose'
  | 'forest-cream'
  | 'blue-horizon'
  | 'terracotta-earth'
  | 'midnight-plum';

export interface GlobalColorTokens {
  primary: string;
  secondary: string;
  accent: string;
  softAccent?: string;
  highlight: string;
  christmasGreen: string;
  background: string;
  surface: string;
  text: string;
  muted: string;
  border: string;
  success: string;
  warning: string;
  error: string;
}

export interface GlobalTypographySettings {
  headingFont: FontChoice;
  bodyFont: FontChoice;
}

export type GlobalButtonRadius = 'none' | 'sm' | 'md' | 'lg' | 'full';
export type GlobalCardRadius = 'none' | 'md' | 'lg' | 'xl';
export type GlobalBorderStyle = 'subtle' | 'crisp' | 'bold';
export type GlobalShadowIntensity = 'none' | 'soft' | 'elevated';
export type GlobalButtonStyle = 'solid' | 'soft' | 'outline';
export type GlobalInterfaceDensity = 'compact' | 'comfortable' | 'spacious';

export interface GlobalInterfaceSettings {
  buttonRadius: GlobalButtonRadius;
  cardRadius: GlobalCardRadius;
  borderStyle: GlobalBorderStyle;
  shadowIntensity: GlobalShadowIntensity;
  buttonStyle: GlobalButtonStyle;
  density: GlobalInterfaceDensity;
}

export interface GlobalAppearanceConfig {
  id?: string;
  active_theme_id: GlobalThemeId;
  custom_color_tokens: GlobalColorTokens;
  typography_settings: GlobalTypographySettings;
  interface_settings: GlobalInterfaceSettings;
  updated_by?: string | null;
  updated_at?: string;
}

export interface GlobalAppearanceHistoryRecord {
  id: string;
  previous_theme_id: GlobalThemeId | null;
  new_theme_id: GlobalThemeId;
  previous_snapshot: GlobalAppearanceConfig;
  new_snapshot: GlobalAppearanceConfig;
  changed_by: string | null;
  changed_by_email?: string | null;
  changed_at: string;
}

// -----------------------------------------------------------------------------
// Brand Identity Studio Types (Strictly Independent Banner & Logo Subsystems)
// -----------------------------------------------------------------------------
export type BrandBannerId =
  | 'story-forever'
  | 'living-storybook'
  | 'connected-memories';

export type BrandBannerFocalPoint =
  | 'center'
  | 'top'
  | 'bottom'
  | 'left'
  | 'right';

export type BrandBannerOverlayStyle =
  | 'none'
  | 'soft'
  | 'editorial'
  | 'warm-scrim';

export type BrandBannerTextAlignment = 'left' | 'center';

export type BrandBannerTextPlacement =
  | 'split-left'
  | 'overlay-bottom'
  | 'overlay-center';

export interface BrandBannerConfig {
  id?: string;
  active_banner_id: BrandBannerId;
  desktop_artwork_key: string;
  tablet_artwork_key: string;
  mobile_artwork_key: string;
  focal_point: BrandBannerFocalPoint;
  overlay_style: BrandBannerOverlayStyle;
  show_headline: boolean;
  show_supporting_text: boolean;
  show_logo_badge: boolean;
  text_alignment: BrandBannerTextAlignment;
  text_placement: BrandBannerTextPlacement;
  custom_headline: string;
  custom_supporting_text: string;
  show_golden_thread: boolean;
  updated_by?: string | null;
  updated_at?: string;
}

export interface BrandBannerHistoryRecord {
  id: string;
  previous_banner_id: BrandBannerId | null;
  new_banner_id: BrandBannerId;
  previous_snapshot: BrandBannerConfig;
  new_snapshot: BrandBannerConfig;
  changed_by: string | null;
  changed_by_email?: string | null;
  changed_at: string;
}

export type BrandLogoId =
  | 'primary'
  | 'stacked'
  | 'eternal-heart'
  | 'story-heart'
  | 'sn-monogram';

export type BrandLogoSize = 'sm' | 'md' | 'lg' | 'xl';
export type BrandLogoAlignment = 'left' | 'center' | 'right';
export type BrandLogoDisplayMode = 'symbol-wordmark' | 'symbol-only' | 'wordmark-only';
export type BrandLogoToneMode = 'auto' | 'light' | 'dark' | 'burgundy';
export type BrandLogoHeaderSize = 'compact' | 'balanced' | 'prominent';

export interface BrandLogoConfig {
  id?: string;
  active_logo_id: BrandLogoId;
  logo_size: BrandLogoSize;
  alignment: BrandLogoAlignment;
  display_mode: BrandLogoDisplayMode;
  tone_mode: BrandLogoToneMode;
  header_size: BrandLogoHeaderSize;
  compact_mobile: boolean;
  updated_by?: string | null;
  updated_at?: string;
}

export interface BrandLogoHistoryRecord {
  id: string;
  previous_logo_id: BrandLogoId | null;
  new_logo_id: BrandLogoId;
  previous_snapshot: BrandLogoConfig;
  new_snapshot: BrandLogoConfig;
  changed_by: string | null;
  changed_by_email?: string | null;
  changed_at: string;
}

export interface BrandIdentityPublicResponse {
  banner: BrandBannerConfig;
  logo: BrandLogoConfig;
  hasPreviousBanner: boolean;
  hasPreviousLogo: boolean;
}

export interface BrandBannerAdminResponse {
  banner: BrandBannerConfig;
  history: BrandBannerHistoryRecord[];
  hasPrevious: boolean;
}

export interface BrandLogoAdminResponse {
  logo: BrandLogoConfig;
  history: BrandLogoHistoryRecord[];
  hasPrevious: boolean;
}


// -----------------------------------------------------------------------------
// Standalone Memory Walls & Multi-Tenant Personal Workspace Types
// -----------------------------------------------------------------------------
export interface MemoryWallEntryRecord {
  id: string;
  memory_wall_id: string;
  author_user_id: string | null;
  author_name?: string | null;
  title: string;
  caption: string;
  description: string;
  entry_date: string; // YYYY-MM-DD
  location?: string;
  categories?: string[];
  people_tags?: string[];
  storage_path: string | null;
  thumbnail_path: string | null;
  original_path?: string | null;
  original_mime?: string | null;
  image_width?: number | null;
  image_height?: number | null;
  is_animated?: boolean;
  image_variants?: StoredImageVariantsMap | null;
  file_hash: string | null;
  photo_url: string | null;
  thumbnail_url: string | null;
  original_url?: string | null;
  variants?: SignedImageVariantsMap | null;
  audio_url?: string | null;
  video_url?: string | null;
  media_items?: MediaAttachmentItem[];
  approval_status?: 'pending' | 'approved' | 'rejected';
  is_favorited?: boolean;
  comments_count?: number;
  reactions_summary?: Record<string, number>;
  sort_order?: number;
  created_at: string;
  updated_at: string;
}

export interface MemoryWallMemberRecord {
  id: string;
  memory_wall_id: string;
  user_id: string | null;
  invitation_id: string | null;
  member_name: string;
  member_email: string;
  account_name?: string | null;
  resource_role: ResourceRole;
  can_upload_photos: boolean;
  can_customize_theme: boolean;
  access_status: MemberAccessStatus;
  last_access_at: string | null;
  revoked_at: string | null;
  created_at: string;
  invitation_prefix?: string | null;
  invitation_status?: InvitationStatus | null;
}

export interface MemoryWallRecord {
  id: string;
  owner_user_id: string | null;
  owner_name?: string;
  title: string;
  description: string;
  theme_id: ThemeId;
  layout_style: MemoryWallLayout;
  background_type: BackgroundType;
  background_preset_id: string | null;
  use_same_background_on_mobile: boolean;
  background_color: string;
  gradient_settings: GradientSettings;
  background_position: BackgroundPositionSettings;
  background_overlay: BackgroundOverlaySettings;
  background_effects: BackgroundEffectsSettings;
  typography_settings: TypographySettings;
  tile_settings: TileSettings;
  custom_design_settings: CustomDesignSettings;
  scrapbook_settings?: ScrapbookSettings;
  contribution_settings?: ContributionSettings;
  background_image_url?: string | null;
  background_fallback_url?: string | null;
  background_mobile_variant_url?: string | null;
  mobile_background_image_url?: string | null;
  mobile_background_fallback_url?: string | null;
  has_desktop_image?: boolean;
  has_mobile_image?: boolean;
  access_mode: AccessMode;
  public_wall_enabled: boolean;
  is_archived: boolean;
  created_at: string;
  updated_at: string;
}

export interface MemoryWallSummary {
  id: string;
  owner_user_id: string | null;
  owner_name?: string;
  title: string;
  description: string;
  theme_id: ThemeId;
  layout_style: MemoryWallLayout;
  access_mode: AccessMode;
  cover_url?: string | null;
  entries_count: number;
  shared_members_count: number;
  sharing_status: 'private' | 'shared' | 'public';
  is_owner: boolean;
  resource_role: ResourceRole;
  can_edit_content?: boolean;
  can_upload_photos: boolean;
  can_customize_theme: boolean;
  is_archived: boolean;
  created_at: string;
  updated_at: string;
}

export interface MemoryWallDetailResponse {
  requires_access: boolean;
  access_mode: AccessMode;
  access_reason?: string;
  wall: MemoryWallRecord;
  entries: MemoryWallEntryRecord[];
  resource_role: ResourceRole | null;
  can_edit_content: boolean;
  can_upload_photos: boolean;
  can_customize_theme: boolean;
}

export interface WorkspaceMemoryHighlightItem {
  id: string;
  resource_type: ResourceType;
  resource_id: string;
  resource_title: string;
  entry_id?: string | null;
  day_number?: number;
  title: string;
  description: string;
  entry_date: string;
  years_ago?: number;
  media_kind: 'image' | 'audio' | 'video' | 'note';
  preview_url?: string | null;
  experience_type?: ExperienceType;
}

export interface DailyMemoryRhythmDay {
  date: string;
  status: 'completed' | 'dismissed' | 'missed' | 'pending';
  isToday: boolean;
}

export interface DailyMemoryStatus {
  localDate: string;
  status: 'pending' | 'completed' | 'dismissed';
  streakCount: number;
  bestStreakCount?: number;
  totalCompletedDays?: number;
  nextMilestoneDays?: number;
  daysUntilMilestone?: number;
  last7Days?: DailyMemoryRhythmDay[];
  completedAt: string | null;
  resourceType?: ResourceType | null;
  resourceId?: string | null;
}

export interface WorkspaceOverviewResponse {
  user?: UserProfile;
  ownedCalendars: CalendarSummary[];
  sharedCalendars: CalendarSummary[];
  ownedMemoryWalls: MemoryWallSummary[];
  sharedMemoryWalls: MemoryWallSummary[];
  ownedExperiences?: ExperienceSummary[];
  sharedExperiences?: ExperienceSummary[];
  recentActivity: ActivityLogRecord[];
  upcomingEvents?: FamilyEventRecord[];
  todaysMemories?: WorkspaceMemoryHighlightItem[];
  recentMemories?: WorkspaceMemoryHighlightItem[];
  unreadNotificationsCount?: number;
  entitlements?: EntitlementSnapshot;
  storageBackend: 'supabase' | 's3' | 'volume' | 'local';
  counts?: {
    ownedCalendars: number;
    sharedCalendars: number;
    ownedMemoryWalls: number;
    sharedMemoryWalls: number;
    ownedExperiences?: number;
    sharedExperiences?: number;
    totalPhotos: number;
  };
}

// -----------------------------------------------------------------------------
// Platform 2.0: Calendar Blocks, Scrapbook, Experiences, Capsules & Media
// -----------------------------------------------------------------------------
export type CalendarBlockType =
  | 'photo'
  | 'video'
  | 'audio'
  | 'message'
  | 'activity'
  | 'quiz'
  | 'surprise'
  | 'link';

export interface CalendarContentBlock {
  id: string;
  type: CalendarBlockType;
  title?: string;
  body?: string;
  url?: string;
  media_asset_id?: string;
  media_url?: string | null;
  quiz_options?: string[];
  quiz_answer?: string;
  sort_order?: number;
}

export interface MediaAttachmentItem {
  id: string;
  media_kind: 'image' | 'audio' | 'video';
  storage_path?: string | null;
  thumbnail_path?: string | null;
  original_path?: string | null;
  image_variants?: StoredImageVariantsMap | null;
  signed_url?: string | null;
  thumbnail_url?: string | null;
  original_url?: string | null;
  variants?: SignedImageVariantsMap | null;
  image_width?: number | null;
  image_height?: number | null;
  mime_type?: string;
  title?: string;
  description?: string;
  duration_seconds?: number | null;
  size_bytes?: number | null;
}

export interface ContributionSettings {
  publishPolicy: 'owner_only' | 'editors' | 'all_members';
  requireViewerApproval: boolean;
  commentsEnabled: boolean;
  reactionsEnabled?: boolean;
}

export interface ScrapbookSettings {
  paperStyle: 'warm-ivory' | 'linen' | 'vintage-parchment' | 'blush-cream' | 'midnight-ink';
  showStickers: boolean;
  showDatesOnPolaroid: boolean;
  columns: 2 | 3;
  handwritingFont: 'caveat' | 'cormorant' | 'fraunces';
}

export type TemplateCategory =
  | 'christmas'
  | 'baby'
  | 'birthday'
  | 'wedding'
  | 'anniversary'
  | 'family'
  | 'minimal'
  | 'elegant'
  | 'colorful'
  | 'seasonal';

export interface PlatformTemplate {
  id: string;
  slug: string;
  name: string;
  category: TemplateCategory;
  description: string;
  supported_types: ExperienceType[];
  theme_id: ThemeId;
  preview_image: string;
  design_config: Partial<CalendarThemeConfig> & {
    layout_style?: MemoryWallLayout;
    scrapbook_settings?: ScrapbookSettings;
  };
  is_premium: boolean;
  is_system: boolean;
  owner_user_id?: string | null;
  created_at: string;
}

export interface BabyMeasurement {
  weight?: string;
  height?: string;
  firsts?: string;
  favorite_moment?: string;
}

export interface ExperienceChapterRecord {
  id: string;
  experience_id: string;
  chapter_index: number;
  title: string;
  subtitle: string;
  description: string;
  milestone_date: string | null;
  measurements?: BabyMeasurement;
  is_visible: boolean;
  created_at?: string;
  updated_at?: string;
}

export type ExperienceEntryType = 'photo' | 'video' | 'audio' | 'letter' | 'milestone' | 'story';

export interface ExperienceEntryRecord {
  id: string;
  experience_id: string;
  chapter_id?: string | null;
  author_user_id: string | null;
  author_name?: string | null;
  entry_type: ExperienceEntryType;
  title: string;
  body: string;
  caption: string;
  entry_date: string;
  location?: string;
  categories?: string[];
  people_tags?: string[];
  media_asset_id?: string | null;
  photo_url?: string | null;
  thumbnail_url?: string | null;
  original_url?: string | null;
  variants?: SignedImageVariantsMap | null;
  image_width?: number | null;
  image_height?: number | null;
  audio_url?: string | null;
  video_url?: string | null;
  media_items?: MediaAttachmentItem[];
  approval_status: 'pending' | 'approved' | 'rejected';
  is_favorited?: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface ExperienceMemberRecord {
  id: string;
  experience_id: string;
  user_id: string | null;
  invitation_id?: string | null;
  member_name: string;
  member_email: string;
  resource_role: ResourceRole;
  can_edit_content: boolean;
  can_customize_theme: boolean;
  access_status: MemberAccessStatus;
  created_at: string;
}

export interface ExperienceRecord {
  id: string;
  owner_user_id: string | null;
  owner_name?: string;
  experience_type: Exclude<ExperienceType, 'calendar' | 'memory_wall'>;
  title: string;
  subtitle: string;
  description: string;
  event_date: string | null;
  timezone: string;
  theme_id: ThemeId;
  design_config: Partial<CalendarThemeConfig>;
  cover_url?: string | null;
  access_mode: AccessMode;
  contribution_settings: ContributionSettings;
  capsule_status?: TimeCapsuleStatus;
  capsule_open_at?: string | null;
  capsule_opened_at?: string | null;
  capsule_opened_by?: string | null;
  is_capsule_locked?: boolean;
  is_archived: boolean;
  created_at: string;
  updated_at: string;
}

export interface ExperienceSummary {
  id: string;
  owner_user_id: string | null;
  owner_name?: string;
  experience_type: Exclude<ExperienceType, 'calendar' | 'memory_wall'>;
  title: string;
  subtitle: string;
  description: string;
  event_date: string | null;
  timezone: string;
  theme_id: ThemeId;
  cover_url?: string | null;
  access_mode: AccessMode;
  capsule_status?: TimeCapsuleStatus;
  capsule_open_at?: string | null;
  is_capsule_locked?: boolean;
  entries_count: number;
  chapters_count: number;
  shared_members_count: number;
  is_owner: boolean;
  resource_role: ResourceRole;
  can_edit_content: boolean;
  can_customize_theme: boolean;
  is_archived: boolean;
  created_at: string;
  updated_at: string;
}

export interface ExperienceDetailResponse {
  experience: ExperienceRecord;
  chapters: ExperienceChapterRecord[];
  entries: ExperienceEntryRecord[];
  members: ExperienceMemberRecord[];
  auditLogs?: ActivityLogRecord[];
  resource_role: ResourceRole;
  can_edit_content: boolean;
  can_customize_theme: boolean;
  is_capsule_locked: boolean;
}

export interface MediaAssetRecord {
  id: string;
  owner_user_id: string | null;
  resource_type: ResourceType;
  resource_id: string;
  entry_id?: string | null;
  media_kind: 'image' | 'audio' | 'video';
  mime_type: string;
  size_bytes: number;
  duration_seconds: number | null;
  title: string;
  description: string;
  storage_path?: string | null;
  thumbnail_path?: string | null;
  original_path?: string | null;
  original_mime?: string | null;
  image_width?: number | null;
  image_height?: number | null;
  is_animated?: boolean;
  image_variants?: StoredImageVariantsMap | null;
  signed_url?: string | null;
  thumbnail_url?: string | null;
  original_url?: string | null;
  variants?: SignedImageVariantsMap | null;
  created_at: string;
}

export interface FavoriteRecord {
  id: string;
  user_id: string;
  resource_type: ResourceType;
  resource_id: string;
  entry_id?: string | null;
  title_snapshot: string;
  subtitle_snapshot?: string;
  preview_url?: string | null;
  created_at: string;
}

export interface ResourceCommentRecord {
  id: string;
  resource_type: ResourceType;
  resource_id: string;
  entry_id?: string | null;
  author_user_id: string | null;
  author_member_id?: string | null;
  author_name: string;
  body: string;
  created_at: string;
  updated_at: string;
}

export interface ResourceReactionSummary {
  reaction_type: string;
  count: number;
  user_reacted: boolean;
}

export interface FamilyEventRecord {
  id: string;
  owner_user_id: string;
  title: string;
  event_type: 'birthday' | 'anniversary' | 'milestone' | 'family_event' | 'time_capsule' | 'holiday';
  event_date: string;
  recurring_yearly: boolean;
  notes: string;
  shared_with_user_ids: string[];
  linked_resource_type?: ResourceType | null;
  linked_resource_id?: string | null;
  reminder_enabled: boolean;
  is_owner?: boolean;
  created_at: string;
}

export interface NotificationRecord {
  id: string;
  user_id: string;
  event_type:
    | 'invitation'
    | 'invitation_accepted'
    | 'comment'
    | 'contribution'
    | 'approval_request'
    | 'calendar_unlock'
    | 'milestone'
    | 'capsule_open'
    | 'daily_reminder'
    | 'streak_milestone'
    | 'family_recap';
  title: string;
  body: string;
  resource_type?: ResourceType | null;
  resource_id?: string | null;
  is_read: boolean;
  created_at: string;
}

export interface NotificationPreferences {
  user_id: string;
  invites: boolean;
  comments: boolean;
  contributions: boolean;
  unlocks: boolean;
  milestones: boolean;
  capsules: boolean;
  email_digest: boolean;
  daily_reminder_enabled?: boolean;
  daily_reminder_email?: boolean;
  daily_reminder_hour?: number;
  reminder_timezone?: string;
  weekly_recap_enabled?: boolean;
  weekly_recap_email?: boolean;
}

export interface FamilyRecapHighlight {
  id: string;
  title: string;
  subtitle: string;
  resourceType: ResourceType;
  resourceId: string;
  dateLabel: string;
  thumbnailUrl: string | null;
  kind: 'photo' | 'story' | 'milestone';
}

export interface FamilyRecapResponse {
  rangeDays: number;
  startDate: string;
  endDate: string;
  memoriesAdded: number;
  photosAdded: number;
  commentsAndReactions: number;
  activeDaysCount: number;
  currentStreak: number;
  bestStreak: number;
  totalCompletedDays: number;
  pendingPromptToday: boolean;
  highlights: FamilyRecapHighlight[];
}

export interface ReminderDeliveryResult {
  inAppCreated: boolean;
  emailSent: boolean;
  emailConfigured: boolean;
  channel: 'in_app_and_email' | 'in_app_only' | 'skipped';
  message: string;
}

export interface EntitlementSnapshot {
  user_id: string;
  plan_tier: PlanTier;
  storage_used_bytes: number;
  storage_limit_bytes: number;
  exports_this_month: number;
  exports_limit_month: number;
  features: {
    advancedThemes: boolean;
    customBackgrounds: boolean;
    pdfExport: boolean;
    aiMemoryStudio: boolean;
    videoMemories: boolean;
    voiceMemories: boolean;
    timeCapsules: boolean;
    unlimitedCollaborators: boolean;
  };
  billingActive: boolean;
}

export interface SearchResultItem {
  resource_type: ResourceType;
  resource_id: string;
  entry_id?: string | null;
  title: string;
  description: string;
  date: string;
  category?: string;
  preview_url?: string | null;
  resource_title: string;
  experience_type?: ExperienceType;
}

export type PdfTemplateCategory = 'advent_calendar' | 'baby_first_year' | 'keepsake';

export type PdfTemplateId =
  | 'christmas-wonderland'
  | 'candy-christmas'
  | 'winter-magic'
  | 'christmas-memories'
  | 'santas-storybook'
  | 'nordic-christmas'
  | 'rainbow-baby'
  | 'little-explorer'
  | 'happy-little-days'
  | 'blooming-memories'
  | 'little-dreamer'
  | 'storybook-adventure'
  | 'classic-heirloom';

export interface PdfCoverCropConfig {
  focalX: number; // 0..1 normalized horizontal focal center
  focalY: number; // 0..1 normalized vertical focal center
  zoom: number;   // 1..3 magnification factor
}

export interface PdfBookPageOverride {
  key: string;
  included: boolean;
  title?: string;
  caption?: string;
  order?: number;
}

export interface PdfBookDraftRecord {
  id: string;
  resourceType: ResourceType;
  resourceId: string;
  templateId: PdfTemplateId;
  coverTitle: string;
  coverSubtitle: string;
  dedicationText: string;
  coverPhotoKey: string | null;
  coverCrop: PdfCoverCropConfig;
  pageSize: 'a4' | 'letter' | 'square';
  orientation: 'portrait' | 'landscape';
  fontChoice: FontChoice;
  backgroundColor: string;
  textColor: string;
  accentColor: string;
  photoLayout: 'single' | 'editorial' | 'grid';
  includeCaptions: boolean;
  includeDates: boolean;
  includePageNumbers: boolean;
  orderMode: 'chronological' | 'reverse';
  includeGuestContributions: boolean;
  selectedGuestContributionIds: string[];
  pageOverrides: PdfBookPageOverride[];
  updatedAt: string;
  updatedBy: string | null;
}

export interface PdfBookStudioPhotoOption {
  key: string;
  label: string;
  dateLabel?: string;
  thumbnailUrl: string | null;
  previewUrl: string | null;
}

export interface PdfBookStudioItem {
  key: string;
  defaultTitle: string;
  defaultCaption: string;
  defaultBody: string;
  dateLabel: string;
  badgeLabel?: string;
  chapterTitle?: string;
  hasPhoto: boolean;
  photoKey: string | null;
  thumbnailUrl: string | null;
  previewUrl: string | null;
}

export interface PdfBookStudioDraftResponse {
  draft: PdfBookDraftRecord | null;
  items: PdfBookStudioItem[];
  photos: PdfBookStudioPhotoOption[];
  canSaveDraft: boolean;
  defaults: {
    coverTitle: string;
    coverSubtitle: string;
    dedicationText: string;
    bookKind: 'advent_calendar' | 'baby_first_year' | 'keepsake';
  };
}

export interface PdfBookExportOptions {
  resourceType: ResourceType;
  resourceId: string;
  templateId?: PdfTemplateId;
  experienceType?: ExperienceType;
  previewMode?: boolean;
  coverTitle: string;
  coverSubtitle?: string;
  dedicationText?: string;
  coverPhotoKey?: string | null;
  coverCrop?: PdfCoverCropConfig;
  pageSize: 'a4' | 'letter' | 'square';
  orientation: 'portrait' | 'landscape';
  fontChoice: FontChoice;
  backgroundColor: string;
  textColor: string;
  accentColor: string;
  photoLayout: 'single' | 'editorial' | 'grid';
  includeCaptions: boolean;
  includeDates?: boolean;
  includePageNumbers: boolean;
  chapterOrder?: string[];
  includeGuestContributions?: boolean;
  selectedGuestContributionIds?: string[];
  pageOverrides?: PdfBookPageOverride[];
}

export type WeddingShareTemplateId =
  | 'minimal-elegant'
  | 'romantic'
  | 'modern-celebration';

export type WeddingQrPaperFormat = 'a4' | 'table-card';

export type WeddingAllowedImageFormat =
  | 'jpeg'
  | 'png'
  | 'webp'
  | 'avif'
  | 'heic'
  | 'gif'
  | 'bmp'
  | 'tiff';

export type WeddingShareApprovalStatus = 'pending' | 'approved' | 'rejected';

export interface WeddingGuestShareSettings {
  id: string;
  experience_id: string;
  enabled: boolean;
  has_token: boolean;
  token_prefix: string | null;
  share_path: string | null;
  token_created_at: string | null;
  token_revoked_at: string | null;
  closes_at: string | null;
  max_file_size_mb: number;
  allowed_formats: WeddingAllowedImageFormat[];
  allow_messages: boolean;
  allow_anonymous: boolean;
  require_approval: boolean;
  show_couple_names: boolean;
  show_wedding_date: boolean;
  show_cover_photo: boolean;
  couple_names_display: string;
  welcome_message: string;
  cover_photo_url: string | null;
  qr_template: WeddingShareTemplateId;
  qr_paper_format: WeddingQrPaperFormat;
  created_at: string;
  updated_at: string;
}

export interface WeddingGuestSharePublicInfo {
  status: 'active' | 'disabled' | 'revoked' | 'expired' | 'not_found';
  active: boolean;
  couple_names: string | null;
  wedding_date: string | null;
  welcome_message: string;
  cover_photo_url: string | null;
  allow_messages: boolean;
  allow_anonymous: boolean;
  require_approval: boolean;
  max_file_size_mb: number;
  allowed_formats: WeddingAllowedImageFormat[];
  closes_at: string | null;
}

export interface WeddingGuestPhotoRecord {
  id: string;
  contribution_id: string;
  experience_id: string;
  mime_type: string;
  size_bytes: number;
  caption: string;
  sort_order: number;
  signed_url: string | null;
  thumbnail_url: string | null;
  original_url?: string | null;
  image_variants?: SignedImageVariantsMap;
  created_at: string;
}

export interface WeddingGuestContributionRecord {
  id: string;
  experience_id: string;
  guest_name: string;
  is_anonymous: boolean;
  message: string;
  source: 'qr_guest_upload';
  approval_status: WeddingShareApprovalStatus;
  is_hidden: boolean;
  is_featured: boolean;
  moderation_note: string;
  moderated_by: string | null;
  moderated_at: string | null;
  photos: WeddingGuestPhotoRecord[];
  created_at: string;
  updated_at: string;
}

export interface WeddingGuestModerationStats {
  total_submissions: number;
  total_photos: number;
  pending_count: number;
  approved_count: number;
  rejected_count: number;
  hidden_count: number;
  featured_count: number;
}

export type MediaStorageObjectType = 'image' | 'video' | 'audio' | 'document' | 'other';

export type StorageWarningLevel = 'normal' | 'warning' | 'critical' | 'exceeded';

export interface StorageMediaBreakdownBytes {
  imagesBytes: number;
  videosBytes: number;
  audioBytes: number;
  documentsBytes: number;
  otherBytes: number;
}

export interface StorageUsageSnapshot {
  userId: string;
  usedBytes: number;
  reservedBytes: number;
  quotaBytes: number;
  remainingBytes: number;
  availableForUploadBytes: number;
  percentUsed: number;
  isOverQuota: boolean;
  warningLevel: StorageWarningLevel;
  lastReconciledAt: string | null;
  breakdown: StorageMediaBreakdownBytes;
}

export interface StorageUsageBreakdown {
  usage: StorageUsageSnapshot;
  byResourceType: Record<string, number>;
  activeObjectCount: number;
}

export interface AdminStorageReconciliationSummary {
  id: string;
  mode: 'dry_run' | 'apply' | 'backfill';
  dryRun: boolean;
  scannedObjects: number;
  usersUpdated: number;
  missingObjectsCount: number;
  untrackedObjectsCount: number;
  sizeMismatchesCount: number;
  unknownOwnerCount: number;
  createdAt: string;
}

export interface AdminStorageOverview {
  totalStorageUsedBytes: number;
  totalAccounts: number;
  averageUsedBytes: number;
  defaultQuotaBytes: number;
  nearQuotaUsersCount: number;
  overQuotaUsersCount: number;
  activeTrackedObjectsCount: number;
  breakdown: StorageMediaBreakdownBytes;
  lastReconciliation: AdminStorageReconciliationSummary | null;
}

export interface AdminStorageUserRow {
  userId: string;
  fullName: string;
  email: string;
  role: UserRole;
  usedBytes: number;
  reservedBytes: number;
  quotaBytes: number;
  remainingBytes: number;
  percentUsed: number;
  isOverQuota: boolean;
  warningLevel: StorageWarningLevel;
  lastReconciledAt: string | null;
  breakdown: StorageMediaBreakdownBytes;
}

export interface StorageReconciliationReport {
  runId: string;
  mode: 'dry_run' | 'apply' | 'backfill';
  dryRun: boolean;
  scannedObjects: number;
  usersUpdated: number;
  missingObjectsCount: number;
  untrackedObjectsCount: number;
  sizeMismatchesCount: number;
  unknownOwnerCount: number;
  createdAt: string;
  sampleIssues: string[];
}

// -----------------------------------------------------------------------------
// Social Sharing System Types
// -----------------------------------------------------------------------------
export type SocialShareVisibility = 'link' | 'invite_only';

export type SocialShareStatus = 'active' | 'revoked' | 'expired';

export interface SocialShareManagementDto {
  id: string;
  resource_type: ResourceType;
  resource_id: string;
  experience_subtype: string;
  visibility: SocialShareVisibility;
  is_active: boolean;
  has_password: boolean;
  expires_at: string | null;
  revoked_at: string | null;
  custom_message: string;
  preferred_locale?: 'en' | 'ro' | 'es' | 'fr' | null;
  show_creator_name: boolean;
  show_cover_photo: boolean;
  include_comments: boolean;
  allow_media_download: boolean;
  allowed_platforms: string[];
  view_count: number;
  last_viewed_at: string | null;
  created_at: string;
  updated_at: string;
  token_prefix: string;
  share_path: string | null;
  status: SocialShareStatus;
}

export interface SocialSharePreviewMetadata {
  title: string;
  description: string;
  ogImageUrl: string;
  ogImageSecureUrl: string | null;
  ogImageWidth: number;
  ogImageHeight: number;
  ogImageAlt: string;
  canonicalUrl: string;
  ogType: 'website';
  ogSiteName: 'STORYNORA';
  ogLocale: string;
  ogLocaleAlternates: string[];
  twitterCard: 'summary_large_image';
  locale: 'en' | 'ro' | 'es' | 'fr';
  category:
    | 'generic'
    | 'advent_calendar'
    | 'memory_wall'
    | 'baby_first_year'
    | 'time_capsule'
    | 'wedding'
    | 'birthday';
  isProtectedOrUnavailable: boolean;
  includeCanonical: boolean;
  cacheVersion: string;
  metaDebuggerUrl: string;
}

export interface PublicShareItemDto {
  id: string;
  kind: 'calendar_day' | 'memory_wall_entry' | 'experience_entry' | 'wedding_guest';
  title: string;
  caption: string;
  body: string;
  entry_date: string | null;
  location: string;
  author_name: string | null;
  day_number?: number;
  chapter_id?: string | null;
  photo_url: string | null;
  thumbnail_url: string | null;
  variants: SignedImageVariantsMap | null;
  audio_url: string | null;
  video_url: string | null;
  extra_photos: Array<{
    url: string | null;
    thumbnail_url: string | null;
    caption?: string;
  }>;
  is_featured?: boolean;
}

export interface PublicShareCommentDto {
  id: string;
  author_name: string;
  body: string;
  created_at: string;
}

export interface PublicSocialShareResponse {
  status:
    | 'active'
    | 'revoked'
    | 'expired'
    | 'not_found'
    | 'password_required'
    | 'invite_required';
  error?: string;
  share?: {
    visibility: SocialShareVisibility;
    experience_subtype: string;
    custom_message: string;
    show_creator_name: boolean;
    creator_name: string | null;
    show_cover_photo: boolean;
    include_comments: boolean;
    allow_media_download: boolean;
    expires_at: string | null;
  };
  experience?: {
    title: string;
    subtitle: string;
    description: string;
    experience_type: string;
    event_date: string | null;
    theme_id: ThemeId;
    theme: CalendarThemeConfig;
    cover_photo_url: string | null;
    is_capsule_locked: boolean;
    capsule_open_at: string | null;
    capsule_status: string | null;
    stats: {
      item_count: number;
      chapter_count: number;
    };
  };
  chapters?: Array<{
    id: string;
    chapter_index: number;
    title: string;
    subtitle: string;
    description: string;
    milestone_date: string | null;
    measurements?: Record<string, unknown> | null;
  }>;
  items?: PublicShareItemDto[];
  comments?: PublicShareCommentDto[];
  calendar_experience?: PublicShareCalendarExperience;
}

export interface PublicShareCalendarExperience {
  baby_name: string;
  calendar_title: string;
  calendar_year: number;
  start_date: string;
  end_date: string;
  timezone: string;
  total_days: number;
  hero_title: string;
  hero_subtitle: string;
  countdown_visible: boolean;
  music_enabled: boolean;
  snow_enabled: boolean;
  sound_effects_enabled: boolean;
  confetti_enabled: boolean;
  background_audio_url: string | null;
  server_today: string;
  days: PublicCalendarDay[];
}

