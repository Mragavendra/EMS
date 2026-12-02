import Department from "../../modules/department/department.module";
import User from "../../modules/user/user.module";
import { badRequest, conflict, notFound } from "../../shared/errors";
import { recordAudit, diff } from "../audit/audit.service";
import type { Actor } from "../../middleware/auth.middleware";
import type { CreateDepartmentInput, UpdateDepartmentInput } from "../../validations/department/department.validation";

const CASE_INSENSITIVE = { locale: "en", strength: 2 } as const;

async function nameTaken(name: string, exceptId?: string) {
  return Boolean(await Department.exists({ name, ...(exceptId ? { _id: { $ne: exceptId } } : {}) }).collation(CASE_INSENSITIVE));
}

/** Departments with their active member counts. Inactive ones are included only for admins who ask. */
export async function listDepartments(actor: Actor, includeInactive: boolean) {
  const filter = includeInactive && actor.role === "admin" ? {} : { isActive: true };
  const departments = await Department.find(filter).sort({ name: 1 }).lean();
  const counts = await User.aggregate<{ _id: unknown; count: number }>([
    { $match: { isActive: true, departmentId: { $ne: null } } },
    { $group: { _id: "$departmentId", count: { $sum: 1 } } },
  ]);
  const countById = new Map(counts.map((row) => [String(row._id), row.count]));
  return departments.map((department) => ({ ...department, memberCount: countById.get(String(department._id)) ?? 0 }));
}

/** Resolves an optional department id to an active department, for assigning people. */
export async function requireActiveDepartment(id: string | null | undefined) {
  if (!id) return null;
  const department = await Department.findOne({ _id: id, isActive: true });
  if (!department) throw badRequest("Department not found or inactive");
  return department._id;
}

export async function createDepartment(actor: Actor, input: CreateDepartmentInput) {
  if (await nameTaken(input.name)) throw conflict("A department with this name already exists");
  const department = await Department.create(input);
  await recordAudit({ actor: actor.id, action: "department.created", entityType: "department", entityId: department._id, summary: `Created department ${department.name}` });
  return department;
}

export async function updateDepartment(actor: Actor, id: string, input: UpdateDepartmentInput) {
  const department = await Department.findById(id);
  if (!department) throw notFound("Department");
  if (input.name && (await nameTaken(input.name, id))) throw conflict("A department with this name already exists");
  const before = department.toObject();
  department.set(input);
  await department.save();
  await recordAudit({
    actor: actor.id, action: "department.updated", entityType: "department", entityId: department._id,
    summary: `Updated department ${department.name}`, details: diff(before, department.toObject(), ["name", "description", "isActive"]),
  });
  return department;
}

/** Deletes an empty department. Departments with members should be deactivated instead. */
export async function deleteDepartment(actor: Actor, id: string) {
  if (await User.exists({ departmentId: id })) {
    throw conflict("This department still has members. Move them or deactivate the department instead.");
  }
  const department = await Department.findByIdAndDelete(id);
  if (!department) throw notFound("Department");
  await recordAudit({ actor: actor.id, action: "department.deleted", entityType: "department", entityId: department._id, summary: `Deleted department ${department.name}` });
}
