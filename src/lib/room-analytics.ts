import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";

export interface RoomTopClientItem {
  userId: string;
  name: string;
  email: string;
  imageUrl: string | null;
  sessions: number;
}

export interface RoomFeaturedReviewItem {
  id: string;
  roomId: string;
  roomName: string;
  workspaceShortName: string;
  rating: number;
  reasonTag: string;
  sentiment: string;
  comment: string;
  userName: string;
  userImageUrl: string | null;
  createdAt: string;
}

export interface RoomOrderedMenuItem {
  facilityId: string;
  facilityName: string;
  category: string;
  unitPrice: number;
  servings: number | null;
  totalQty: number;
  orderCount: number;
  totalSubtotal: number;
}

export interface RoomUsageAnalyticsRow {
  rank: number;
  roomId: string;
  roomName: string;
  roomType: string;
  roomDescription: string | null;
  roomImageUrl: string | null;
  openTime: string;
  closeTime: string;
  capacity: number;
  pricePerHour: number;
  organizationId: string;
  workspaceName: string;
  workspaceShortName: string;
  city: string;
  totalSessions: number;
  totalHours: number;
  uniqueClients: number;
  grossRevenue: number;
  platformFee: number;
  vendorNet: number;
  sharePercent: number;
  topClientName: string | null;
  topClientEmail: string | null;
  topClientImageUrl: string | null;
  topClientSessions: number;
  topClients: RoomTopClientItem[];
  clientBreakdownSummary: string | null;
  peakSlotLabel: string;
  topAddonName: string | null;
  reviewCount: number;
  avgRating: number;
  positiveReviews: number;
  negativeReviews: number;
  topReasonTags: string | null;
  latestReviewQuote: string | null;
  latestReviewerName: string | null;
  latestReviewerImageUrl: string | null;
  firstHalfSessions: number;
  secondHalfSessions: number;
  trendDirection: "NAIK" | "STABIL" | "TURUN";
  predictedNextSessions: number;
  demandCategory: "PALING_SERING" | "CUKUP_DIMINATI" | "JARANG_DIPILIH";
  selectionFactorReason: string;
}

export interface RoomAnalyticsReportPayload {
  startDate: string;
  endDate: string;
  midDate: string;
  totalSessionsAllRooms: number;
  totalHoursAllRooms: number;
  rooms: RoomUsageAnalyticsRow[];
  featuredReviews: RoomFeaturedReviewItem[];
  orderedMenus: RoomOrderedMenuItem[];
  mostUsedRoom: RoomUsageAnalyticsRow | null;
  leastUsedRoom: RoomUsageAnalyticsRow | null;
  narrativeSummary: string;
  executedSql: string;
}

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function formatDateId(iso: string): string {
  const parts = iso.split("-");
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function computeMidDate(startIso: string, endIso: string): string {
  const s = new Date(`${startIso}T00:00:00`);
  const e = new Date(`${endIso}T00:00:00`);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime()) || e <= s) return startIso;
  const midMs = s.getTime() + Math.floor((e.getTime() - s.getTime()) / 2);
  return toIsoDate(new Date(midMs));
}

