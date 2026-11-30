import { Injectable, BadRequestException, HttpException, HttpStatus } from "@nestjs/common";
import { AttendanceSessionState } from "src/entities/attendance.entity";

export enum AttendanceAction {
    CLOCK_IN = 'CLOCK_IN',
    BREAK_IN = 'BREAK_IN',
    BREAK_OUT = 'BREAK_OUT',
    CLOCK_OUT = 'CLOCK_OUT'
}

@Injectable()
export class AttendanceStateMachineService {
    /**
     * Map of valid state transitions
     */
    private readonly validTransitions: Record<AttendanceAction, AttendanceSessionState[]> = {
        [AttendanceAction.CLOCK_IN]: [AttendanceSessionState.NOT_STARTED],
        [AttendanceAction.BREAK_IN]: [AttendanceSessionState.CLOCKED_IN],
        [AttendanceAction.BREAK_OUT]: [AttendanceSessionState.ON_BREAK],
        [AttendanceAction.CLOCK_OUT]: [AttendanceSessionState.CLOCKED_IN],
    };

    /**
     * Determine next state from action
     */
    getNextState(action: AttendanceAction): AttendanceSessionState {
        switch (action) {
            case AttendanceAction.CLOCK_IN:
                return AttendanceSessionState.CLOCKED_IN;
            case AttendanceAction.BREAK_IN:
                return AttendanceSessionState.ON_BREAK;
            case AttendanceAction.BREAK_OUT:
                return AttendanceSessionState.CLOCKED_IN;
            case AttendanceAction.CLOCK_OUT:
                return AttendanceSessionState.CLOCKED_OUT;
            default:
                throw new BadRequestException(`Unknown attendance action: ${action}`);
        }
    }

    /**
     * Validate whether an action is permissible given current session state
     */
    validateTransition(currentState: AttendanceSessionState, action: AttendanceAction): void {
        if (action === AttendanceAction.CLOCK_OUT && currentState === AttendanceSessionState.ON_BREAK) {
            throw new HttpException(
                {
                    success: false,
                    code: 'MUST_END_BREAK_FIRST',
                    message: 'You must end your active break before clocking out for the day.',
                    currentState,
                },
                HttpStatus.BAD_REQUEST
            );
        }

        if (action === AttendanceAction.CLOCK_IN && currentState === AttendanceSessionState.CLOCKED_IN) {
            throw new HttpException(
                {
                    success: false,
                    code: 'ALREADY_CLOCKED_IN',
                    message: 'You are already clocked in for today.',
                    currentState,
                },
                HttpStatus.CONFLICT
            );
        }

        if (action === AttendanceAction.CLOCK_IN && currentState === AttendanceSessionState.CLOCKED_OUT) {
            throw new HttpException(
                {
                    success: false,
                    code: 'SESSION_ALREADY_COMPLETED',
                    message: 'You have already completed attendance for today.',
                    currentState,
                },
                HttpStatus.BAD_REQUEST
            );
        }

        if (action === AttendanceAction.BREAK_IN && currentState === AttendanceSessionState.ON_BREAK) {
            throw new HttpException(
                {
                    success: false,
                    code: 'BREAK_ALREADY_STARTED',
                    message: 'You are already on an active break.',
                    currentState,
                },
                HttpStatus.BAD_REQUEST
            );
        }

        if (action === AttendanceAction.BREAK_OUT && currentState !== AttendanceSessionState.ON_BREAK) {
            throw new HttpException(
                {
                    success: false,
                    code: 'BREAK_NOT_STARTED',
                    message: 'No active break in progress to resume from.',
                    currentState,
                },
                HttpStatus.BAD_REQUEST
            );
        }

        if ((action === AttendanceAction.BREAK_IN || action === AttendanceAction.CLOCK_OUT) && currentState === AttendanceSessionState.NOT_STARTED) {
            throw new HttpException(
                {
                    success: false,
                    code: 'NOT_CLOCKED_IN',
                    message: 'You must clock in first before performing this action.',
                    currentState,
                },
                HttpStatus.BAD_REQUEST
            );
        }

        const allowedInitialStates = this.validTransitions[action] || [];
        if (!allowedInitialStates.includes(currentState)) {
            throw new HttpException(
                {
                    success: false,
                    code: 'INVALID_ATTENDANCE_STATE',
                    message: `Cannot transition from state "${currentState}" via action "${action}".`,
                    currentState,
                    action,
                },
                HttpStatus.BAD_REQUEST
            );
        }
    }
}
