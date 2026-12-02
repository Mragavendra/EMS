export type Role = "admin" | "manager" | "employee";

export interface UserRef {
  _id: string;
  name: string;
  email: string;
  role?: Role;
  employeeCode?: string;
  designation?: string;
  isActive?: boolean;
  avatarUrl?: string | null;
}

export interface DepartmentRef {
  _id: string;
  name: string;
}

export interface User {
  _id: string;
  employeeCode?: string;
  name: string;
  email: string;
  role: Role;
  isActive: boolean;
  managerId: UserRef | null;
  departmentId: DepartmentRef | null;
  designation?: string;
  phone?: string;
  joiningDate?: string | null;
  dateOfBirth?: string | null;
  address?: string;
  emergencyContact?: { name?: string; phone?: string; relation?: string };
  mustChangePassword: boolean;
  lastLoginAt?: string | null;
  avatarUrl?: string | null;
  createdAt: string;
  teamSize?: number;
}

export interface Department {
  _id: string;
  name: string;
  description?: string;
  isActive: boolean;
  memberCount: number;
  createdAt: string;
}

export type TaskStatus = "pending" | "in_progress" | "in_review" | "completed";
export type TaskPriority = "low" | "medium" | "high";

export interface Task {
  _id: string;
  title: string;
  description?: string;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string;
  assignedBy: UserRef | null;
  assignedTo: UserRef | null;
  completedAt?: string | null;
  submittedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TaskSummary {
  total: number;
  pending: number;
  inProgress: number;
  inReview: number;
  completed: number;
  overdue: number;
  dueToday: number;
}

export interface Comment {
  _id: string;
  body: string;
  author: UserRef;
  createdAt: string;
}

export interface Attachment {
  _id: string;
  filename: string;
  contentType: string;
  size: number;
  uploadedBy: { _id: string; name: string };
  createdAt: string;
}

export interface AuditEntry {
  _id: string;
  actor: { _id: string; name: string; role: Role; email?: string } | null;
  action: string;
  entityType: string;
  entityId?: string;
  summary: string;
  details?: Record<string, { from: unknown; to: unknown }>;
  createdAt: string;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  pages: number;
}

export interface Notification {
  _id: string;
  type: string;
  message: string;
  link?: string;
  read: boolean;
  createdAt: string;
}

export interface AttendanceRecord {
  _id: string;
  userId: string;
  date: string;
  checkIn: string;
  checkOut?: string | null;
  isLate: boolean;
  workedMinutes?: number | null;
  missedCheckout?: boolean;
  correctionReason?: string;
}

export interface Holiday {
  _id: string;
  date: string;
  name: string;
}

export interface MonthSummary {
  workingDays: number;
  present: number;
  late: number;
  onLeave: number;
  absent: number;
  avgWorkedHours: number | null;
}

export type LeaveType = "casual" | "sick" | "earned" | "unpaid";
export type LeaveStatus = "pending" | "approved" | "rejected" | "cancelled";

export interface LeaveRequest {
  _id: string;
  userId: UserRef;
  type: LeaveType;
  startDate: string;
  endDate: string;
  days: number;
  reason: string;
  status: LeaveStatus;
  reviewedBy?: { _id: string; name: string; role: Role } | null;
  reviewedAt?: string | null;
  reviewNote?: string;
  escalatedAt?: string | null;
  createdAt: string;
}

export interface LeaveBalance {
  type: LeaveType;
  /** Total entitlement: base + carried forward + adjustments. */
  allowance: number | null;
  base: number | null;
  carriedForward: number;
  adjusted: number;
  used: number;
  pending: number;
  remaining: number | null;
}

export interface CompanySettings {
  companyName: string;
  timezone: string;
  workStart: string;
  weekendDays: number[];
  leaveAllowance: { casual: number; sick: number; earned: number };
  earnedCarryForwardMax: number;
  prorateNewJoiners: boolean;
}