export function buildRoomAnalyticsSqlPreview(
  startDate: string,
  endDate: string,
  midDate: string,
  organizationId?: string,
): string {
  const orgFilter = organizationId
    ? `    AND o.id = '${organizationId.replace(/'/g, "''")}'`
    : `    -- Lintas seluruh mitra workspace aktif (Super Admin)`;

  return `WITH booking_scoped AS (
  SELECT
    b.id AS booking_id,
    b.roomId,
    b.organizationId,
    b.createdById,
    u.name AS client_name,
    u.email AS client_email,
    u.imageUrl AS client_image_url,
    b.date,
    b.startTime,
    b.endTime,
    COALESCE(b.durationHours, 1) AS duration_hours,
    CAST(b.totalPrice AS DECIMAL(14, 0)) AS total_price,
    CAST(b.platformFee AS DECIMAL(14, 0)) AS platform_fee,
    CAST(b.vendorNet AS DECIMAL(14, 0)) AS vendor_net,
    CASE
      WHEN b.date <= '${midDate}' THEN 'FIRST_HALF'
      ELSE 'SECOND_HALF'
    END AS period_half,
    CASE
      WHEN CAST(SUBSTRING(b.startTime, 1, 2) AS UNSIGNED) < 12 THEN 'Pagi (06.00-11.59)'
      WHEN CAST(SUBSTRING(b.startTime, 1, 2) AS UNSIGNED) < 16 THEN 'Siang (12.00-15.59)'
      WHEN CAST(SUBSTRING(b.startTime, 1, 2) AS UNSIGNED) < 19 THEN 'Sore (16.00-18.59)'
      ELSE 'Malam (19.00-23.59)'
    END AS time_segment
  FROM booking b
  INNER JOIN room r ON r.id = b.roomId
  INNER JOIN organization o ON o.id = b.organizationId
  INNER JOIN user u ON u.id = b.createdById
  WHERE b.deletedAt IS NULL
    AND b.status <> 'DIBATALKAN'
    AND o.isActive = 1
    AND r.isActive = 1
    AND b.date BETWEEN '${startDate}' AND '${endDate}'
${orgFilter}
),
room_usage_agg AS (
  SELECT
    r.id AS room_id,
    COUNT(bs.booking_id) AS total_sessions,
    ROUND(COALESCE(SUM(bs.duration_hours), 0), 2) AS total_hours,
    COUNT(DISTINCT bs.createdById) AS unique_clients,
    COALESCE(SUM(bs.total_price), 0) AS gross_revenue,
    COALESCE(SUM(bs.platform_fee), 0) AS platform_fee,
    COALESCE(SUM(bs.vendor_net), 0) AS vendor_net,
    SUM(CASE WHEN bs.period_half = 'FIRST_HALF' THEN 1 ELSE 0 END) AS first_half_sessions,
    SUM(CASE WHEN bs.period_half = 'SECOND_HALF' THEN 1 ELSE 0 END) AS second_half_sessions,
    SUM(CASE WHEN bs.time_segment = 'Pagi (06.00-11.59)' THEN 1 ELSE 0 END) AS morning_sessions,
    SUM(CASE WHEN bs.time_segment = 'Siang (12.00-15.59)' THEN 1 ELSE 0 END) AS afternoon_sessions,
    SUM(CASE WHEN bs.time_segment = 'Sore (16.00-18.59)' THEN 1 ELSE 0 END) AS evening_sessions,
    SUM(CASE WHEN bs.time_segment = 'Malam (19.00-23.59)' THEN 1 ELSE 0 END) AS night_sessions
  FROM room r
  INNER JOIN organization o ON o.id = r.organizationId
  LEFT JOIN booking_scoped bs ON bs.roomId = r.id
  WHERE r.isActive = 1
    AND o.isActive = 1
${orgFilter}
  GROUP BY r.id
),
client_room_freq AS (
  SELECT
    bs.roomId,
    bs.createdById,
    MAX(bs.client_name) AS client_name,
    MAX(bs.client_email) AS client_email,
    MAX(bs.client_image_url) AS client_image_url,
    COUNT(*) AS client_sessions,
    SUM(bs.total_price) AS client_spend,
    ROW_NUMBER() OVER (
      PARTITION BY bs.roomId
      ORDER BY COUNT(*) DESC, SUM(bs.total_price) DESC
    ) AS rn
  FROM booking_scoped bs
  GROUP BY bs.roomId, bs.createdById
),
addon_room_freq AS (
  SELECT
    bs.roomId,
    f.name AS addon_name,
    SUM(bf.quantity) AS addon_qty,
    ROW_NUMBER() OVER (
      PARTITION BY bs.roomId
      ORDER BY SUM(bf.quantity) DESC, SUM(bf.totalPrice) DESC
    ) AS rn
  FROM booking_scoped bs
  INNER JOIN booking_facility bf ON bf.bookingId = bs.booking_id
  INNER JOIN facility f ON f.id = bf.facilityId
  GROUP BY bs.roomId, f.id, f.name
),
review_room_agg AS (
  SELECT
    rr.roomId,
    COUNT(rr.id) AS review_count,
    ROUND(COALESCE(AVG(rr.rating), 0), 2) AS avg_rating,
    SUM(CASE WHEN rr.sentiment = 'POSITIVE' THEN 1 ELSE 0 END) AS positive_reviews,
    SUM(CASE WHEN rr.sentiment = 'NEGATIVE' THEN 1 ELSE 0 END) AS negative_reviews,
    GROUP_CONCAT(DISTINCT rr.reasonTag ORDER BY rr.createdAt DESC SEPARATOR ' • ') AS top_reason_tags,
    SUBSTRING_INDEX(
      GROUP_CONCAT(rr.comment ORDER BY rr.createdAt DESC SEPARATOR ' || '),
      ' || ',
      1
    ) AS latest_review_quote,
    SUBSTRING_INDEX(
      GROUP_CONCAT(u_rev.name ORDER BY rr.createdAt DESC SEPARATOR ' || '),
      ' || ',
      1
    ) AS latest_reviewer_name,
    SUBSTRING_INDEX(
      GROUP_CONCAT(COALESCE(u_rev.imageUrl, '') ORDER BY rr.createdAt DESC SEPARATOR ' || '),
      ' || ',
      1
    ) AS latest_reviewer_image_url
  FROM room_review rr
  INNER JOIN user u_rev ON u_rev.id = rr.userId
  GROUP BY rr.roomId
)
SELECT
  RANK() OVER (
    ORDER BY rua.total_sessions DESC, rua.total_hours DESC, rua.gross_revenue DESC
  ) AS usage_rank,
  r.id AS roomId,
  r.name AS roomName,
  r.type AS roomType,
  r.description AS roomDescription,
  r.imageUrl AS roomImageUrl,
  r.openTime AS openTime,
  r.closeTime AS closeTime,
  r.capacity AS capacity,
  CAST(r.pricePerHour AS DECIMAL(14, 0)) AS pricePerHour,
  o.id AS organizationId,
  o.name AS workspaceName,
  o.shortName AS workspaceShortName,
  o.city AS city,
  rua.total_sessions,
  rua.total_hours,
  rua.unique_clients,
  rua.gross_revenue,
  rua.platform_fee,
  rua.vendor_net,
  rua.first_half_sessions,
  rua.second_half_sessions,
  rua.morning_sessions,
  rua.afternoon_sessions,
  rua.evening_sessions,
  rua.night_sessions,
  top_c.client_name AS topClientName,
  top_c.client_email AS topClientEmail,
  top_c.client_image_url AS topClientImageUrl,
  COALESCE(top_c.client_sessions, 0) AS topClientSessions,
  top_a.addon_name AS topAddonName,
  COALESCE(rra.review_count, 0) AS reviewCount,
  COALESCE(rra.avg_rating, 0) AS avgRating,
  COALESCE(rra.positive_reviews, 0) AS positiveReviews,
  COALESCE(rra.negative_reviews, 0) AS negativeReviews,
  rra.top_reason_tags AS topReasonTags,
  rra.latest_review_quote AS latestReviewQuote,
  rra.latest_reviewer_name AS latestReviewerName,
  NULLIF(rra.latest_reviewer_image_url, '') AS latestReviewerImageUrl
FROM room r
INNER JOIN organization o ON o.id = r.organizationId
INNER JOIN room_usage_agg rua ON rua.room_id = r.id
LEFT JOIN client_room_freq top_c ON top_c.roomId = r.id AND top_c.rn = 1
LEFT JOIN addon_room_freq top_a ON top_a.roomId = r.id AND top_a.rn = 1
LEFT JOIN review_room_agg rra ON rra.roomId = r.id
ORDER BY rua.total_sessions DESC, rua.total_hours DESC, rua.gross_revenue DESC;`;
}

