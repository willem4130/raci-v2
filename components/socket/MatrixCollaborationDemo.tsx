/**
 * RACI Matrix Real-time Collaboration Demo Component
 * 
 * Demonstrates Socket.io real-time collaboration features including:
 * - Live matrix updates
 * - User presence tracking
 * - Cursor visibility
 * - Conflict resolution
 * - Connection management
 */

'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useMatrixCollaboration } from '@/lib/socket/client';
import { useSocketContext } from './SocketProvider';
import { MatrixUpdate, UserPresence, CursorPosition } from '@/types/socket';

interface MatrixCollaborationDemoProps {
  matrixId: string;
  currentUserId: string;
  currentUserName: string;
}

/**
 * RACI Role Selection Component
 */
function RoleSelector({ 
  currentRole, 
  onRoleChange, 
  disabled = false 
}: {
  currentRole: 'R' | 'A' | 'C' | 'I' | null;
  onRoleChange: (role: 'R' | 'A' | 'C' | 'I' | null) => void;
  disabled?: boolean;
}) {
  const roles = [
    { value: null, label: 'None', color: 'bg-gray-100' },
    { value: 'R', label: 'Responsible', color: 'bg-green-100 text-green-800' },
    { value: 'A', label: 'Accountable', color: 'bg-scex-cyan-light text-scex-cyan-dark' },
    { value: 'C', label: 'Consulted', color: 'bg-yellow-100 text-yellow-800' },
    { value: 'I', label: 'Informed', color: 'bg-purple-100 text-purple-800' },
  ] as const;

  return (
    <select
      value={currentRole || ''}
      onChange={(e) => onRoleChange(e.target.value as any || null)}
      disabled={disabled}
      className="px-2 py-1 border border-gray-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50"
    >
      {roles.map((role) => (
        <option key={role.value || 'none'} value={role.value || ''}>
          {role.label}
        </option>
      ))}
    </select>
  );
}

/**
 * User Presence Indicator
 */
function UserPresenceList({ users }: { users: UserPresence[] }) {
  return (
    <div className="flex flex-wrap gap-2 mb-4">
      <span className="text-sm font-medium text-gray-600">Connected Users:</span>
      {users.length === 0 ? (
        <span className="text-sm text-gray-400">No other users connected</span>
      ) : (
        users.map((user) => (
          <div
            key={user.userId}
            className={`flex items-center space-x-1 px-2 py-1 rounded-full text-xs ${
              user.status === 'online'
                ? 'bg-green-100 text-green-800'
                : user.status === 'away'
                ? 'bg-yellow-100 text-yellow-800'
                : 'bg-gray-100 text-gray-800'
            }`}
          >
            <div
              className={`w-2 h-2 rounded-full ${
                user.status === 'online'
                  ? 'bg-green-500'
                  : user.status === 'away'
                  ? 'bg-yellow-500'
                  : 'bg-gray-400'
              }`}
            />
            <span>{user.userName}</span>
          </div>
        ))
      )}
    </div>
  );
}

/**
 * Connection Status Bar
 */
function CollaborationStatus({ 
  connected, 
  loading, 
  error, 
  lastUpdate 
}: {
  connected: boolean;
  loading: boolean;
  error: string | null;
  lastUpdate: string | null;
}) {
  return (
    <div className="mb-4 p-3 rounded-lg border">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <div
            className={`w-3 h-3 rounded-full ${
              loading
                ? 'bg-yellow-500 animate-pulse'
                : connected
                ? 'bg-green-500'
                : 'bg-red-500'
            }`}
          />
          <span className="text-sm font-medium">
            {loading ? 'Connecting...' : connected ? 'Connected' : 'Disconnected'}
          </span>
        </div>
        {lastUpdate && (
          <span className="text-xs text-gray-500">
            Last update: {new Date(lastUpdate).toLocaleTimeString()}
          </span>
        )}
      </div>
      {error && (
        <div className="mt-2 text-sm text-red-600 bg-red-50 p-2 rounded">
          {error}
        </div>
      )}
    </div>
  );
}

/**
 * Main Matrix Collaboration Demo Component
 */
