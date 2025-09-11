'use client'

import React, { useState, useMemo } from 'react'
import { trpc } from '@/lib/trpc/client'

// Simple markdown renderer (basic subset)
const MarkdownRenderer = ({ content }: { content: string }) => {
  const renderedContent = useMemo(() => {
    let html = content
    
    // Bold **text**
    html = html.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    
    // Italic *text*
    html = html.replace(/\*(.*?)\*/g, '<em>$1</em>')
    
    // Code `text`
    html = html.replace(/`(.*?)`/g, '<code class="bg-gray-100 px-1 py-0.5 rounded text-sm font-mono">$1</code>')
    
    // Headers
    html = html.replace(/^### (.*$)/gim, '<h3 class="text-lg font-semibold mt-4 mb-2">$1</h3>')
    html = html.replace(/^## (.*$)/gim, '<h2 class="text-xl font-semibold mt-4 mb-2">$1</h2>')
    html = html.replace(/^# (.*$)/gim, '<h1 class="text-2xl font-bold mt-4 mb-2">$1</h1>')
    
    // Line breaks
    html = html.replace(/\n/g, '<br>')
    
    // Links [text](url)
    html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" class="text-scex-cyan hover:text-scex-cyan-hover underline" target="_blank" rel="noopener noreferrer">$1</a>')
    
    // Lists
    html = html.replace(/^- (.*$)/gim, '<li class="ml-4">• $1</li>')
    
    return html
  }, [content])

  return (
    <div 
      className="prose prose-sm max-w-none"
      dangerouslySetInnerHTML={{ __html: renderedContent }}
    />
  )
}

interface Comment {
  id: string
  content: string
  createdAt: Date
  updatedAt: Date
  userId: string
  userName: string
  userAvatar?: string
  isResolved: boolean
  taskId?: string
  stakeholderId?: string
  assignmentId?: string
}

interface CommentSystemProps {
  entityType: 'task' | 'stakeholder' | 'assignment' | 'project'
  entityId: string
  taskId?: string
  stakeholderId?: string
}

export default function CommentSystem({ 
  entityType, 
  entityId, 
  taskId, 
  stakeholderId 
}: CommentSystemProps) {
  const [isExpanded, setIsExpanded] = useState(false)
  const [newComment, setNewComment] = useState('')
  const [showMarkdownPreview, setShowMarkdownPreview] = useState(false)
  const [editingComment, setEditingComment] = useState<string | null>(null)
  const [editContent, setEditContent] = useState('')

  // Mock data for now since the API isn't implemented
  const mockComments: Comment[] = [
    {
      id: '1',
      content: '**Note:** This stakeholder needs to be consulted before the deployment phase.\n\n- Check availability\n- Schedule meeting\n- Confirm requirements',
      createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000), // 2 hours ago
      updatedAt: new Date(Date.now() - 2 * 60 * 60 * 1000),
      userId: 'user1',
      userName: 'John Doe',
      isResolved: false,
      taskId,
      stakeholderId
    },
    {
      id: '2',
      content: 'I think we should also consider the *impact on other teams* here. The timeline might be too tight.',
      createdAt: new Date(Date.now() - 30 * 60 * 1000), // 30 minutes ago
      updatedAt: new Date(Date.now() - 30 * 60 * 1000),
      userId: 'user2',
      userName: 'Jane Smith',
      isResolved: false,
      taskId,
      stakeholderId
    }
  ]

  const comments = mockComments
  const unreadCount = comments.filter(c => !c.isResolved).length

  const handleSubmitComment = () => {
    if (!newComment.trim()) return
    
    // TODO: Implement actual comment creation when API is ready
    console.log('Creating comment:', {
      content: newComment,
      entityType,
      entityId,
      taskId,
      stakeholderId
    })
    
    setNewComment('')
    setShowMarkdownPreview(false)
  }

  const handleEditComment = (commentId: string, content: string) => {
    setEditingComment(commentId)
    setEditContent(content)
  }

  const handleUpdateComment = (commentId: string) => {
    if (!editContent.trim()) return
    
    // TODO: Implement actual comment update when API is ready
    console.log('Updating comment:', commentId, editContent)
    
    setEditingComment(null)
    setEditContent('')
  }

  const handleDeleteComment = (commentId: string) => {
    if (confirm('Are you sure you want to delete this comment?')) {
      // TODO: Implement actual comment deletion when API is ready
      console.log('Deleting comment:', commentId)
    }
  }

  const handleResolveComment = (commentId: string, resolved: boolean) => {
    // TODO: Implement actual comment resolution when API is ready
    console.log('Resolving comment:', commentId, resolved)
  }

  const formatTimeAgo = (date: Date) => {
    const now = new Date()
    const diffInMinutes = Math.floor((now.getTime() - date.getTime()) / (1000 * 60))
    
    if (diffInMinutes < 1) return 'just now'
    if (diffInMinutes < 60) return `${diffInMinutes}m ago`
    
    const diffInHours = Math.floor(diffInMinutes / 60)
    if (diffInHours < 24) return `${diffInHours}h ago`
    
    const diffInDays = Math.floor(diffInHours / 24)
    if (diffInDays < 7) return `${diffInDays}d ago`
    
    return date.toLocaleDateString()
  }

  return (
    <div className="border border-gray-200 rounded-lg bg-white">
      {/* Header */}
      <div 
        className="flex items-center justify-between p-3 cursor-pointer hover:bg-gray-50 transition-colors"
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <div className="flex items-center space-x-2">
          <svg className="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
          </svg>
          <span className="text-sm font-medium text-gray-900">
            Comments {comments.length > 0 && `(${comments.length})`}
          </span>
          {unreadCount > 0 && (
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-scex-cyan text-white">
              {unreadCount}
            </span>
          )}
        </div>
        <svg 
          className={`w-4 h-4 text-gray-400 transform transition-transform ${isExpanded ? 'rotate-180' : ''}`} 
          fill="none" 
          stroke="currentColor" 
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </div>

      {/* Content */}
      {isExpanded && (
        <div className="border-t border-gray-200">
          {/* Comments List */}
          <div className="max-h-96 overflow-y-auto">
            {comments.length === 0 ? (
              <div className="p-4 text-center text-gray-500">
                <svg className="w-8 h-8 mx-auto text-gray-300 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                </svg>
                <p className="text-sm">No comments yet</p>
                <p className="text-xs text-gray-400">Start a discussion about this item</p>
              </div>
            ) : (
              <div className="divide-y divide-gray-100">
                {comments.map((comment) => (
                  <div key={comment.id} className="p-4">
                    <div className="flex items-start space-x-3">
                      {/* Avatar */}
                      <div className="w-8 h-8 bg-scex-cyan rounded-full flex items-center justify-center">
                        <span className="text-xs font-medium text-white">
                          {comment.userName.charAt(0).toUpperCase()}
                        </span>
                      </div>
                      
                      <div className="flex-1 min-w-0">
                        {/* Header */}
                        <div className="flex items-center justify-between mb-1">
                          <div className="flex items-center space-x-2">
                            <span className="text-sm font-medium text-gray-900">
                              {comment.userName}
                            </span>
                            <span className="text-xs text-gray-500">
                              {formatTimeAgo(comment.createdAt)}
                            </span>
                            {comment.isResolved && (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                                Resolved
                              </span>
                            )}
                          </div>
                          
                          {/* Actions */}
                          <div className="flex items-center space-x-1">
                            <button
                              onClick={() => handleResolveComment(comment.id, !comment.isResolved)}
                              className={`p-1 rounded text-xs hover:bg-gray-100 transition-colors ${
                                comment.isResolved ? 'text-green-600' : 'text-gray-400'
                              }`}
                              title={comment.isResolved ? 'Mark as unresolved' : 'Mark as resolved'}
                            >
                              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                              </svg>
                            </button>
                            <button
                              onClick={() => handleEditComment(comment.id, comment.content)}
                              className="p-1 rounded text-xs text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
                              title="Edit comment"
                            >
                              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                              </svg>
                            </button>
                            <button
                              onClick={() => handleDeleteComment(comment.id)}
                              className="p-1 rounded text-xs text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                              title="Delete comment"
                            >
                              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                              </svg>
                            </button>
                          </div>
                        </div>
                        
                        {/* Content */}
                        <div className="mt-1">
                          {editingComment === comment.id ? (
                            <div className="space-y-2">
                              <textarea
                                value={editContent}
                                onChange={(e) => setEditContent(e.target.value)}
                                className="w-full p-2 border border-gray-300 rounded-md focus:ring-scex-cyan focus:border-scex-cyan text-sm"
                                rows={3}
                                placeholder="Update your comment..."
                              />
                              <div className="flex items-center space-x-2">
                                <button
                                  onClick={() => handleUpdateComment(comment.id)}
                                  disabled={!editContent.trim()}
                                  className="px-3 py-1.5 text-xs font-medium text-white bg-scex-cyan rounded-md hover:bg-scex-cyan-hover disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                  Save
                                </button>
                                <button
                                  onClick={() => setEditingComment(null)}
                                  className="px-3 py-1.5 text-xs font-medium text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200"
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          ) : (
                            <MarkdownRenderer content={comment.content} />
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* New Comment Form */}
          <div className="border-t border-gray-100 p-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium text-gray-700">Add Comment</label>
                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => setShowMarkdownPreview(!showMarkdownPreview)}
                    className={`text-xs px-2 py-1 rounded transition-colors ${
                      showMarkdownPreview 
                        ? 'bg-scex-cyan text-white' 
                        : 'text-gray-500 hover:text-gray-700'
                    }`}
                  >
                    Preview
                  </button>
                  <span className="text-xs text-gray-400">Markdown supported</span>
                </div>
              </div>
              
              {showMarkdownPreview ? (
                <div className="border border-gray-300 rounded-md p-3 min-h-[80px] bg-gray-50">
                  {newComment.trim() ? (
                    <MarkdownRenderer content={newComment} />
                  ) : (
                    <span className="text-gray-400 text-sm">Preview will appear here...</span>
                  )}
                </div>
              ) : (
                <textarea
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  className="w-full p-3 border border-gray-300 rounded-md focus:ring-scex-cyan focus:border-scex-cyan text-sm"
                  rows={3}
                  placeholder="Add your comment... (Markdown supported: **bold**, *italic*, `code`, # headers)"
                />
              )}
              
              <div className="flex items-center justify-between">
                <div className="text-xs text-gray-500">
                  Tips: Use **bold**, *italic*, `code`, or # headers
                </div>
                <button
                  onClick={handleSubmitComment}
                  disabled={!newComment.trim()}
                  className="px-4 py-2 text-sm font-medium text-white bg-scex-cyan rounded-md hover:bg-scex-cyan-hover disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  Add Comment
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}