function buildPeakSlotLabel(row: {
  morning: number;
  afternoon: number;
  evening: number;
  night: number;
}): string {
  const slots = [
    { label: "Pagi (06.00–11.59)", val: row.morning },
    { label: "Siang (12.00–15.59)", val: row.afternoon },
    { label: "Sore (16.00–18.59)", val: row.evening },
    { label: "Malam (19.00–23.59)", val: row.night },
  ].sort((a, b) => b.val - a.val);
  if (!slots[0] || slots[0].val === 0) return "Belum ada sesi";
  return slots[0].label;
}

function buildSelectionFactorReason(item: {
  totalSessions: number;
  demandCategory: "PALING_SERING" | "CUKUP_DIMINATI" | "JARANG_DIPILIH";
  pricePerHour: number;
  capacity: number;
  avgRating: number;
  reviewCount: number;
  topReasonTags: string | null;
  latestReviewQuote: string | null;
}): string {
  const priceLabel = `Rp ${item.pricePerHour.toLocaleString("id-ID")}/jam`;
  const ratingText =
    item.reviewCount > 0
      ? `rating ★ ${item.avgRating.toFixed(1)} (${item.reviewCount} ulasan)`
      : "belum ada ulasan penyewa";

  if (item.demandCategory === "PALING_SERING") {
    const tagPart = item.topReasonTags ? ` Alasan utama di ulasan: ${item.topReasonTags}.` : "";
    const quotePart = item.latestReviewQuote ? ` Catatan klien: "${item.latestReviewQuote}"` : "";
    return `Banyak dipilih klien (${item.totalSessions} sesi, tarif ${priceLabel}, kapasitas ${item.capacity} org, ${ratingText}).${tagPart}${quotePart}`;
  }

  if (item.demandCategory === "JARANG_DIPILIH") {
    const priceHint =
      item.pricePerHour >= 150000
        ? `tarif ${priceLabel} berada di segmen premium/acara khusus`
        : `tarif ${priceLabel} dengan kapasitas ${item.capacity} org cenderung tergeser oleh ruang yang lebih spesifik`;
    const tagPart = item.topReasonTags ? ` Sorotan ulasan: ${item.topReasonTags}.` : "";
    const quotePart = item.latestReviewQuote ? ` Masukan klien: "${item.latestReviewQuote}"` : "";
    return `Jarang dipesan (${item.totalSessions} sesi, ${priceHint}, ${ratingText}).${tagPart}${quotePart}`;
  }

  const tagPart = item.topReasonTags ? ` Sorotan ulasan: ${item.topReasonTags}.` : "";
  return `Permintaan moderat (${item.totalSessions} sesi, tarif ${priceLabel}, kapasitas ${item.capacity} org, ${ratingText}).${tagPart}`;
}