export function MatrixCollaborationDemo({ 
  matrixId, 
  currentUserId, 
  currentUserName 
}: MatrixCollaborationDemoProps) {
  const { isConnected } = useSocketContext();
  const {
    matrix,
    users,
    cursors,
    connected,
    loading,
    error,
    lastUpdate,
    updateMatrix,
    updateCursor,
    hideCursor,
    updatePresence,
  } = useMatrixCollaboration(matrixId);

  const [isUpdating, setIsUpdating] = useState(false);
  const matrixRef = useRef<HTMLDivElement>(null);

  // Handle mouse movement for cursor tracking
  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (!connected || !matrixRef.current) return;

    const rect = matrixRef.current.getBoundingClientRect();
    const cursor: CursorPosition = {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };

    updateCursor(cursor);
  }, [connected, updateCursor]);

  // Handle mouse leave to hide cursor
  const handleMouseLeave = useCallback(() => {
    if (connected) {
      hideCursor();
    }
  }, [connected, hideCursor]);

  // Handle role assignment change
  const handleRoleChange = useCallback(async (
    assignmentId: string,
    newRole: 'R' | 'A' | 'C' | 'I' | null
  ) => {
    if (!connected || isUpdating) return;

    setIsUpdating(true);

    const update: MatrixUpdate = {
      matrixId,
      assignmentId,
      role: newRole,
      userId: currentUserId,
      userName: currentUserName,
      timestamp: new Date().toISOString(),
    };

    try {
      const success = await updateMatrix(update);
      if (success) {
        console.log('✅ Matrix update successful');
      } else {
        console.log('❌ Matrix update failed');
      }
    } catch (err) {
      console.error('Matrix update error:', err);
    } finally {
      setIsUpdating(false);
    }
  }, [connected, isUpdating, matrixId, currentUserId, currentUserName, updateMatrix]);

  // Update presence when component mounts
  useEffect(() => {
    if (connected) {
      updatePresence({
        status: 'online',
      });
    }
  }, [connected, updatePresence]);

  // Render cursors overlay
  const renderCursors = () => {
    return Array.from(cursors.entries()).map(([userId, cursor]) => {
      const user = users.find(u => u.userId === userId);
      if (!user || userId === currentUserId) return null;

      return (
        <div
          key={userId}
          className="absolute pointer-events-none z-10"
          style={{
            left: cursor.x,
            top: cursor.y,
            transform: 'translate(-2px, -2px)',
          }}
        >
          <div className="flex items-center space-x-1">
            <div className="w-4 h-4 bg-scex-cyan rounded-full border-2 border-white shadow-lg" />
            <div className="bg-scex-cyan text-white text-xs px-2 py-1 rounded shadow-lg whitespace-nowrap">
              {user.userName}
            </div>
          </div>
        </div>
      );
    });
  };

  if (!isConnected) {
    return (
      <div className="p-6 bg-yellow-50 border border-yellow-200 rounded-lg">
        <h3 className="text-lg font-semibold text-yellow-800 mb-2">
          Socket.io Connection Required
        </h3>
        <p className="text-yellow-700">
          Please connect to the Socket.io server to enable real-time collaboration features.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-lg shadow-sm border p-6">
        <h2 className="text-xl font-bold mb-4">
          Real-time RACI Matrix Collaboration
        </h2>
        
        <CollaborationStatus 
          connected={connected}
          loading={loading}
          error={error}
          lastUpdate={lastUpdate}
        />

        <UserPresenceList users={users} />

        <div 
          ref={matrixRef}
          className="relative border border-gray-300 rounded-lg p-4 bg-gray-50"
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
        >
          {/* Cursors overlay */}
          {renderCursors()}

          {matrix ? (
            <div className="space-y-4">
              <h3 className="text-lg font-semibold">{matrix.title}</h3>
              {matrix.description && (
                <p className="text-gray-600">{matrix.description}</p>
              )}

              <div className="overflow-x-auto">
                <table className="w-full border-collapse">
                  <thead>
                    <tr className="bg-gray-100">
                      <th className="border border-gray-300 px-4 py-2 text-left">Activity</th>
                      <th className="border border-gray-300 px-4 py-2 text-left">Role</th>
                      <th className="border border-gray-300 px-4 py-2 text-left">Assignment</th>
                    </tr>
                  </thead>
                  <tbody>
                    {matrix.assignments.map((assignment) => (
                      <tr key={assignment.id} className="hover:bg-gray-50">
                        <td className="border border-gray-300 px-4 py-2">
                          {assignment.activityName}
                        </td>
                        <td className="border border-gray-300 px-4 py-2">
                          {assignment.roleName}
                        </td>
                        <td className="border border-gray-300 px-4 py-2">
                          <RoleSelector
                            currentRole={assignment.role}
                            onRoleChange={(newRole) => handleRoleChange(assignment.id, newRole)}
                            disabled={isUpdating || !connected}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {isUpdating && (
                <div className="text-sm text-scex-cyan flex items-center space-x-2">
                  <div className="w-4 h-4 border-2 border-scex-cyan border-t-transparent rounded-full animate-spin" />
                  <span>Updating matrix...</span>
                </div>
              )}
            </div>
          ) : (
            <div className="text-center py-8 text-gray-500">
              {loading ? 'Loading matrix data...' : 'No matrix data available'}
            </div>
          )}
        </div>

        <div className="mt-4 text-sm text-gray-500">
          <p>
            <strong>Real-time Features:</strong>
          </p>
          <ul className="list-disc list-inside space-y-1">
            <li>Live updates when other users modify assignments</li>
            <li>User presence tracking shows who&apos;s online</li>
            <li>Mouse cursors visible for collaborative awareness</li>
            <li>Conflict detection and resolution</li>
            <li>Automatic reconnection on connection loss</li>
          </ul>
        </div>
      </div>
    </div>
  );
}

export default MatrixCollaborationDemo;