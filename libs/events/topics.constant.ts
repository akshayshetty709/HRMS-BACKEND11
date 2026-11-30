export const HRMS_TOPICS = {
  EMPLOYEE: 'hrms.employee.events',
  ATTENDANCE: 'hrms.attendance.events',
  SHIFT: 'hrms.shift.events',
  LEAVE: 'hrms.leave.events',
  PAYROLL: 'hrms.payroll.events',
  HELPDESK: 'hrms.helpdesk.events',
  ASSET: 'hrms.asset.events',
  RECRUITMENT: 'hrms.recruitment.events',
  TASK: 'hrms.task.events',
  EXIT: 'hrms.exit.events',
  DOCUMENT: 'hrms.document.events',
  REIMBURSEMENT: 'hrms.reimbursement.events',
  PERFORMANCE: 'hrms.performance.events',
  NOTIFICATION_RETRY: 'hrms.notification.retry',
  NOTIFICATION_DLQ: 'hrms.notification.dlq',
} as const;

export type HrmsTopic = (typeof HRMS_TOPICS)[keyof typeof HRMS_TOPICS];
