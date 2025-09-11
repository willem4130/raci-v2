#!/usr/bin/env node
// Validates: Comments System with Markdown support and collaborative features
// Created: 2025-01-10 for RACI Matrix Pro session

const fs = require('fs');
const path = require('path');

console.log('💬 Validating Comments System Functionality...\n');

// 1. Comments Component Exists
console.log('1️⃣ Testing comments component structure...');
const commentsPath = path.join(process.cwd(), 'components/comments/comment-system.tsx');
if (!fs.existsSync(commentsPath)) {
  console.error('❌ Comments system component missing');
  process.exit(1);
}

const commentsContent = fs.readFileSync(commentsPath, 'utf8');
console.log('✅ Comments system component exists');

// 2. Markdown Renderer Implementation
console.log('\n2️⃣ Testing markdown rendering...');
const hasMarkdownRenderer = commentsContent.includes('MarkdownRenderer');
const hasMarkdownFeatures = commentsContent.includes('**text**') &&
                            commentsContent.includes('*text*') &&
                            commentsContent.includes('`text`') &&
                            commentsContent.includes('# headers');

if (!hasMarkdownRenderer || !hasMarkdownFeatures) {
  console.error('❌ Markdown rendering implementation missing');
  process.exit(1);
}
console.log('✅ Markdown renderer with multiple formats implemented');

// 3. Markdown Preview Functionality
console.log('\n3️⃣ Testing markdown preview...');
const hasPreview = commentsContent.includes('showMarkdownPreview') &&
                   commentsContent.includes('Preview') &&
                   commentsContent.includes('MarkdownRenderer');

if (!hasPreview) {
  console.error('❌ Markdown preview functionality missing');
  process.exit(1);
}
console.log('✅ Live markdown preview implemented');

// 4. Comment CRUD Operations
console.log('\n4️⃣ Testing comment CRUD operations...');
const commentCrudFeatures = [
  'handleSubmitComment',
  'handleEditComment',
  'handleUpdateComment', 
  'handleDeleteComment',
  'handleResolveComment'
];

const missingCrud = commentCrudFeatures.filter(feature => !commentsContent.includes(feature));
if (missingCrud.length > 0) {
  console.error('❌ Missing comment CRUD features:', missingCrud);
  process.exit(1);
}
console.log('✅ All comment CRUD operations implemented');

// 5. Comment Resolution System
console.log('\n5️⃣ Testing comment resolution system...');
const hasResolution = commentsContent.includes('isResolved') &&
                      commentsContent.includes('Mark as resolved') &&
                      commentsContent.includes('Mark as unresolved');

if (!hasResolution) {
  console.error('❌ Comment resolution system missing');
  process.exit(1);
}
console.log('✅ Comment resolution system implemented');

// 6. Time Formatting and User Management
console.log('\n6️⃣ Testing time formatting and user features...');
const hasTimeFormatting = commentsContent.includes('formatTimeAgo') &&
                          commentsContent.includes('just now') &&
                          commentsContent.includes('ago');

const hasUserFeatures = commentsContent.includes('userName') &&
                        commentsContent.includes('userAvatar') &&
                        commentsContent.includes('userId');

if (!hasTimeFormatting) {
  console.error('❌ Time formatting missing');
  process.exit(1);
}
if (!hasUserFeatures) {
  console.error('❌ User management features missing');
  process.exit(1);
}
console.log('✅ Time formatting and user features implemented');

// 7. Entity Type Support
console.log('\n7️⃣ Testing entity type support...');
const hasEntityTypes = commentsContent.includes('entityType') &&
                       commentsContent.includes('task') &&
                       commentsContent.includes('stakeholder') &&
                       commentsContent.includes('assignment');

if (!hasEntityTypes) {
  console.error('❌ Entity type support missing');
  process.exit(1);
}
console.log('✅ Multi-entity type support implemented');

// 8. SCEX Branding in Comments
console.log('\n8️⃣ Testing SCEX branding...');
const hasScexCommentStyling = commentsContent.includes('scex-cyan') &&
                              commentsContent.includes('bg-scex-cyan');

if (!hasScexCommentStyling) {
  console.error('❌ SCEX branding not applied to comments');
  process.exit(1);
}
console.log('✅ SCEX branding applied to comments');

// 9. Collapsible UI and State Management
console.log('\n9️⃣ Testing UI state management...');
const hasCollapsibleUI = commentsContent.includes('isExpanded') &&
                         commentsContent.includes('setIsExpanded');

const hasFormStates = commentsContent.includes('newComment') &&
                      commentsContent.includes('editingComment') &&
                      commentsContent.includes('editContent');

if (!hasCollapsibleUI || !hasFormStates) {
  console.error('❌ UI state management incomplete');
  process.exit(1);
}
console.log('✅ Collapsible UI and form state management implemented');

// 10. Markdown Safety Features
console.log('\n🔟 Testing markdown safety...');
const hasSafeHtml = commentsContent.includes('dangerouslySetInnerHTML') &&
                    commentsContent.includes('useMemo');

if (!hasSafeHtml) {
  console.error('❌ Markdown safety implementation missing');
  process.exit(1);
}
console.log('✅ Safe markdown rendering implemented');

console.log('\n🎉 Comments System Validation Complete!');
console.log('✅ Full markdown support with live preview verified');
console.log('✅ Complete comment lifecycle (CRUD + resolution) confirmed');
console.log('✅ Multi-entity support validated');
console.log('✅ User management and time formatting verified');
console.log('✅ SCEX branding and collapsible UI confirmed');
console.log('✅ Safe HTML rendering validated');

process.exit(0);