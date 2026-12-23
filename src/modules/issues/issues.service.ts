import type { IssueStatus } from "@prisma/client";
import { NotFoundError } from "../../utils/app-error.js";
import {
  findIssueByIdForUser,
  listAccessibleIssues,
  updateIssueStatusById,
  type ListIssuesFilter,
} from "./issues.repository.js";

export async function getIssues(filter: ListIssuesFilter) {
  return listAccessibleIssues(filter);
}

export async function getIssueDetail(issueId: string, userId: string) {
  const issue = await findIssueByIdForUser(issueId, userId);
  if (!issue) {
    throw new NotFoundError("Issue not found");
  }
  return issue;
}

export async function changeIssueStatus(
  issueId: string,
  userId: string,
  status: IssueStatus,
) {
  const issue = await findIssueByIdForUser(issueId, userId);
  if (!issue) {
    throw new NotFoundError("Issue not found");
  }
  return updateIssueStatusById(issueId, status);
}
