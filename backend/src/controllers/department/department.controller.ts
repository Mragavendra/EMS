import { Request, Response } from "express";
import { objectId, parse } from "../../shared/validation";
import { createDepartmentSchema, listDepartmentsQuerySchema, updateDepartmentSchema } from "../../validations/department/department.validation";
import * as departmentsService from "../../services/department/department.service";

export async function list(req: Request, res: Response) {
  const { includeInactive } = parse(listDepartmentsQuerySchema, req.query);
  res.json(await departmentsService.listDepartments(req.user!, includeInactive === "true"));
}

export async function create(req: Request, res: Response) {
  res.status(201).json(await departmentsService.createDepartment(req.user!, parse(createDepartmentSchema, req.body)));
}

export async function update(req: Request, res: Response) {
  res.json(await departmentsService.updateDepartment(req.user!, parse(objectId, req.params.id), parse(updateDepartmentSchema, req.body)));
}

export async function remove(req: Request, res: Response) {
  await departmentsService.deleteDepartment(req.user!, parse(objectId, req.params.id));
  res.status(204).end();
}
