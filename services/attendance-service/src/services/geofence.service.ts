import { Injectable, BadRequestException } from "@nestjs/common";
import { DataSource } from "typeorm";
import { AttendanceLocation, LocationStatus } from "src/entities/attendance.location.entity";
import { EmployeeLocationAssignment } from "src/entities/employee.location.assignment.entity";
import { AttendancePolicy } from "src/entities/attendance.policy.entity";

export interface GeofenceValidationResult {
    valid: boolean;
    distanceMeters: number;
    locationId?: string;
    locationName?: string;
    radiusMeters?: number;
    gpsAccuracy?: number;
    isRemote?: boolean;
    reason?: string;
    code?: string;
}

@Injectable()
export class GeofenceService {
    /**
     * Calculate geodesic distance between two points using the Haversine formula
     * @returns Distance in meters
     */
    calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
        const R = 6371000; // Earth's radius in meters
        const dLat = this.toRadians(lat2 - lat1);
        const dLon = this.toRadians(lon2 - lon1);

        const a =
            Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(this.toRadians(lat1)) *
            Math.cos(this.toRadians(lat2)) *
            Math.sin(dLon / 2) *
            Math.sin(dLon / 2);

        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        return Math.round(R * c * 10) / 10; // Round to 1 decimal place
    }

    private toRadians(degrees: number): number {
        return (degrees * Math.PI) / 180;
    }

    /**
     * Check if distance is within allowed radius
     */
    isWithinRadius(distanceMeters: number, radiusMeters: number): boolean {
        return distanceMeters <= radiusMeters;
    }

    /**
     * Validate GPS accuracy threshold
     */
    validateAccuracy(accuracyMeters: number, maxAllowedAccuracy: number): boolean {
        if (accuracyMeters <= 0) return false;
        return accuracyMeters <= maxAllowedAccuracy;
    }

    /**
     * Resolve employee's authorized attendance locations
     */
    async resolveEmployeeLocations(
        connection: DataSource,
        employeeId: string,
        tenantId?: string
    ): Promise<AttendanceLocation[]> {
        const assignmentRepo = connection.getRepository(EmployeeLocationAssignment);
        const locationRepo = connection.getRepository(AttendanceLocation);

        const today = new Date().toISOString().split('T')[0];

        // 1. Check direct employee assignments
        const assignments = await assignmentRepo.find({
            where: {
                employee_id: employeeId,
                status: 'active',
            },
            relations: ['location'],
        });

        const activeAssignedLocations = assignments
            .filter((a) => {
                if (a.effective_to && a.effective_to < today) return false;
                if (a.effective_from && a.effective_from > today) return false;
                return a.location && a.location.is_active && !a.location.is_deleted && a.location.status === LocationStatus.ACTIVE;
            })
            .map((a) => a.location as AttendanceLocation);

        if (activeAssignedLocations.length > 0) {
            return activeAssignedLocations;
        }

        // 2. Fallback: all active tenant locations
        const allLocations = await locationRepo.find({
            where: {
                is_active: true,
                is_deleted: false,
                status: LocationStatus.ACTIVE,
            },
            order: { name: 'ASC' },
        });

        return allLocations;
    }

    /**
     * Comprehensive backend Geofence & GPS Accuracy Validation
     */
    async validateGeofence(
        connection: DataSource,
        employeeId: string,
        tenantId: string | undefined,
        coords: { latitude?: number; longitude?: number; accuracy?: number },
        policy: AttendancePolicy
    ): Promise<GeofenceValidationResult> {
        // If geofence is disabled globally by policy
        if (!policy.geofence_enabled) {
            return {
                valid: true,
                distanceMeters: 0,
                isRemote: true,
            };
        }

        // If remote clock in is allowed and no coords provided
        if (policy.remote_clock_in_allowed && (coords.latitude === undefined || coords.longitude === undefined)) {
            return {
                valid: true,
                distanceMeters: 0,
                isRemote: true,
                reason: 'Remote clock-in approved under tenant policy',
            };
        }

        if (coords.latitude === undefined || coords.longitude === undefined) {
            return {
                valid: false,
                distanceMeters: -1,
                code: 'LOCATION_PERMISSION_REQUIRED',
                reason: 'Location coordinates required for geofenced attendance verification',
            };
        }

        const accuracy = Number(coords.accuracy || 50);
        const maxAccuracyLimit = policy.gps_accuracy_limit || 100;

        if (!this.validateAccuracy(accuracy, maxAccuracyLimit)) {
            return {
                valid: false,
                distanceMeters: -1,
                gpsAccuracy: accuracy,
                code: 'GPS_ACCURACY_TOO_LOW',
                reason: `GPS accuracy is too low (${Math.round(accuracy)}m). Maximum allowed is ${maxAccuracyLimit}m.`,
            };
        }

        const locations = await this.resolveEmployeeLocations(connection, employeeId, tenantId);

        if (locations.length === 0) {
            // No geofence defined for tenant - allow with warning
            return {
                valid: true,
                distanceMeters: 0,
                isRemote: true,
                reason: 'No geofence locations configured for tenant',
            };
        }

        // Check distance to all authorized locations, picking the closest
        let closestLocation: AttendanceLocation | null = null;
        let minDistance = Infinity;

        for (const loc of locations) {
            const dist = this.calculateDistance(coords.latitude, coords.longitude, loc.latitude, loc.longitude);
            if (dist < minDistance) {
                minDistance = dist;
                closestLocation = loc;
            }
        }

        if (!closestLocation) {
            return {
                valid: false,
                distanceMeters: -1,
                code: 'LOCATION_NOT_FOUND',
                reason: 'Could not resolve matching office location',
            };
        }

        const isInside = this.isWithinRadius(minDistance, closestLocation.radius_meters);

        if (!isInside) {
            return {
                valid: false,
                distanceMeters: minDistance,
                locationId: closestLocation.id,
                locationName: closestLocation.name,
                radiusMeters: closestLocation.radius_meters,
                gpsAccuracy: accuracy,
                code: 'OUTSIDE_GEOFENCE',
                reason: `You are ${Math.round(minDistance)}m away from ${closestLocation.name} (permitted radius: ${closestLocation.radius_meters}m).`,
            };
        }

        return {
            valid: true,
            distanceMeters: minDistance,
            locationId: closestLocation.id,
            locationName: closestLocation.name,
            radiusMeters: closestLocation.radius_meters,
            gpsAccuracy: accuracy,
            isRemote: false,
        };
    }
}
