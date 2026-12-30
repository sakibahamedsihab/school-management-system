export type RoleCode = "ADMIN" | "TEACHER";

export interface AuthUser {
  id: string;
  email: string;
  username: string | null;
  roles: RoleCode[];
  teacher: {
    id: string;
    fullName: string;
    employeeCode: string | null;
    designation: string | null;
  } | null;
}

export interface ApiSuccess<T> {
  success: true;
  data: T;
}

export interface PaginationMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface AcademicYear {
  id: string;
  year: number;
  name: string;
  startDate: string;
  endDate: string;
  isActive: boolean;
  isClosed: boolean;
}

export interface SchoolClass {
  id: string;
  name: string;
  code: string;
  displayOrder: number;
  isActive: boolean;
  _count?: { subjects: number };
}

export interface Subject {
  id: string;
  schoolClassId: string;
  name: string;
  code: string | null;
  displayOrder: number;
  isActive: boolean;
  schoolClass: { id: string; name: string; code: string; displayOrder: number };
}

export interface TeacherClassAssignment {
  id: string;
  schoolClass: { id: string; name: string };
  academicYear: { id: string; year: number; name: string };
}

export interface TeacherSubjectAssignment {
  id: string;
  isActive: boolean;
  teacher: { id: string; fullName: string; employeeCode?: string | null };
  schoolClass: { id: string; name: string };
  subject: { id: string; name: string; code?: string | null };
  academicYear: { id: string; year: number; name: string };
}

export interface TeacherItem {
  id: string;
  fullName: string;
  employeeCode: string | null;
  phone: string | null;
  designation: string | null;
  isActive: boolean;
  user: { id: string; email: string; status: string };
  classTeacherAssignments?: TeacherClassAssignment[];
  subjectTeacherAssignments?: TeacherSubjectAssignment[];
}

export interface StudentItem {
  id: string;
  studentCode: string;
  fullName: string;
  dateOfBirth: string | null;
  gender: string | null;
  guardianName: string | null;
  guardianPhone: string | null;
  address: string | null;
  admissionDate: string | null;
  isActive: boolean;
  enrollments: {
    id: string;
    rollNumber: number | null;
    status: string;
    schoolClass: { id: string; name: string; code: string };
    academicYear: { id: string; year: number; name: string };
  }[];
}
