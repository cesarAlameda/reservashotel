import { Day } from './dates';

export type Role = 'ADMIN' | 'MANAGER' | 'RECEPTIONIST' | 'HOUSEKEEPING';
export type Status = 'PENDING' | 'CONFIRMED' | 'CHECKED_IN' | 'CHECKED_OUT' | 'CANCELLED' | 'NO_SHOW';
export type Source = 'DIRECT' | 'WEBSITE' | 'PHONE' | 'WALK_IN' | 'BOOKING_COM' | 'EXPEDIA' | 'AIRBNB' | 'AGENCY' | 'OTHER';
export type Cleaning = 'CLEAN' | 'DIRTY' | 'CLEANING';
export type ChargeMode = 'PER_STAY' | 'PER_NIGHT' | 'PER_PERSON' | 'PER_PERSON_NIGHT';
export type Method = 'CASH' | 'CARD' | 'TRANSFER' | 'ONLINE' | 'OTHER';

export interface Page<T> { items: T[]; total: number; page: number; pages: number }
export interface User { id: number; email: string; fullName: string; role: Role; active: boolean; propertyIds: number[] }

export interface Property {
  id: number; slug: string; name: string; tagline: string | null; description: string | null; address: string | null; city: string | null;
  country: string; phone: string | null; email: string | null; currency: string; timezone: string; checkInTime: string; checkOutTime: string;
  taxName: string; taxRate: number; legalName: string | null; taxId: string | null; invoicePrefix: string; freeCancelHours: number;
  onlineBooking: boolean; autoConfirmOnline: boolean; coverUrl: string | null;
}
export interface RoomType {
  id: number; name: string; description: string | null; basePrice: number; capacity: number; beds: string | null; sizeSqm: number | null;
  amenities: string; photoUrl: string | null; active: boolean;
}
export interface Room {
  id: number; number: string; floor: number; roomTypeId: number; roomTypeName: string; housekeeping: Cleaning; active: boolean; notes: string | null;
  icalToken: string | null; icalImportUrl: string | null; icalSyncedAt: string | null; icalError: string | null;
}
export interface Extra { id: number; name: string; description: string | null; price: number; chargeMode: ChargeMode; bookable: boolean; active: boolean }
export interface RateRule {
  id: number; roomTypeId: number | null; name: string; startDate: Day; endDate: Day; weekdays: number; adjustment: 'FIXED' | 'PERCENT';
  amount: number; minNights: number; closed: boolean; priority: number;
}
export interface Guest {
  id: number; firstName: string; lastName: string; email: string | null; phone: string | null; nationality: string | null; documentType: string | null;
  documentNumber: string | null; birthDate: Day | null; address: string | null; city: string | null; country: string | null; taxId: string | null;
  notes: string | null; vip: boolean; anonymized: boolean;
}
export interface Booking {
  id: number; code: string; guestId: number; guestName: string; vip: boolean; roomId: number; roomNumber: string; roomTypeName: string;
  checkIn: Day; checkOut: Day; nights: number; adults: number; children: number; status: Status; source: Source;
  externalRef: string | null; incomplete: boolean; total: number; balance: number;
}
export interface BookingDetail {
  summary: Booking; guest: Guest; roomTypeId: number; housekeeping: Cleaning; notes: string | null; specialRequests: string | null; roomTotal: number;
  paid: number; nightPrices: { night: Day; price: number }[];
  charges: { id: number; description: string; quantity: number; unitPrice: number; amount: number }[];
  payments: { id: number; amount: number; method: Method; reference: string | null; createdBy: string; createdAt: string }[];
  invoices: { id: number; number: string; kind: 'INVOICE' | 'CREDIT_NOTE'; total: number; issuedOn: Day }[];
  history: { action: string; detail: string | null; actor: string; createdAt: string }[];
}
export interface Offer {
  type: RoomType; rooms: { id: number; number: string; floor: number }[];
  quote: { nights: { date: Day; price: number }[]; total: number; minNights: number; closed: boolean };
}
export type RoomState = 'FREE' | 'ARRIVING' | 'OCCUPIED' | 'LEAVING' | 'BLOCKED';
export interface RoomTonight { id: number; number: string; floor: number; roomTypeName: string; housekeeping: Cleaning; state: RoomState; bookingId: number | null; guestName: string | null }
export interface Dashboard {
  today: Day; arrivals: Booking[]; departures: Booking[]; inHouseRooms: number; inHouseGuests: number; pending: number; incomplete: number; rooms: RoomTonight[];
  forecast: { date: Day; occupied: number; available: number }[];
}
export interface Block { id: number; roomId: number; startDate: Day; endDate: Day; reason: string; source: 'MANUAL' | 'ICAL' }
export interface PlanningRoom { id: number; number: string; floor: number; roomTypeId: number; roomTypeName: string; housekeeping: Cleaning }
export interface Planning { today: Day; rooms: PlanningRoom[]; bookings: Booking[]; blocks: Block[] }
export interface CleaningRoom { id: number; number: string; floor: number; roomTypeName: string; housekeeping: Cleaning; notes: string | null; occupied: boolean; leavesToday: boolean; arrivesToday: boolean }
export interface Invoice { id: number; bookingId: number; number: string; kind: 'INVOICE' | 'CREDIT_NOTE'; issuedOn: Day; customerName: string; netAmount: number; taxAmount: number; total: number }
export interface ApiKey { id: number; name: string; source: Source; hint: string; lastUsedAt: string | null; secret: string | null }
export type Outcome = 'CREATED' | 'UPDATED' | 'UNCHANGED' | 'CANCELLED' | 'SKIPPED' | 'REJECTED';
export interface ImportReport {
  preview: boolean; created: number; updated: number; cancelled: number; unchanged: number; rejected: number; unknownTypes: string[];
  lines: { row: number; reference: string | null; guest: string; checkIn: string | null; checkOut: string | null; roomType: string; outcome: Outcome; code: string | null; problem: string | null }[];
}
export interface Slice { key: string; nights: number; revenue: number }
export interface Report {
  roomNights: number; soldNights: number; occupancy: number; adr: number; revpar: number; roomRevenue: number; extrasRevenue: number; bookings: number;
  cancelled: number; days: { date: Day; sold: number; revenue: number }[]; bySource: Slice[]; byRoomType: Slice[];
}

export interface SiteType { id: number; name: string; description: string | null; capacity: number; beds: string | null; sizeSqm: number | null; amenities: string[]; photoUrl: string | null; basePrice: number }
export interface SiteExtra { id: number; name: string; description: string | null; price: number; chargeMode: ChargeMode }
export interface Site {
  slug: string; name: string; tagline: string | null; description: string | null; address: string | null; city: string | null; country: string; phone: string | null;
  email: string | null; currency: string; timezone: string; checkInTime: string; checkOutTime: string; taxName: string; freeCancelHours: number; coverUrl: string | null;
  today: Day; floors: number[]; roomTypes: SiteType[]; extras: SiteExtra[];
}
export interface SiteOffer { roomTypeId: number; roomsLeft: number; total: number; perNight: number; minNights: number; sellable: boolean }
export interface SiteBooking {
  code: string; status: Status; guestName: string; roomTypeName: string; checkIn: Day; checkOut: Day; nights: number; adults: number; children: number;
  extras: { description: string; quantity: number; amount: number }[]; roomTotal: number; total: number; balance: number; freeCancelUntil: string; cancellable: boolean;
}
