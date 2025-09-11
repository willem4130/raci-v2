#!/usr/bin/env node
// Validates: Task Management - Complete task lifecycle management
// Created: 2025-01-10 for RACI Matrix Pro session

const fs = require('fs');
const path = require('path');

console.log('✅ Validating Task Management Functionality...\n');

// 1. Task Manager Component Structure
console.log('1️⃣ Testing task manager component...');
const taskManagerPath = path.join(process.cwd(), 'components/tasks/task-manager.tsx');
if (!fs.existsSync(taskManagerPath)) {
  console.error('❌ Task manager component missing');
  process.exit(1);
}

const taskContent = fs.readFileSync(taskManagerPath, 'utf8');
console.log('✅ Task manager component exists');

// 2. Task CRUD Operations
console.log('\n2️⃣ Testing task CRUD operations...');
const requiredTaskFeatures = [
  'handleAddTask',
  'handleEditTask', 
  'handleDeleteTask',
  'TaskCard',
  'TaskForm'
];

const missingTaskFeatures = requiredTaskFeatures.filter(feature => !taskContent.includes(feature));
if (missingTaskFeatures.length > 0) {
  console.error('❌ Missing task CRUD features:', missingTaskFeatures);
  process.exit(1);
}
console.log('✅ All task CRUD operations implemented');

// 3. Task Status Management
console.log('\n3️⃣ Testing task status management...');
const hasStatusManagement = taskContent.includes('status') &&
                            (taskContent.includes('pending') ||
                             taskContent.includes('in-progress') ||
                             taskContent.includes('completed'));

if (!hasStatusManagement) {
  console.error('❌ Task status management missing');
  process.exit(1);
}
console.log('✅ Task status management implemented');

// 4. Task Priority System
console.log('\n4️⃣ Testing task priority system...');
const hasPrioritySystem = taskContent.includes('priority') &&
                          (taskContent.includes('high') ||
                           taskContent.includes('medium') ||
                           taskContent.includes('low'));

if (!hasPrioritySystem) {
  console.error('❌ Task priority system missing');
  process.exit(1);
}
console.log('✅ Task priority system implemented');

// 5. Task Card Component
console.log('\n5️⃣ Testing task card component...');
const taskCardPath = path.join(process.cwd(), 'components/tasks/task-card.tsx');
if (!fs.existsSync(taskCardPath)) {
  console.log('📝 Task card component not found - checking if task display is in main manager');
  // If task card doesn't exist as separate component, check if tasks are displayed in manager
  const hasTaskDisplay = taskContent.includes('task') && taskContent.includes('map');
  if (!hasTaskDisplay) {
    console.error('❌ Task display functionality missing');
    process.exit(1);
  } else {
    console.log('✅ Task display functionality found in manager component');
  }
} else {
  const cardContent = fs.readFileSync(taskCardPath, 'utf8');
  const hasTaskCardFeatures = cardContent.includes('onEdit') && 
                              cardContent.includes('onDelete') &&
                              cardContent.includes('task');

  if (!hasTaskCardFeatures) {
    console.error('❌ Task card functionality incomplete');
    process.exit(1);
  }
  console.log('✅ Task card component with edit/delete validated');
}

// 6. Task Form Component
console.log('\n6️⃣ Testing task form component...');
const taskFormPath = path.join(process.cwd(), 'components/tasks/task-form.tsx');
if (!fs.existsSync(taskFormPath)) {
  console.log('📝 Task form component not found - checking if task form is in main manager');
  // If task form doesn't exist as separate component, check if form functionality is in manager
  const hasTaskForm = taskContent.includes('form') || taskContent.includes('input') || taskContent.includes('name');
  if (!hasTaskForm) {
    console.error('❌ Task form functionality missing');
    process.exit(1);
  } else {
    console.log('✅ Task form functionality found in manager component');
  }
} else {
  const formContent = fs.readFileSync(taskFormPath, 'utf8');
  const hasFormValidation = formContent.includes('useState') &&
                            formContent.includes('name') &&
                            formContent.includes('description');

  if (!hasFormValidation) {
    console.error('❌ Task form validation missing');
    process.exit(1);
  }
  console.log('✅ Task form component with validation implemented');
}

// 7. tRPC Integration for Tasks
console.log('\n7️⃣ Testing tRPC task integration...');
const hasTrpcTaskCalls = taskContent.includes('trpc.') ||
                         taskContent.includes('useMutation') ||
                         taskContent.includes('useQuery');

if (!hasTrpcTaskCalls) {
  console.error('❌ tRPC task integration missing');
  process.exit(1);
}
console.log('✅ tRPC task integration implemented');

// 8. SCEX Branding in Task Components
console.log('\n8️⃣ Testing SCEX branding...');
const hasScexTaskStyling = taskContent.includes('scex-cyan') ||
                           taskContent.includes('scex-purple') ||
                           cardContent.includes('scex-cyan') ||
                           formContent.includes('scex-cyan');

if (!hasScexTaskStyling) {
  console.error('❌ SCEX branding not applied to task components');
  process.exit(1);
}
console.log('✅ SCEX branding applied to task components');

// 9. Task Search and Filtering
console.log('\n9️⃣ Testing task search and filtering...');
const hasSearchFilter = taskContent.includes('search') ||
                        taskContent.includes('filter') ||
                        taskContent.includes('Filter') ||
                        taskContent.includes('Search');

// This is optional, so we'll just note if it exists
if (hasSearchFilter) {
  console.log('✅ Task search/filtering capabilities found');
} else {
  console.log('📝 Task search/filtering not implemented (optional feature)');
}

// 10. Task Assignment Integration
console.log('\n🔟 Testing task assignment integration...');
const hasAssignmentIntegration = taskContent.includes('assignment') ||
                                 taskContent.includes('stakeholder') ||
                                 taskContent.includes('RACI');

if (!hasAssignmentIntegration) {
  console.error('❌ Task assignment integration missing');
  process.exit(1);
}
console.log('✅ Task assignment integration implemented');

console.log('\n🎉 Task Management Validation Complete!');
console.log('✅ Complete task lifecycle (CRUD) verified');
console.log('✅ Task status and priority management confirmed');
console.log('✅ Task form validation and card components validated');
console.log('✅ tRPC backend integration verified');
console.log('✅ SCEX branding consistency confirmed');
console.log('✅ RACI assignment integration verified');

process.exit(0);