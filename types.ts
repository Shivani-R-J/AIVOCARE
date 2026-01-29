
export enum UserRole {
  PATIENT = 'PATIENT',
  DOCTOR = 'DOCTOR'
}

export enum SOSStatus {
  ACTIVE = 'ACTIVE',
  RESPONDING = 'RESPONDING',
  RESOLVED = 'RESOLVED'
}

export enum BookingStatus {
  PENDING = 'PENDING',
  CONFIRMED = 'CONFIRMED',
  CANCELLED = 'CANCELLED',
  COMPLETED = 'COMPLETED'
}

export interface EmergencyContact {
  name: string;
  phone: string;
  relation: string;
}

export interface Notification {
  id: string;
  userId: string;
  title: string;
  message: string;
  timestamp: string;
  type: 'SOS_ALERT' | 'BOOKING_REMINDER' | 'SMS_LOG';
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatar?: string;
  specialty?: string; // For doctors
  emergencyContacts?: EmergencyContact[];
  hasCompletedSetup?: boolean;
}

export interface SOSEvent {
  id: string;
  patientId: string;
  patientName: string;
  location: {
    lat: number;
    lng: number;
  };
  status: SOSStatus;
  triggeredAt: string;
  triggerMethod: 'APP_BUTTON' | 'VOICE' | 'EXTERNAL' | 'NOTIFICATION';
  lastPingAt: string;
  respondingDoctorId?: string;
}

export interface Booking {
  id: string;
  patientId: string;
  doctorId: string;
  doctorName: string;
  date: string;
  timeSlot: string;
  status: BookingStatus;
  symptoms?: string;
}

export interface Prescription {
  id: string;
  patientId: string;
  imageUrl: string;
  extractedText: string;
  uploadedAt: string;
  verified: boolean;
}
