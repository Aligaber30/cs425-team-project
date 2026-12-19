import { ForbiddenException, Injectable } from '@nestjs/common';
import { ChildrenClient, type ChildRef } from '../clients/children.client.js';
import { UsersClient } from '../clients/users.client.js';
import type { AuthUser } from '../common/auth/jwt-auth.guard.js';

export const NOT_YOUR_CLASS = 'This child is not in your class';
export const NO_CLASS_YET = 'You have no class yet. Please ask the admin to give you one.';

// Who may see or write a child's reports:
//   parent  - read their own child only. children-service checks this itself (403 for another family's child).
//   teacher - read and write the children of their own class. The class comes from users-service.
//   admin   - read every report and delete one; writing is the class teacher's job.
@Injectable()
export class ReportAccess {
  constructor(
    private readonly children: ChildrenClient,
    private readonly users: UsersClient,
  ) {}

  /** The child, if this user may open their reports; an HTTP error otherwise. */
  async openChild(user: AuthUser, childId: string, authorization?: string): Promise<ChildRef> {
    const child = await this.children.getChild(childId, authorization);
    if (user.role === 'teacher') {
      const classroom = await this.teacherClassroom(user, authorization);
      if (child.classroom !== classroom) throw new ForbiddenException(NOT_YOUR_CLASS);
    }
    // Defence in depth: children-service already refused another family's child, but check again.
    if (user.role === 'parent' && child.parentId !== user.sub) {
      throw new ForbiddenException('You can only see your own children');
    }
    return child;
  }

  /** The teacher's own class. A teacher without a class may not open any report. */
  async teacherClassroom(user: AuthUser, authorization?: string): Promise<string> {
    const classroom = await this.users.classroomOf(user.sub, authorization);
    if (!classroom) throw new ForbiddenException(NO_CLASS_YET);
    return classroom;
  }
}
