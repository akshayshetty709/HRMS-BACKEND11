import { 
    OnGatewayConnection, OnGatewayDisconnect, 
    SubscribeMessage, WebSocketGateway, WebSocketServer 
} from "@nestjs/websockets";
import { Server, Socket } from "socket.io";

@WebSocketGateway({
    cors: {
        origin: '*',
        methods: ['GET', 'POST'],
        credentials: true
    }
})
export class NotificationGateway implements OnGatewayConnection, OnGatewayDisconnect {
    @WebSocketServer()
    server: Server;

    private userSockets = new Map<string, Set<string>>(); // userId -> Set<socketId>

    handleConnection(client: Socket) {
        try {
            const query = client.handshake?.query || {};
            const auth = client.handshake?.auth || {};
            const userId = (query.userId || auth.userId || query.user_id || auth.user_id) as string;
            const tenantId = (query.tenantId || auth.tenantId || query.tenant_id || auth.tenant_id) as string;

            if (userId) {
                const userRoom = `user:${userId}`;
                client.join(userRoom);
                
                if (!this.userSockets.has(userId)) {
                    this.userSockets.set(userId, new Set());
                }
                this.userSockets.get(userId)!.add(client.id);

                console.log(`[Socket] User ${userId} joined room ${userRoom} (socket: ${client.id})`);
            }

            if (tenantId) {
                const tenantRoom = `tenant:${tenantId}`;
                client.join(tenantRoom);
                console.log(`[Socket] Client joined tenant room ${tenantRoom}`);
            }
        } catch (err: any) {
            console.error('[Socket] Connection error:', err.message);
        }
    }

    handleDisconnect(client: Socket) {
        try {
            for (const [userId, socketSet] of this.userSockets.entries()) {
                if (socketSet.has(client.id)) {
                    socketSet.delete(client.id);
                    if (socketSet.size === 0) {
                        this.userSockets.delete(userId);
                    }
                    console.log(`[Socket] Socket ${client.id} disconnected for user ${userId}`);
                    break;
                }
            }
        } catch (err: any) {
            console.error('[Socket] Disconnect error:', err.message);
        }
    }

    @SubscribeMessage('subscribe')
    handleSubscribe(client: Socket, payload: { userId?: string; tenantId?: string }) {
        if (payload?.userId) {
            const userRoom = `user:${payload.userId}`;
            client.join(userRoom);
            if (!this.userSockets.has(payload.userId)) {
                this.userSockets.set(payload.userId, new Set());
            }
            this.userSockets.get(payload.userId)!.add(client.id);
            console.log(`[Socket] Explicit subscribe for user ${payload.userId}`);
        }
        if (payload?.tenantId) {
            client.join(`tenant:${payload.tenantId}`);
        }
        return { success: true };
    }

    sendNotificationToUser(userId: string, notification: any, unreadCount?: number) {
        if (!this.server || !userId) return;
        const userRoom = `user:${userId}`;
        this.server.to(userRoom).emit('notification:new', notification);
        this.server.to(userRoom).emit('notification', notification); // Backward compatibility
        if (unreadCount !== undefined) {
            this.server.to(userRoom).emit('notification:unread-count', { count: unreadCount });
        }
    }

    sendNotificationRead(userId: string, id: string, unreadCount?: number) {
        if (!this.server || !userId) return;
        const userRoom = `user:${userId}`;
        this.server.to(userRoom).emit('notification:read', { id, is_read: true, isRead: true });
        if (unreadCount !== undefined) {
            this.server.to(userRoom).emit('notification:unread-count', { count: unreadCount });
        }
    }

    sendNotificationReadAll(userId: string) {
        if (!this.server || !userId) return;
        const userRoom = `user:${userId}`;
        this.server.to(userRoom).emit('notification:read-all', { is_read: true });
        this.server.to(userRoom).emit('notification:unread-count', { count: 0 });
    }

    sendNotificationDeleted(userId: string, id: string, unreadCount?: number) {
        if (!this.server || !userId) return;
        const userRoom = `user:${userId}`;
        this.server.to(userRoom).emit('notification:deleted', { id });
        if (unreadCount !== undefined) {
            this.server.to(userRoom).emit('notification:unread-count', { count: unreadCount });
        }
    }

    sendUnreadCount(userId: string, count: number) {
        if (!this.server || !userId) return;
        this.server.to(`user:${userId}`).emit('notification:unread-count', { count });
    }

    sendToTenant(tenantId: string, event: string, payload: any) {
        if (!this.server || !tenantId) return;
        this.server.to(`tenant:${tenantId}`).emit(event, payload);
    }

    sendNotification(data: any) {
        if (!this.server) return;
        // Generic fallback
        this.server.emit('notification', data);
    }
}