export async function getRoomUsageAnalytics(params: {
  startDate: string;
  endDate: string;
  organizationId?: string;
  roomId?: string;
}): Promise<RoomAnalyticsReportPayload> {
  const { startDate, endDate, organizationId, roomId } = params;
  const midDate = computeMidDate(startDate, endDate);

  const orgScopeWhere = organizationId
    ? Prisma.sql`AND o.id = ${organizationId}`
    : Prisma.empty;
  const roomScopeWhere = roomId
    ? Prisma.sql`AND r.id = ${roomId}`
    : Prisma.empty;

  const periodStartDate = new Date(`${startDate}T00:00:00.000Z`);
  const periodEndDate = new Date(`${endDate}T23:59:59.999Z`);

  const [rawRows, rawTopClients, rawFeaturedReviews, rawOrderedMenus] = await Promise.all([
    prisma.$queryRaw<Array<Record<string, unknown>>>(Prisma.sql`
      WITH booking_scoped AS (
        SELECT
          b.id AS booking_id,
          b.roomId,
          b.organizationId,
          b.createdById,
          u.name AS client_name,
          u.email AS client_email,
          u.imageUrl AS client_image_url,
          b.date,
          b.startTime,
          b.endTime,
          COALESCE(b.durationHours, 1) AS duration_hours,
          CAST(b.totalPrice AS DECIMAL(14, 0)) AS total_price,
          CAST(b.platformFee AS DECIMAL(14, 0)) AS platform_fee,
          CAST(b.vendorNet AS DECIMAL(14, 0)) AS vendor_net,
          CASE
            WHEN b.date <= ${midDate} THEN 'FIRST_HALF'
            ELSE 'SECOND_HALF'
          END AS period_half,
          CASE
            WHEN CAST(SUBSTRING(b.startTime, 1, 2) AS UNSIGNED) < 12 THEN 'MORNING'
            WHEN CAST(SUBSTRING(b.startTime, 1, 2) AS UNSIGNED) < 16 THEN 'AFTERNOON'
            WHEN CAST(SUBSTRING(b.startTime, 1, 2) AS UNSIGNED) < 19 THEN 'EVENING'
            ELSE 'NIGHT'
          END AS time_segment
        FROM booking b
        INNER JOIN room r ON r.id = b.roomId
        INNER JOIN organization o ON o.id = b.organizationId
        INNER JOIN user u ON u.id = b.createdById
        WHERE b.deletedAt IS NULL
          AND b.status <> 'DIBATALKAN'
          AND o.isActive = 1
          AND r.isActive = 1
          AND b.date BETWEEN ${startDate} AND ${endDate}
          ${orgScopeWhere}
          ${roomScopeWhere}
      ),
      room_usage_agg AS (
        SELECT
          r.id AS room_id,
          COUNT(bs.booking_id) AS total_sessions,
          ROUND(COALESCE(SUM(bs.duration_hours), 0), 2) AS total_hours,
          COUNT(DISTINCT bs.createdById) AS unique_clients,
          COALESCE(SUM(bs.total_price), 0) AS gross_revenue,
          COALESCE(SUM(bs.platform_fee), 0) AS platform_fee,
          COALESCE(SUM(bs.vendor_net), 0) AS vendor_net,
          SUM(CASE WHEN bs.period_half = 'FIRST_HALF' THEN 1 ELSE 0 END) AS first_half_sessions,
          SUM(CASE WHEN bs.period_half = 'SECOND_HALF' THEN 1 ELSE 0 END) AS second_half_sessions,
          SUM(CASE WHEN bs.time_segment = 'MORNING' THEN 1 ELSE 0 END) AS morning_sessions,
          SUM(CASE WHEN bs.time_segment = 'AFTERNOON' THEN 1 ELSE 0 END) AS afternoon_sessions,
          SUM(CASE WHEN bs.time_segment = 'EVENING' THEN 1 ELSE 0 END) AS evening_sessions,
          SUM(CASE WHEN bs.time_segment = 'NIGHT' THEN 1 ELSE 0 END) AS night_sessions
        FROM room r
        INNER JOIN organization o ON o.id = r.organizationId
        LEFT JOIN booking_scoped bs ON bs.roomId = r.id
        WHERE r.isActive = 1
          AND o.isActive = 1
          ${orgScopeWhere}
          ${roomScopeWhere}
        GROUP BY r.id
      ),
      client_room_freq AS (
        SELECT
          bs.roomId,
          bs.createdById,
          MAX(bs.client_name) AS client_name,
          MAX(bs.client_email) AS client_email,
          MAX(bs.client_image_url) AS client_image_url,
          COUNT(*) AS client_sessions,
          SUM(bs.total_price) AS client_spend,
          ROW_NUMBER() OVER (
            PARTITION BY bs.roomId
            ORDER BY COUNT(*) DESC, SUM(bs.total_price) DESC
          ) AS rn
        FROM booking_scoped bs
        GROUP BY bs.roomId, bs.createdById
      ),
      addon_room_freq AS (
        SELECT
          bs.roomId,
          f.name AS addon_name,
          SUM(bf.quantity) AS addon_qty,
          ROW_NUMBER() OVER (
            PARTITION BY bs.roomId
            ORDER BY SUM(bf.quantity) DESC, SUM(bf.totalPrice) DESC
          ) AS rn
        FROM booking_scoped bs
        INNER JOIN booking_facility bf ON bf.bookingId = bs.booking_id
        INNER JOIN facility f ON f.id = bf.facilityId
        GROUP BY bs.roomId, f.id, f.name
      ),
      review_room_agg AS (
        SELECT
          rr.roomId,
          COUNT(rr.id) AS review_count,
          ROUND(COALESCE(AVG(rr.rating), 0), 2) AS avg_rating,
          SUM(CASE WHEN rr.sentiment = 'POSITIVE' THEN 1 ELSE 0 END) AS positive_reviews,
          SUM(CASE WHEN rr.sentiment = 'NEGATIVE' THEN 1 ELSE 0 END) AS negative_reviews,
          GROUP_CONCAT(DISTINCT rr.reasonTag ORDER BY rr.createdAt DESC SEPARATOR ' • ') AS top_reason_tags,
          SUBSTRING_INDEX(
            GROUP_CONCAT(rr.comment ORDER BY rr.createdAt DESC SEPARATOR ' || '),
            ' || ',
            1
          ) AS latest_review_quote,
          SUBSTRING_INDEX(
            GROUP_CONCAT(u_rev.name ORDER BY rr.createdAt DESC SEPARATOR ' || '),
            ' || ',
            1
          ) AS latest_reviewer_name,
          SUBSTRING_INDEX(
            GROUP_CONCAT(COALESCE(u_rev.imageUrl, '') ORDER BY rr.createdAt DESC SEPARATOR ' || '),
            ' || ',
            1
          ) AS latest_reviewer_image_url
        FROM room_review rr
        INNER JOIN user u_rev ON u_rev.id = rr.userId
        GROUP BY rr.roomId
      )
      SELECT
        RANK() OVER (
          ORDER BY rua.total_sessions DESC, rua.total_hours DESC, rua.gross_revenue DESC
        ) AS usage_rank,
        r.id AS roomId,
        r.name AS roomName,
        r.type AS roomType,
        r.description AS roomDescription,
        r.imageUrl AS roomImageUrl,
        r.openTime AS openTime,
        r.closeTime AS closeTime,
        r.capacity AS capacity,
        CAST(r.pricePerHour AS DECIMAL(14, 0)) AS pricePerHour,
        o.id AS organizationId,
        o.name AS workspaceName,
        o.shortName AS workspaceShortName,
        o.city AS city,
        rua.total_sessions,
        rua.total_hours,
        rua.unique_clients,
        rua.gross_revenue,
        rua.platform_fee,
        rua.vendor_net,
        rua.first_half_sessions,
        rua.second_half_sessions,
        rua.morning_sessions,
        rua.afternoon_sessions,
        rua.evening_sessions,
        rua.night_sessions,
        top_c.client_name AS topClientName,
        top_c.client_email AS topClientEmail,
        top_c.client_image_url AS topClientImageUrl,
        COALESCE(top_c.client_sessions, 0) AS topClientSessions,
        top_a.addon_name AS topAddonName,
        COALESCE(rra.review_count, 0) AS reviewCount,
        COALESCE(rra.avg_rating, 0) AS avgRating,
        COALESCE(rra.positive_reviews, 0) AS positiveReviews,
        COALESCE(rra.negative_reviews, 0) AS negativeReviews,
        rra.top_reason_tags AS topReasonTags,
        rra.latest_review_quote AS latestReviewQuote,
        rra.latest_reviewer_name AS latestReviewerName,
        NULLIF(rra.latest_reviewer_image_url, '') AS latestReviewerImageUrl
      FROM room r
      INNER JOIN organization o ON o.id = r.organizationId
      INNER JOIN room_usage_agg rua ON rua.room_id = r.id
      LEFT JOIN client_room_freq top_c ON top_c.roomId = r.id AND top_c.rn = 1
      LEFT JOIN addon_room_freq top_a ON top_a.roomId = r.id AND top_a.rn = 1
      LEFT JOIN review_room_agg rra ON rra.roomId = r.id
      ORDER BY rua.total_sessions DESC, rua.total_hours DESC, rua.gross_revenue DESC
    `),
    prisma.$queryRaw<Array<Record<string, unknown>>>(Prisma.sql`
      WITH ranked_clients AS (
        SELECT
          b.roomId,
          u.id AS userId,
          u.name AS clientName,
          u.email AS clientEmail,
          u.imageUrl AS clientImageUrl,
          COUNT(*) AS sessions,
          SUM(CAST(b.totalPrice AS DECIMAL(14, 0))) AS totalSpend,
          ROW_NUMBER() OVER (
            PARTITION BY b.roomId
            ORDER BY COUNT(*) DESC, SUM(CAST(b.totalPrice AS DECIMAL(14, 0))) DESC
          ) AS rn
        FROM booking b
        INNER JOIN room r ON r.id = b.roomId
        INNER JOIN organization o ON o.id = b.organizationId
        INNER JOIN user u ON u.id = b.createdById
        WHERE b.deletedAt IS NULL
          AND b.status <> 'DIBATALKAN'
          AND o.isActive = 1
          AND r.isActive = 1
          AND b.date BETWEEN ${startDate} AND ${endDate}
          ${orgScopeWhere}
          ${roomScopeWhere}
        GROUP BY b.roomId, u.id, u.name, u.email, u.imageUrl
      )
      SELECT roomId, userId, clientName, clientEmail, clientImageUrl, sessions
      FROM ranked_clients
      WHERE rn <= 4
      ORDER BY roomId ASC, sessions DESC
    `),
    prisma.roomReview.findMany({
      where: {
        ...(roomId ? { roomId } : {}),
        createdAt: { gte: periodStartDate, lte: periodEndDate },
        room: { isActive: true },
        organization: { isActive: true, ...(organizationId ? { id: organizationId } : {}) },
      },
      include: {
        room: { select: { name: true } },
        organization: { select: { shortName: true } },
        user: { select: { name: true, imageUrl: true } },
      },
      orderBy: [{ createdAt: "desc" }],
      take: 60,
    }),
    prisma.$queryRaw<Array<Record<string, unknown>>>(Prisma.sql`
      SELECT
        f.id AS facilityId,
        f.name AS facilityName,
        f.category,
        CAST(f.price AS DECIMAL(14, 0)) AS unitPrice,
        f.servings,
        COALESCE(SUM(bf.quantity), 0) AS totalQty,
        COUNT(DISTINCT bf.bookingId) AS orderCount,
        CAST(COALESCE(SUM(bf.totalPrice), 0) AS DECIMAL(14, 0)) AS totalSubtotal
      FROM booking_facility bf
      INNER JOIN booking b ON b.id = bf.bookingId
      INNER JOIN room r ON r.id = b.roomId
      INNER JOIN organization o ON o.id = b.organizationId
      INNER JOIN facility f ON f.id = bf.facilityId
      WHERE b.deletedAt IS NULL
        AND b.status <> 'DIBATALKAN'
        AND o.isActive = 1
        AND r.isActive = 1
        AND b.date BETWEEN ${startDate} AND ${endDate}
        ${orgScopeWhere}
        ${roomScopeWhere}
      GROUP BY f.id, f.name, f.category, f.price, f.servings
      ORDER BY totalQty DESC, totalSubtotal DESC
    `),
  ]);

  const clientsByRoomId = new Map<string, RoomTopClientItem[]>();
  for (const row of rawTopClients) {
    const rId = String(row.roomId);
    const arr = clientsByRoomId.get(rId) ?? [];
    arr.push({
      userId: String(row.userId),
      name: String(row.clientName),
      email: String(row.clientEmail),
      imageUrl: row.clientImageUrl ? String(row.clientImageUrl) : null,
      sessions: Number(row.sessions ?? 0),
    });
    clientsByRoomId.set(rId, arr);
  }

  const totalSessionsAllRooms = rawRows.reduce(
    (sum, row) => sum + Number(row.total_sessions ?? 0),
    0,
  );
  const totalHoursAllRooms =
    Math.round(
      rawRows.reduce((sum, row) => sum + Number(row.total_hours ?? 0), 0) * 100,
    ) / 100;

  const maxSessions = Math.max(
    1,
    ...rawRows.map((r) => Number(r.total_sessions ?? 0)),
  );

  const rooms: RoomUsageAnalyticsRow[] = rawRows.map((row, idx) => {
    const rId = String(row.roomId);
    const totalSessions = Number(row.total_sessions ?? 0);
    const totalHours = Math.round(Number(row.total_hours ?? 0) * 100) / 100;
    const firstHalf = Number(row.first_half_sessions ?? 0);
    const secondHalf = Number(row.second_half_sessions ?? 0);
    const pricePerHour = Number(row.pricePerHour ?? 0);
    const capacity = Number(row.capacity ?? 0);
    const reviewCount = Number(row.reviewCount ?? 0);
    const avgRating = Number(row.avgRating ?? 0);
    const topReasonTags = row.topReasonTags ? String(row.topReasonTags) : null;
    const latestReviewQuote = row.latestReviewQuote
      ? String(row.latestReviewQuote)
      : null;

    let trendDirection: "NAIK" | "STABIL" | "TURUN" = "STABIL";
    if (secondHalf > firstHalf) trendDirection = "NAIK";
    else if (secondHalf < firstHalf && totalSessions > 0) trendDirection = "TURUN";

    const predictedNextSessions =
      totalSessions === 0
        ? 0
        : trendDirection === "NAIK"
          ? Math.max(totalSessions + 1, Math.round(secondHalf * 2.15))
          : trendDirection === "TURUN"
            ? Math.max(1, Math.round(secondHalf * 1.6))
            : totalSessions;

    const demandCategory: "PALING_SERING" | "CUKUP_DIMINATI" | "JARANG_DIPILIH" =
      totalSessions >= Math.max(2, Math.ceil(maxSessions * 0.6))
        ? "PALING_SERING"
        : totalSessions <= 1
          ? "JARANG_DIPILIH"
          : "CUKUP_DIMINATI";

    const sharePercent =
      totalSessionsAllRooms > 0
        ? Math.round((totalSessions / totalSessionsAllRooms) * 1000) / 10
        : 0;

    const topClients = clientsByRoomId.get(rId) ?? [];
    const clientBreakdownSummary =
      topClients.length > 0
        ? topClients.map((c) => `${c.name} (${c.sessions}x)`).join(", ")
        : null;

    return {
      rank: Number(row.usage_rank ?? idx + 1),
      roomId: rId,
      roomName: String(row.roomName),
      roomType: String(row.roomType),
      roomDescription: row.roomDescription ? String(row.roomDescription) : null,
      roomImageUrl: row.roomImageUrl ? String(row.roomImageUrl) : null,
      openTime: String(row.openTime ?? "08:00"),
      closeTime: String(row.closeTime ?? "22:00"),
      capacity,
      pricePerHour,
      organizationId: String(row.organizationId),
      workspaceName: String(row.workspaceName),
      workspaceShortName: String(row.workspaceShortName),
      city: String(row.city),
      totalSessions,
      totalHours,
      uniqueClients: Number(row.unique_clients ?? 0),
      grossRevenue: Number(row.gross_revenue ?? 0),
      platformFee: Number(row.platform_fee ?? 0),
      vendorNet: Number(row.vendor_net ?? 0),
      sharePercent,
      topClientName: row.topClientName ? String(row.topClientName) : null,
      topClientEmail: row.topClientEmail ? String(row.topClientEmail) : null,
      topClientImageUrl: row.topClientImageUrl ? String(row.topClientImageUrl) : null,
      topClientSessions: Number(row.topClientSessions ?? 0),
      topClients,
      clientBreakdownSummary,
      peakSlotLabel: buildPeakSlotLabel({
        morning: Number(row.morning_sessions ?? 0),
        afternoon: Number(row.afternoon_sessions ?? 0),
        evening: Number(row.evening_sessions ?? 0),
        night: Number(row.night_sessions ?? 0),
      }),
      topAddonName: row.topAddonName ? String(row.topAddonName) : null,
      reviewCount,
      avgRating,
      positiveReviews: Number(row.positiveReviews ?? 0),
      negativeReviews: Number(row.negativeReviews ?? 0),
      topReasonTags,
      latestReviewQuote,
      latestReviewerName: row.latestReviewerName
        ? String(row.latestReviewerName)
        : null,
      latestReviewerImageUrl: row.latestReviewerImageUrl
        ? String(row.latestReviewerImageUrl)
        : null,
      firstHalfSessions: firstHalf,
      secondHalfSessions: secondHalf,
      trendDirection,
      predictedNextSessions,
      demandCategory,
      selectionFactorReason: buildSelectionFactorReason({
        totalSessions,
        demandCategory,
        pricePerHour,
        capacity,
        avgRating,
        reviewCount,
        topReasonTags,
        latestReviewQuote,
      }),
    };
  });

  const mostUsedRoom = rooms[0] && rooms[0].totalSessions > 0 ? rooms[0] : null;
  const leastUsedRoom =
    rooms.length > 1
      ? [...rooms].sort((a, b) => a.totalSessions - b.totalSessions || b.pricePerHour - a.pricePerHour)[0] ?? null
      : null;

  let narrativeSummary = `Belum ada transaksi pemesanan ruangan pada rentang tanggal ${formatDateId(startDate)} s.d. ${formatDateId(endDate)}.`;
  if (mostUsedRoom) {
    const clientInfo = mostUsedRoom.topClientName
      ? `oleh ${mostUsedRoom.uniqueClients} klien berbeda (tersering: ${mostUsedRoom.topClientName}, ${mostUsedRoom.topClientSessions}x)`
      : `oleh ${mostUsedRoom.uniqueClients} klien`;
    const addonInfo = mostUsedRoom.topAddonName
      ? `, dengan add-on/menu terlaris ${mostUsedRoom.topAddonName}`
      : "";
    const leastInfo =
      leastUsedRoom && leastUsedRoom.roomId !== mostUsedRoom.roomId
        ? ` Sebaliknya, ${leastUsedRoom.roomName} (${leastUsedRoom.workspaceShortName}) paling jarang dipilih (${leastUsedRoom.totalSessions} sesi) karena tarif Rp ${leastUsedRoom.pricePerHour.toLocaleString("id-ID")}/jam dan kapasitas ${leastUsedRoom.capacity} orang cenderung lebih spesifik.`
        : "";
    narrativeSummary =
      `Pada periode ${formatDateId(startDate)} s.d. ${formatDateId(endDate)}, ruangan yang paling sering digunakan oleh klien adalah ${mostUsedRoom.roomName} (${mostUsedRoom.workspaceShortName}) sebanyak ${mostUsedRoom.totalSessions} sesi (${mostUsedRoom.totalHours} jam / ${mostUsedRoom.sharePercent}% pangsa pemakaian) ${clientInfo}, puncak pemesanan di waktu ${mostUsedRoom.peakSlotLabel}${addonInfo}. Berdasarkan tren periode berjalan, permintaan diproyeksikan sekitar ${mostUsedRoom.predictedNextSessions} sesi pada periode berikutnya (tren ${mostUsedRoom.trendDirection.toLowerCase()}).${leastInfo}`;
  }

  const featuredReviews: RoomFeaturedReviewItem[] = rawFeaturedReviews.map((rv) => ({
    id: rv.id,
    roomId: rv.roomId,
    roomName: rv.room.name,
    workspaceShortName: rv.organization.shortName,
    rating: rv.rating,
    reasonTag: rv.reasonTag,
    sentiment: rv.sentiment,
    comment: rv.comment,
    userName: rv.user.name,
    userImageUrl: rv.user.imageUrl,
    createdAt: rv.createdAt.toISOString(),
  }));

  const orderedMenus: RoomOrderedMenuItem[] = rawOrderedMenus.map((m) => ({
    facilityId: String(m.facilityId),
    facilityName: String(m.facilityName),
    category: String(m.category),
    unitPrice: Number(m.unitPrice ?? 0),
    servings: m.servings !== null && m.servings !== undefined ? Number(m.servings) : null,
    totalQty: Number(m.totalQty ?? 0),
    orderCount: Number(m.orderCount ?? 0),
    totalSubtotal: Number(m.totalSubtotal ?? 0),
  }));

  return {
    startDate,
    endDate,
    midDate,
    totalSessionsAllRooms,
    totalHoursAllRooms,
    rooms,
    featuredReviews,
    orderedMenus,
    mostUsedRoom,
    leastUsedRoom,
    narrativeSummary,
    executedSql: buildRoomAnalyticsSqlPreview(startDate, endDate, midDate, organizationId),
  };
}
